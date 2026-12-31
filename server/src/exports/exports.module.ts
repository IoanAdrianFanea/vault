/*
Nest module for document downloads and zip exports. Exports ExportsService,
which the documents controller uses for single-file downloads.
*/


import { Module } from '@nestjs/common';
import { ExportsController } from './exports.controller';
import { ExportsService } from './exports.service';
import { PrismaModule } from '../prisma/prisma.module';
import { ProjectAccessModule } from '../projects/project-access.module';
import { StorageModule } from '../storage/storage.module';

@Module({
  imports: [PrismaModule, ProjectAccessModule, StorageModule],
  controllers: [ExportsController],
  providers: [ExportsService],
  exports: [ExportsService],
})
export class ExportsModule {}
