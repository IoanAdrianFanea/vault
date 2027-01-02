/*
Who can use which projects. Admins can use every project; other users only
the projects they are members of. Documents and exports use this to limit
what a user can see, download or upload.
*/

import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { UserRole, type User } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { WRITABLE_PROJECT_WHERE } from './project-visibility';

export type AccessUser = Pick<User, 'id' | 'role' | 'email' | 'fullName'>;

@Injectable()
export class ProjectAccessService {
  constructor(private readonly prisma: PrismaService) {}

  /** Loads the user, or throws 404 if there is none. */
  async findUser(userId: string): Promise<AccessUser> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true, email: true, fullName: true },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  /**
   * Returns project IDs the user can access.
   * Admins get null (no restriction). Regular users get their assigned project IDs.
   */
  async getAccessibleProjectIds(user: AccessUser): Promise<string[] | null> {
    if (user.role === UserRole.ADMIN) return null;
    const memberships = await this.prisma.projectMembership.findMany({
      where: { userId: user.id },
      select: { projectId: true },
    });
    return memberships.map((m) => m.projectId);
  }

  /** Admins can use any project; other users only projects they belong to (403). */
  async assertCanUseProject(
    user: AccessUser,
    projectId: string,
  ): Promise<void> {
    if (user.role === UserRole.ADMIN) return;

    const membership = await this.prisma.projectMembership.findUnique({
      where: {
        userId_projectId: {
          userId: user.id,
          projectId,
        },
      },
      select: { userId: true },
    });

    if (!membership) {
      throw new ForbiddenException('You are not assigned to this project');
    }
  }

  /**
   * For uploading or moving a document into a project: the project must accept
   * changes (400 if not, for example archived), and the user must be allowed
   * to use it (403).
   */
  async assertCanAddDocumentsToProject(
    user: AccessUser,
    projectId: string,
  ): Promise<void> {
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, ...WRITABLE_PROJECT_WHERE },
      select: { id: true },
    });
    if (!project) {
      throw new BadRequestException('Invalid projectId');
    }
    await this.assertCanUseProject(user, projectId);
  }
}
