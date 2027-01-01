/*
Project business logic: listing visible projects, create, rename, membership
changes and soft deletion. Deleting a project moves it and all its active
documents into the recycle bin together, and archived projects are read-only.
*/

import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DocumentDeleteService } from '../documents/document-delete.service';
import { LIVE_PROJECT_WHERE } from './project-visibility';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';

/**
 * The fields project endpoints return (ProjectSummaryDto). Never the whole
 * row: it holds internal columns and a BigInt that JSON can't serialise.
 */
const PROJECT_SUMMARY_SELECT = {
  id: true,
  name: true,
  createdAt: true,
  _count: { select: { memberships: true } },
} as const;

@Injectable()
export class ProjectsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly documentDelete: DocumentDeleteService,
  ) {}

  /**
   * List projects visible to the caller.
   * Admins always see every project; non-admins only see projects they are a member of,
   * for both the default and the `uploadable` scope.
   */
  async listProjects(
    userId: string,
    scope: 'all' | 'uploadable' = 'all',
  ): Promise<
    Array<{
      id: string;
      name: string;
      createdAt: Date;
      _count: { memberships: number };
    }>
  > {
    // `scope` is kept for backwards compatibility: `all` and `uploadable` now resolve
    // identically, because membership is what determines visibility either way.
    void scope;

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { role: true },
    });

    if (user?.role === UserRole.ADMIN) {
      return this.prisma.project.findMany({
        where: { ...LIVE_PROJECT_WHERE },
        select: PROJECT_SUMMARY_SELECT,
        orderBy: { name: 'asc' },
      });
    }

    return this.prisma.project.findMany({
      where: {
        ...LIVE_PROJECT_WHERE,
        memberships: {
          some: {
            userId,
          },
        },
      },
      select: PROJECT_SUMMARY_SELECT,
      orderBy: { name: 'asc' },
    });
  }

  async createProject(CreateProjectDto: CreateProjectDto) {
    await this.assertNameAvailable(CreateProjectDto.name);
    return this.prisma.project.create({
      data: {
        name: CreateProjectDto.name,
      },
      select: PROJECT_SUMMARY_SELECT,
    });
  }

  /**
   * Refuses (409) a name another project already uses, ignoring case and
   * including archived and recycle-bin projects. `exceptId` is the project
   * being renamed, so it can keep its own name or change only its case.
   */
  private async assertNameAvailable(name: string, exceptId?: string) {
    // `contains` uses SQLite's LIKE, which ignores case.
    const projects = await this.prisma.project.findMany({
      where: { name: { contains: name }, id: { not: exceptId } },
      select: { name: true, deletedAt: true, archivedAt: true },
    });
    const sameName = projects.find(
      (project) => project.name.toLowerCase() === name.toLowerCase(),
    );
    if (!sameName) return;

    if (sameName.deletedAt) {
      throw new ConflictException(
        'A project with this name is in the recycle bin. Restore it or choose another name.',
      );
    }
    if (sameName.archivedAt) {
      throw new ConflictException(
        'An archived project already has this name. Choose another name.',
      );
    }
    throw new ConflictException('A project with this name already exists.');
  }

  private async assertProjectEditable(
    id: string,
  ): Promise<{ id: string; name: string }> {
    const project = await this.prisma.project.findFirst({
      where: { id, deletedAt: null },
      select: {
        id: true,
        name: true,
        archivedAt: true,
        archiveOperation: true,
      },
    });

    if (!project) {
      throw new NotFoundException('Project not found');
    }

    if (project.archivedAt !== null || project.archiveOperation !== null) {
      throw new ConflictException('Archived projects are read-only');
    }

    return { id: project.id, name: project.name };
  }

  /**
   * Soft delete a project — admin only.
   *
   * The project and every one of its currently active documents are moved into the
   * recycle bin together (rather than being destroyed immediately): each active document
   * is soft-deleted exactly like `DocumentDeleteService.deleteDocument` would (file moved to the
   * `deleted/` holding area, a `DeletionLog` row written), all sharing the same `deletedAt`
   * timestamp as the project. That shared timestamp is what lets `RecycleBinService` restore
   * only the documents swept up by this project deletion — documents trashed individually
   * beforehand keep their own `deletedAt` and stay deleted on their own.
   *
   * Memberships are intentionally left untouched so restoring the project also restores its
   * member list; they are only removed when the project is permanently purged.
   */
  async deleteProject(id: string, userId: string) {
    const project = await this.prisma.project.findFirst({
      where: { id, deletedAt: null },
      select: {
        id: true,
        name: true,
        archivedAt: true,
        archiveOperation: true,
      },
    });

    if (!project) {
      throw new NotFoundException('Project not found');
    }

    if (project.archivedAt !== null || project.archiveOperation !== null) {
      throw new ConflictException(
        'Archived projects can only be deleted from the archive page',
      );
    }

    const actor = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { email: true },
    });

    const activeDocuments = await this.prisma.document.findMany({
      where: { projectId: id, deletedAt: null },
      select: {
        id: true,
        projectId: true,
        storageKey: true,
        originalFilename: true,
      },
    });

    const deletedAt = new Date();

    for (const document of activeDocuments) {
      await this.documentDelete.softDeleteDocument(
        document,
        project.name,
        { id: userId, email: actor?.email ?? 'unknown' },
        deletedAt,
      );
    }

    const updated = await this.prisma.project.updateMany({
      where: { id, deletedAt: null, archivedAt: null, archiveOperation: null },
      data: {
        deletedAt,
        deletedById: userId,
        deletedByEmail: actor?.email ?? null,
      },
    });

    if (updated.count === 0) {
      throw new ConflictException('Project changed while it was being deleted');
    }

    return this.prisma.project.findUnique({
      where: { id },
      select: PROJECT_SUMMARY_SELECT,
    });
  }

  async updateProjectName(id: string, UpdateProjectDto: UpdateProjectDto) {
    await this.assertProjectEditable(id);
    await this.assertNameAvailable(UpdateProjectDto.name, id);
    return this.prisma.project.update({
      where: { id },
      data: { name: UpdateProjectDto.name },
      select: PROJECT_SUMMARY_SELECT,
    });
  }

  async getProjectMembers(id: string) {
    const project = await this.prisma.project.findFirst({
      where: { id, deletedAt: null },
    });
    if (!project) {
      throw new NotFoundException('Project not found');
    }
    return this.prisma.projectMembership.findMany({
      where: { projectId: id },
      select: {
        user: {
          select: {
            id: true,
            email: true,
            fullName: true,
            role: true,
          },
        },
      },
    });
  }

  async addProjectMember(id: string, userId: string) {
    await this.assertProjectEditable(id);

    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    const membership = await this.prisma.projectMembership.findUnique({
      where: { userId_projectId: { userId, projectId: id } },
    });
    if (membership) {
      throw new ConflictException(
        'This user is already a member of this project.',
      );
    }

    return this.prisma.projectMembership.create({
      data: {
        projectId: id,
        userId,
      },
    });
  }

  async removeProjectMember(id: string, userId: string) {
    await this.assertProjectEditable(id);
    const removed = await this.prisma.projectMembership.deleteMany({
      where: {
        projectId: id,
        userId,
      },
    });
    if (removed.count === 0) {
      throw new NotFoundException("This user isn't a member of this project.");
    }
    return removed;
  }

  async getProject(id: string) {
    const project = await this.prisma.project.findFirst({
      where: { id, deletedAt: null },
      select: {
        ...PROJECT_SUMMARY_SELECT,
        memberships: {
          select: {
            user: {
              select: {
                id: true,
                email: true,
                fullName: true,
                role: true,
              },
            },
          },
        },
      },
    });
    if (!project) {
      throw new NotFoundException('Project not found');
    }
    return project;
  }
}
