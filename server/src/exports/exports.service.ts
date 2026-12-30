/*
Reads documents out of blob storage for single-file downloads and
multi-document zip exports. Only returns non-deleted documents in live
projects the user can access.
*/


import { Injectable, NotFoundException, Inject, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { BlobStore } from '../storage/blob-store.interface';
import { BLOB_STORE } from '../storage/blob-store.interface';
import { UserRole } from '@prisma/client';
import archiver from 'archiver';
import { Readable } from 'stream';
import { LIVE_PROJECT_WHERE } from '../projects/project-visibility';
import { toZipEntryName } from '../archive/archive-zip';

@Injectable()
export class ExportsService {
  private readonly logger = new Logger(ExportsService.name);

  constructor(
    private prisma: PrismaService,
    @Inject(BLOB_STORE) private blobStore: BlobStore,
  ) {}

  private async getAccessibleProjectIds(
    userId: string,
    role: UserRole,
  ): Promise<string[] | null> {
    if (role === UserRole.ADMIN) return null;
    const memberships = await this.prisma.projectMembership.findMany({
      where: { userId },
      select: { projectId: true },
    });
    return memberships.map((m) => m.projectId);
  }

  /**
   * Get a single document's PDF for download
   */
  async downloadDocument(
    documentId: string,
    userId: string,
  ): Promise<{ buffer: Buffer; filename: string; mimeType: string }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { role: true },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const allowedProjectIds = await this.getAccessibleProjectIds(
      userId,
      user.role,
    );

    const document = await this.prisma.document.findFirst({
      where: {
        id: documentId,
        deletedAt: null,
        project: LIVE_PROJECT_WHERE,
        ...(allowedProjectIds !== null && {
          projectId: { in: allowedProjectIds },
        }),
      },
    });

    if (!document || !document.storageKey) {
      throw new NotFoundException('Document not found');
    }

    let fileBuffer: Buffer;
    try {
      fileBuffer = await this.blobStore.readFile(document.storageKey);
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
        throw new NotFoundException('File not found');
      }
      throw err;
    }

    return {
      buffer: fileBuffer,
      filename: document.originalFilename,
      mimeType: document.mimeType,
    };
  }

  /**
   * Create a ZIP file containing multiple documents
   */
  async exportDocuments(
    documentIds: string[],
    userId: string,
  ): Promise<{ stream: Readable; filename: string }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { role: true },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const allowedProjectIds = await this.getAccessibleProjectIds(
      userId,
      user.role,
    );

    const documents = await this.prisma.document.findMany({
      where: {
        id: { in: documentIds },
        deletedAt: null,
        project: LIVE_PROJECT_WHERE,
        ...(allowedProjectIds !== null && {
          projectId: { in: allowedProjectIds },
        }),
      },
    });

    // Check if all requested documents were found (and accessible)
    if (documents.length !== documentIds.length) {
      throw new NotFoundException('One or more documents not found');
    }

    // Create ZIP archive
    const archive = archiver('zip', {
      zlib: { level: 9 }, // Maximum compression
    });

    // Add each document to the archive. Files with the same name get unique
    // names, and files missing from storage are listed in MISSING_FILES.txt.
    const usedNames = new Set<string>();
    const missingFiles: string[] = [];
    for (const document of documents) {
      if (
        document.storageKey &&
        (await this.blobStore.exists(document.storageKey))
      ) {
        const source = this.blobStore.createReadStream(document.storageKey);
        // archiver doesn't stop when a file fails while being read (for
        // example a corrupt one), so stop the archive with that error.
        source.on('error', (error) => archive.destroy(error));
        archive.append(source, {
          name: toZipEntryName(document.originalFilename, usedNames, ''),
        });
      } else {
        this.logger.warn(
          `File for document ${document.id} is missing from storage; it is left out of the export`,
        );
        missingFiles.push(document.originalFilename);
      }
    }
    if (missingFiles.length > 0) {
      archive.append(
        `These files are missing from storage, so they are not in this export:\n${missingFiles.join('\n')}\n`,
        { name: 'MISSING_FILES.txt' },
      );
    }

    // Finalize the archive (no more files will be added)
    archive.finalize();

    // Generate filename with timestamp
    const timestamp = new Date().toISOString().split('T')[0];
    const filename = `documents-export-${timestamp}.zip`;

    return {
      stream: archive,
      filename,
    };
  }
}
