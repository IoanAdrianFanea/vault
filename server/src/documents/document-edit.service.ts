/*
Editing a document: renaming it, moving it to another project, or both. A
move also moves the stored file, because storage keys include the project:
the file is copied first, the database is updated in one transaction, and
only then is the old file deleted. If the update fails, the copy is removed
and nothing changes.
*/

import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { extname } from 'path';
import { PrismaService } from '../prisma/prisma.service';
import {
  ProjectAccessService,
  type AccessUser,
} from '../projects/project-access.service';
import { WRITABLE_PROJECT_WHERE } from '../projects/project-visibility';
import { BLOB_STORE, type BlobStore } from '../storage/blob-store.interface';
import { activeDocumentKey, storageFileName } from '../storage/storage-keys';
import { DocumentReadService } from './document-read.service';
import type { UpdateDocumentDto } from './dto/update-document.dto';

@Injectable()
export class DocumentEditService {
  private readonly logger = new Logger(DocumentEditService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly projectAccess: ProjectAccessService,
    private readonly readService: DocumentReadService,
    @Inject(BLOB_STORE) private readonly blobStore: BlobStore,
  ) {}

  async updateDocument(
    documentId: string,
    userId: string,
    changes: UpdateDocumentDto,
  ) {
    const { originalFilename: name, projectId } = changes;
    if (name === undefined && projectId === undefined) {
      throw new BadRequestException('Send a new name, a new project or both.');
    }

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
      select: { projectId: true, originalFilename: true, storageKey: true },
    });
    if (!document) {
      throw new NotFoundException('Document not found');
    }

    if (name !== undefined) {
      const extension = extname(document.originalFilename);
      if (extname(name).toLowerCase() !== extension.toLowerCase()) {
        throw new BadRequestException(
          extension
            ? `The name must end in ${extension}.`
            : "The name can't have an extension.",
        );
      }
    }

    const movesProject =
      projectId !== undefined && projectId !== document.projectId;
    if (movesProject) {
      await this.move(user, documentId, document.storageKey, projectId, name);
    } else if (name !== undefined) {
      await this.rename(documentId, document.storageKey, name);
    }

    return this.readService.getDocument(documentId, userId);
  }

  /** Renames the document. Its file stays where it is. */
  private async rename(documentId: string, storageKey: string, name: string) {
    const updated = await this.prisma.document.updateMany({
      where: this.unchangedSince(documentId, storageKey),
      data: { originalFilename: name },
    });
    if (updated.count === 0) {
      throw this.changedWhileSaving();
    }
  }

  /**
   * Moves the document to another project, renaming it too if a name is given.
   * The file moves into the new project's folder, not just the row: recovery
   * code (failed uploads, interrupted archive restores) finds files by that
   * folder layout rather than the stored key. Revisit when storage moves to
   * OneDrive.
   */
  private async move(
    user: AccessUser,
    documentId: string,
    oldKey: string,
    targetProjectId: string,
    name: string | undefined,
  ) {
    await this.projectAccess.assertCanAddDocumentsToProject(
      user,
      targetProjectId,
    );

    const newKey = activeDocumentKey(targetProjectId, storageFileName(oldKey));
    await this.blobStore.copyFile(oldKey, newKey);

    try {
      await this.prisma.$transaction(async (tx) => {
        const updated = await tx.document.updateMany({
          where: this.unchangedSince(documentId, oldKey),
          data: {
            projectId: targetProjectId,
            storageKey: newKey,
            ...(name !== undefined && { originalFilename: name }),
          },
        });
        // An archive of the target may have started since it was checked.
        const targetStillWritable =
          (await tx.project.count({
            where: { id: targetProjectId, ...WRITABLE_PROJECT_WHERE },
          })) > 0;
        if (updated.count === 0 || !targetStillWritable) {
          throw this.changedWhileSaving();
        }
      });
    } catch (error) {
      if (!(await this.isFileInUse(documentId, newKey))) {
        await this.blobStore.deleteFile(newKey).catch((cleanupError) => {
          this.logger.warn(
            `Could not remove the copy ${newKey} after a failed move: ${String(cleanupError)}`,
          );
        });
      }
      throw error;
    }

    // The move is saved. A failure here only leaves an unused old file.
    if (!(await this.isFileInUse(documentId, oldKey))) {
      await this.blobStore.deleteFile(oldKey).catch((error) => {
        this.logger.warn(
          `Moved document ${documentId}, but could not delete its old file ${oldKey}: ${String(error)}`,
        );
      });
    }
  }

  /**
   * Matches the document only if nothing changed since it was checked: it is
   * still live, its file hasn't moved, and its project still accepts changes
   * (an archive may have started in the meantime).
   */
  private unchangedSince(documentId: string, storageKey: string) {
    return {
      id: documentId,
      storageKey,
      deletedAt: null,
      project: WRITABLE_PROJECT_WHERE,
    };
  }

  private changedWhileSaving() {
    return new ConflictException(
      'The document or project changed while saving. Please try again.',
    );
  }

  /**
   * Whether the document points at this file now. Two moves of the same
   * document use the same keys, so one move must not delete a file the other
   * has just saved. When in doubt, the file counts as in use and is kept.
   */
  private async isFileInUse(documentId: string, key: string) {
    return this.prisma.document
      .findUnique({ where: { id: documentId }, select: { storageKey: true } })
      .then(
        (row) => row?.storageKey === key,
        () => true,
      );
  }
}
