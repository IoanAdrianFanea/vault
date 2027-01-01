/*
Nest module that wires the documents controller to the documents and
text-extraction services. Exports DocumentDeleteService for deleting a
project's documents.
*/

import { Module } from '@nestjs/common';
import { DocumentsController } from './documents.controller';
import { DocumentReadService } from './document-read.service';
import { DocumentUploadService } from './document-upload.service';
import { DocumentSearchService } from './document-search.service';
import { DocumentDeleteService } from './document-delete.service';
import { DocumentEditService } from './document-edit.service';
import { ExtractionService } from './extraction.service';
import { PrismaModule } from '../prisma/prisma.module';
import { ProjectAccessModule } from '../projects/project-access.module';
import { StorageModule } from '../storage/storage.module';
import { ExportsModule } from '../exports/exports.module';

// Documents module for upload and text extraction
@Module({
  imports: [PrismaModule, ProjectAccessModule, StorageModule, ExportsModule],
  controllers: [DocumentsController],
  providers: [
    DocumentReadService,
    DocumentUploadService,
    DocumentSearchService,
    DocumentDeleteService,
    DocumentEditService,
    ExtractionService,
  ],
  exports: [DocumentDeleteService],
})
export class DocumentsModule {}
