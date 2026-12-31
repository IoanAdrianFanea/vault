/*
Document deletion: soft-deletes one or several documents into the recycle bin.
The file moves to the deleted area, the row keeps a deletedAt date and a
DeletionLog row records who deleted it.
*/

import { Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ProjectAccessService } from '../projects/project-access.service';
import { WRITABLE_PROJECT_WHERE } from '../projects/project-visibility';
import { BLOB_STORE, type BlobStore } from '../storage/blob-store.interface';
import { deletedDocumentKey, storageFileName } from '../storage/storage-keys';

@Injectable()
export class DocumentDeleteService {
  private readonly logger = new Logger(DocumentDeleteService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(BLOB_STORE) private readonly blobStore: BlobStore,
    private readonly projectAccess: ProjectAccessService,
  ) {}

  /**
   * Soft delete a single document.
   *
   * Admins may delete in any project; regular users may delete documents in projects
   * they are a member of. Documents outside the caller's scope report 404, consistent
   * with how out-of-scope documents are hidden everywhere else.
   *
   * The row is kept with `deletedAt` set, a DeletionLog row is written, and the file is
   * moved into the `deleted/` holding area rather than unlinked, so it can be restored.
   */
  async deleteDocument(documentId: string, userId: string): Promise<void> {
    const user = await this.projectAccess.findUser(userId);
    const allowedProjectIds =
      await this.projectAccess.getAccessibleProjectIds(user);

    const document = await this.prisma.document.findFirst({
      where: {
        id: documentId,
        deletedAt: null,
        project: WRITABLE_PROJECT_WHERE,
        ...(allowedProjectIds !== null && {
          projectId: { in: allowedProjectIds },
        }),
      },
      include: {
        project: { select: { name: true } },
      },
    });

    if (!document) {
      throw new NotFoundException('Document not found');
    }

    await this.softDeleteDocument(
      document,
      document.project.name,
      { id: userId, email: user.email },
      new Date(),
    );
  }

  /**
   * Moves one document into the recycle bin: the file goes to the deleted
   * area, the row gets `deletedAt` and a DeletionLog row records who deleted
   * it. Also used by ProjectsService when a whole project is deleted.
   */
  async softDeleteDocument(
    document: {
      id: string;
      projectId: string;
      storageKey: string;
      originalFilename: string;
    },
    projectName: string,
    actor: { id: string; email: string },
    deletedAt: Date,
  ): Promise<void> {
    const originalStorageKey = document.storageKey;
    const deletedStorageKey = originalStorageKey
      ? deletedDocumentKey(
          document.projectId,
          storageFileName(originalStorageKey),
        )
      : '';

    if (originalStorageKey) {
      try {
        await this.blobStore.moveFile(document.storageKey, deletedStorageKey);
      } catch (error) {
        // A missing blob must not block the audit trail — log and continue.
        this.logger.warn(
          `Could not move file for document ${document.id} to the deleted area: ${String(error)}`,
        );
      }
    }

    await this.prisma.$transaction([
      this.prisma.document.update({
        where: { id: document.id },
        data: {
          deletedAt,
          ...(originalStorageKey && { storageKey: deletedStorageKey }),
        },
      }),
      this.prisma.deletionLog.create({
        data: {
          documentId: document.id,
          projectId: document.projectId,
          projectName,
          originalFilename: document.originalFilename,
          storageKey: originalStorageKey,
          actorId: actor.id,
          actorEmail: actor.email,
          deletedAt,
        },
      }),
    ]);
  }

  /**
   * Bulk soft delete multiple documents
   */
  async bulkDeleteDocuments(
    documentIds: string[],
    userId: string,
  ): Promise<{ deleted: number; failed: string[] }> {
    const deleted: string[] = [];
    const failed: string[] = [];

    for (const documentId of documentIds) {
      try {
        await this.deleteDocument(documentId, userId);
        deleted.push(documentId);
      } catch (error) {
        failed.push(documentId);
      }
    }

    return {
      deleted: deleted.length,
      failed,
    };
  }
}
