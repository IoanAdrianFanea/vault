/*
Document uploads: checks the file, stores it, reads its text with pdf.js or OCR
and removes what a failed upload created. At start-up it marks uploads cut off
by a restart as FAILED.
*/

import {
  Injectable,
  Logger,
  Inject,
  BadRequestException,
  ConflictException,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import { DocumentStatus, type Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ProjectAccessService } from '../projects/project-access.service';
import { WRITABLE_PROJECT_WHERE } from '../projects/project-visibility';
import { BLOB_STORE, type BlobStore } from '../storage/blob-store.interface';
import {
  activeDocumentKey,
  COMPRESSED_SUFFIX,
  documentFileName,
  extensionForMimeType,
} from '../storage/storage-keys';
import { ExtractionService } from './extraction.service';
import { detectFileType } from './file-signature.util';
import {
  parseUploadFilterValues,
  toDocumentFilterValueCreateData,
  validateFilterValues,
} from './filter-values.util';

// Shown on documents whose file is stored but whose text couldn't be read.
export const UNREADABLE_PDF_MESSAGE = "Couldn't read text from this file.";
export const UNREADABLE_IMAGE_MESSAGE = "Couldn't read text from this image.";
export const INTERRUPTED_MESSAGE =
  'Text reading was interrupted by a restart. You can still open and download this file.';

/**
 * Where a document's file is stored: as is, or compressed. Used to clean up
 * a failed upload, whose file may be partly written and have no storage key.
 */
function possibleFileKeys(
  projectId: string,
  documentId: string,
  mimeType: string,
): string[] {
  const key = activeDocumentKey(
    projectId,
    documentFileName(documentId, extensionForMimeType(mimeType)),
  );
  return [key, key + COMPRESSED_SUFFIX];
}

@Injectable()
export class DocumentUploadService implements OnApplicationBootstrap {
  private readonly logger = new Logger(DocumentUploadService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly extractionService: ExtractionService,
    @Inject(BLOB_STORE) private readonly blobStore: BlobStore,
    private readonly projectAccess: ProjectAccessService,
  ) {}

  /**
   * Uploads are processed inside their request, so at start-up none can still
   * be running: any document left on UPLOADED or PROCESSING was cut off by a
   * restart. Those with a stored file are marked FAILED and keep the file.
   * Leftover rows without a recorded file are removed, together with a file
   * saved just before the restart but not yet recorded. The API runs as a
   * single instance, so this can't touch another instance's uploads.
   */
  async onApplicationBootstrap(): Promise<void> {
    const interrupted = await this.prisma.document.findMany({
      where: {
        status: { in: [DocumentStatus.UPLOADED, DocumentStatus.PROCESSING] },
      },
      select: { id: true, projectId: true, mimeType: true, storageKey: true },
    });
    if (interrupted.length === 0) return;

    const withFile = interrupted.filter((doc) => doc.storageKey !== '');
    const withoutFile = interrupted.filter((doc) => doc.storageKey === '');

    if (withFile.length > 0) {
      await this.prisma.document.updateMany({
        where: { id: { in: withFile.map((doc) => doc.id) } },
        data: {
          status: DocumentStatus.FAILED,
          errorMessage: INTERRUPTED_MESSAGE,
        },
      });
      this.logger.warn(
        `Marked ${withFile.length} document(s) interrupted by a restart as FAILED; their files are kept.`,
      );
    }

    for (const doc of withoutFile) {
      await this.discardFailedUpload(
        doc.id,
        possibleFileKeys(doc.projectId, doc.id, doc.mimeType),
      );
      this.logger.warn(
        `Removed document ${doc.id}: its upload was interrupted before the file was stored.`,
      );
    }
  }

  /**
   * Upload and process a document
   */
  async uploadDocument(
    userId: string,
    file: Express.Multer.File,
    projectId?: string,
    rawFilterValues?: string,
  ): Promise<{ id: string; status: DocumentStatus }> {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }

    const allowedMimeTypes = ['application/pdf', 'image/jpeg', 'image/png'];

    if (!allowedMimeTypes.includes(file.mimetype)) {
      throw new BadRequestException(
        'Only PDF, JPEG, and PNG files are supported',
      );
    }

    if (detectFileType(file.buffer) !== file.mimetype) {
      throw new BadRequestException("This file isn't a valid PDF, JPG or PNG.");
    }

    // What this upload has created so far, removed again if it fails.
    let documentId: string | undefined;
    let fileKeys: string[] = [];

    try {
      if (!projectId) {
        throw new BadRequestException('projectId is required');
      }

      // Validate custom filter values up front (before any writes) so a bad value
      // (e.g. non-numeric input for a NUMBER filter) fails cleanly with a 400.
      const filterValuesInput = parseUploadFilterValues(rawFilterValues);
      const filterDefinitions =
        Object.keys(filterValuesInput).length > 0
          ? await this.prisma.filterDefinition.findMany()
          : [];
      const typedFilterValues = validateFilterValues(
        filterDefinitions,
        filterValuesInput,
      );

      const project = await this.prisma.project.findFirst({
        where: { id: projectId, ...WRITABLE_PROJECT_WHERE },
        select: { id: true },
      });

      if (!project) {
        throw new BadRequestException('Invalid projectId');
      }

      // Upload policy: admins can upload anywhere, users only to assigned projects.
      const user = await this.projectAccess.findUser(userId);
      await this.projectAccess.assertCanUseProject(user, projectId);

      const documentCreateData = {
        uploadedById: userId,
        uploadedByEmail: user.email,
        uploadedByName: user.fullName?.trim() || null,
        projectId,
        originalFilename: file.originalname,
        mimeType: file.mimetype,
        sizeBytes: file.size,
        storageKey: '',
        status: DocumentStatus.UPLOADED,
      } as Prisma.DocumentUncheckedCreateInput;

      // Create document record
      const document = await this.prisma.document.create({
        data: documentCreateData,
      });

      documentId = document.id;
      fileKeys = possibleFileKeys(projectId, document.id, file.mimetype);

      if (typedFilterValues.length > 0) {
        await this.prisma.documentFilterValue.createMany({
          data: toDocumentFilterValueCreateData(document.id, typedFilterValues),
        });
      }

      // Save file to storage
      const { storageKey } = await this.blobStore.saveFile(
        projectId,
        document.id,
        file.buffer,
        file.mimetype,
      );

      // Update document with storage key
      await this.prisma.document.update({
        where: { id: document.id },
        data: { storageKey },
      });

      const stillWritable = await this.prisma.project.count({
        where: { id: projectId, ...WRITABLE_PROJECT_WHERE },
      });
      if (stillWritable === 0) {
        throw new ConflictException(
          'This project is being archived. Please try again later.',
        );
      }

      // The file is stored: from here on the upload succeeds even if its text
      // can't be read.
      const status = await this.readText(document.id, file);
      return { id: document.id, status };
    } catch (error) {
      // The upload failed: remove what it created, so trying again doesn't
      // leave a duplicate or a broken document behind.
      if (documentId) {
        this.logger.error(
          `Upload of document ${documentId} failed, removing it: ${error instanceof Error ? error.message : String(error)}`,
        );
        await this.discardFailedUpload(documentId, fileKeys);
      }
      throw error;
    }
  }

  /**
   * Removes the stored files and the row of an upload that failed. Errors are
   * logged rather than thrown, so the caller still reports the original error.
   * Deleting the row also deletes its filter values and text.
   */
  private async discardFailedUpload(
    documentId: string,
    fileKeys: string[],
  ): Promise<void> {
    for (const fileKey of fileKeys) {
      await this.blobStore.deleteFile(fileKey).catch((error: unknown) => {
        this.logger.error(
          `Couldn't remove the file of failed upload ${documentId}: ${String(error)}`,
        );
      });
    }
    await this.prisma.document
      .delete({ where: { id: documentId } })
      .catch((error: unknown) => {
        this.logger.error(
          `Couldn't remove failed upload ${documentId}: ${String(error)}`,
        );
      });
  }

  /**
   * Reads the text of a stored upload so it becomes searchable: pdf.js for
   * PDFs, OCR for JPEG and PNG images. Never fails the upload. If the text
   * can't be read, the document is marked FAILED with a reason users can see,
   * and the file can still be opened and downloaded.
   */
  private async readText(
    documentId: string,
    file: Express.Multer.File,
  ): Promise<DocumentStatus> {
    const isPdf = file.mimetype === 'application/pdf';
    const isImage =
      file.mimetype === 'image/jpeg' || file.mimetype === 'image/png';

    try {
      if (isPdf || isImage) {
        await this.prisma.document.update({
          where: { id: documentId },
          data: { status: DocumentStatus.PROCESSING },
        });

        const { text: extractedText, pageCount } = isPdf
          ? await this.extractionService.extractTextFromPdfBuffer(file.buffer)
          : {
              ...(await this.extractionService.extractTextFromImageBuffer(
                file.buffer,
              )),
              pageCount: undefined,
            };

        // An image with no text in it is fine: there is just nothing to search.
        if (isPdf || extractedText.trim().length > 0) {
          await this.prisma.documentText.upsert({
            where: { documentId },
            create: { documentId, extractedText, pageCount },
            update: { extractedText, pageCount },
          });
        }
      }

      await this.prisma.document.update({
        where: { id: documentId },
        data: { status: DocumentStatus.PROCESSED },
      });
      return DocumentStatus.PROCESSED;
    } catch (error) {
      this.logger.warn(
        `Couldn't read the text of document ${documentId}: ${error instanceof Error ? error.message : String(error)}`,
      );
      await this.prisma.document.update({
        where: { id: documentId },
        data: {
          status: DocumentStatus.FAILED,
          errorMessage: isPdf
            ? UNREADABLE_PDF_MESSAGE
            : UNREADABLE_IMAGE_MESSAGE,
        },
      });
      return DocumentStatus.FAILED;
    }
  }
}
