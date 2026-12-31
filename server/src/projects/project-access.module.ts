/*
Nest module for ProjectAccessService. It has its own module so documents,
exports and projects can all use it without importing each other.
*/

import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { ProjectAccessService } from './project-access.service';

@Module({
  imports: [PrismaModule],
  providers: [ProjectAccessService],
  exports: [ProjectAccessService],
})
export class ProjectAccessModule {}
