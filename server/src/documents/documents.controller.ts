/*
Authenticated HTTP endpoints for documents: upload, list, status counts,
search, extracted text, download, rename or move, and single or bulk delete.
*/

import {
  Controller,
  Post,
  Get,
  Delete,
  Patch,
  Body,
  Param,
  Query,
  UseInterceptors,
  UploadedFile,
  Res,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiBody,
  ApiConsumes,
  ApiOkResponse,
  ApiProduces,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/current-user';
import { SuccessDto } from '../common/dto/success.dto';
import type { Response } from 'express';
import { DocumentReadService } from './document-read.service';
import { DocumentUploadService } from './document-upload.service';
import { DocumentSearchService } from './document-search.service';
import { DocumentDeleteService } from './document-delete.service';
import { DocumentEditService } from './document-edit.service';
import { DocumentUploadInterceptor } from './upload-file.interceptor';
import { SearchQueryDto } from './dto/search-query.dto';
import {
  UploadDocumentDto,
  UploadDocumentFormDto,
} from './dto/upload-document.dto';
import {
  BulkDeleteResultDto,
  DocumentDetailDto,
  DocumentListPageDto,
  DocumentStatusCountsDto,
  DocumentTextDto,
  SearchResultsDto,
  UploadedDocumentDto,
} from './dto/document-response.dto';
import { BulkDeleteDocumentsDto } from './dto/bulk-delete-documents.dto';
import { UpdateDocumentDto } from './dto/update-document.dto';
import { ListDocumentsQueryDto } from './dto/list-documents-query.dto';
import { ExportsService } from '../exports/exports.service';

@Controller('documents')
export class DocumentsController {
  constructor(
    private readonly readService: DocumentReadService,
    private readonly uploadService: DocumentUploadService,
    private readonly searchService: DocumentSearchService,
    private readonly deleteService: DocumentDeleteService,
    private readonly editService: DocumentEditService,
    private readonly exportsService: ExportsService,
  ) {}

  /** Upload a PDF, JPEG or PNG to a project. Text is extracted after upload. */
  @Post('upload')
  @UseInterceptors(DocumentUploadInterceptor)
  @ApiConsumes('multipart/form-data')
  @ApiBody({ type: UploadDocumentFormDto })
  async uploadDocument(
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: UploadDocumentDto,
    @CurrentUser('id') userId: string,
  ): Promise<UploadedDocumentDto> {
    return this.uploadService.uploadDocument(userId, file, dto.projectId);
  }

  /** Search the extracted text of the documents the user can see (at most 20 results). */
  @Get('search')
  async searchDocuments(
    @Query() searchQuery: SearchQueryDto,
    @CurrentUser('id') userId: string,
  ): Promise<SearchResultsDto> {
    return this.searchService.searchDocuments(userId, searchQuery.q);
  }

  /** Get a document's extracted text. */
  @Get(':id/text')
  async getDocumentText(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
  ): Promise<DocumentTextDto> {
    return this.readService.getDocumentText(id, userId);
  }

  /** Download a document's original file. */
  @Get(':id/download')
  @ApiProduces('application/pdf', 'image/jpeg', 'image/png')
  @ApiOkResponse({ schema: { type: 'string', format: 'binary' } })
  async downloadDocument(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @Res() res: Response,
  ): Promise<void> {
    const { buffer, filename, mimeType } =
      await this.exportsService.downloadDocument(id, userId);

    res.attachment(filename);
    res.setHeader('Content-Type', mimeType);
    res.send(buffer);
  }

  /** Count the documents in each status, with the same filters as the list. */
  @Get('status-counts')
  async getStatusCounts(
    @CurrentUser('id') userId: string,
    @Query() query: ListDocumentsQueryDto,
  ): Promise<DocumentStatusCountsDto> {
    return this.readService.getStatusCounts(userId, query);
  }

  /** Get one document. */
  @Get(':id')
  async getDocument(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
  ): Promise<DocumentDetailDto> {
    return this.readService.getDocument(id, userId);
  }

  /** List the documents the user can see, filtered and sorted, 50 a page. */
  @Get()
  async listDocuments(
    @CurrentUser('id') userId: string,
    @Query() query: ListDocumentsQueryDto,
  ): Promise<DocumentListPageDto> {
    return this.readService.listDocuments(userId, query);
  }

  /** Rename a document, move it to another project, or both. */
  @Patch(':id')
  async updateDocument(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @Body() dto: UpdateDocumentDto,
  ): Promise<DocumentDetailDto> {
    return this.editService.updateDocument(id, userId, dto);
  }

  /** Delete a document: it moves to the recycle bin. */
  @Delete(':id')
  async deleteDocument(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
  ): Promise<SuccessDto> {
    await this.deleteService.deleteDocument(id, userId);
    return { success: true };
  }

  /** Delete several documents: they move to the recycle bin. */
  @Post('bulk-delete')
  @HttpCode(HttpStatus.OK)
  async bulkDeleteDocuments(
    @Body() dto: BulkDeleteDocumentsDto,
    @CurrentUser('id') userId: string,
  ): Promise<BulkDeleteResultDto> {
    return this.deleteService.bulkDeleteDocuments(dto.documentIds, userId);
  }
}
