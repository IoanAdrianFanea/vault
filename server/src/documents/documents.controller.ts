/*
Authenticated HTTP endpoints for documents: upload, list, status counts,
search, extracted text, download and single or bulk delete. Checks that
uploads really are PDF, JPEG or PNG files before handing them to
DocumentsService.
*/


import {
  Controller,
  Post,
  Get,
  Delete,
  Body,
  Param,
  Query,
  UseInterceptors,
  UploadedFile,
  Res,
  BadRequestException,
} from '@nestjs/common';
import { CurrentUser } from '../auth/current-user';
import type { Response } from 'express';
import { DocumentsService } from './documents.service';
import { DocumentUploadInterceptor } from './upload-file.interceptor';
import { detectFileType } from './file-signature.util';
import { SearchQueryDto } from './dto/search-query.dto';
import { UploadDocumentDto } from './dto/upload-document.dto';
import { ListDocumentsQueryDto } from './dto/list-documents-query.dto';
import { ExportsService } from '../exports/exports.service';

@Controller('documents')
export class DocumentsController {
  constructor(
    private readonly documentsService: DocumentsService,
    private readonly exportsService: ExportsService,
  ) {}

  /**
   * Upload a PDF or image file
   */
  @Post('upload')
  @UseInterceptors(DocumentUploadInterceptor)
  async uploadDocument(
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: UploadDocumentDto,
    @CurrentUser('id') userId: string,
  ) {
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

    return this.documentsService.uploadDocument(
      userId,
      file,
      dto.projectId,
      dto.filterValues,
    );
  }

  /**
   * Search documents by text content
   */
  @Get('search')
  async searchDocuments(
    @Query() searchQuery: SearchQueryDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.documentsService.searchDocuments(userId, searchQuery.q);
  }

  /**
   * Get extracted text for a document
   */
  @Get(':id/text')
  async getDocumentText(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.documentsService.getDocumentText(id, userId);
  }

  /**
   * Download a document's PDF file
   */
  @Get(':id/download')
  async downloadDocument(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @Res() res: Response,
  ) {
    const { buffer, filename, mimeType } =
      await this.exportsService.downloadDocument(id, userId);

    res.attachment(filename);
    res.setHeader('Content-Type', mimeType);
    res.send(buffer);
  }

  /**
   * Get document status counts
   */
  @Get('status-counts')
  async getStatusCounts(
    @CurrentUser('id') userId: string,
    @Query() query: ListDocumentsQueryDto,
  ) {
    return this.documentsService.getStatusCounts(userId, query);
  }

  /**
   * Get a single document by ID
   */
  @Get(':id')
  async getDocument(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.documentsService.getDocument(id, userId);
  }

  /**
   * List all documents for current user
   */
  @Get()
  async listDocuments(
    @CurrentUser('id') userId: string,
    @Query() query: ListDocumentsQueryDto,
  ) {
    return this.documentsService.listDocuments(userId, query);
  }

  /**
   * Delete a single document
   */
  @Delete(':id')
  async deleteDocument(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
  ) {
    await this.documentsService.deleteDocument(id, userId);
    return { success: true };
  }

  /**
   * Bulk delete documents
   */
  @Post('bulk-delete')
  async bulkDeleteDocuments(
    @Body() body: { documentIds: string[] },
    @CurrentUser('id') userId: string,
  ) {
    if (!Array.isArray(body.documentIds) || body.documentIds.length === 0) {
      throw new BadRequestException('documentIds must be a non-empty array');
    }

    const result = await this.documentsService.bulkDeleteDocuments(
      body.documentIds,
      userId,
    );
    return result;
  }
}
