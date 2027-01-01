/*
Admin-only HTTP endpoints for the recycle bin: list deleted documents and
projects, restore them or delete them permanently.
*/

import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
} from '@nestjs/common';
import { CurrentUser } from '../auth/current-user';
import { Roles } from '../auth/roles';
import { RecycleBinService } from './recycle-bin.service';
import { RestoreDocumentDto } from './dto/restore-document.dto';
import { IdDto } from '../common/dto/id.dto';
import {
  DeletedDocumentDto,
  DeletedProjectDto,
  RestoreProjectResultDto,
} from './dto/recycle-bin-response.dto';

// Recycle bin — soft-deleted documents and projects within the retention window. ADMIN ONLY.
@Roles('ADMIN')
@Controller('recycle-bin')
export class RecycleBinController {
  constructor(private readonly recycleBinService: RecycleBinService) {}

  /** List deleted documents whose project still exists. */
  @Get()
  async listDeletedDocuments(
    @CurrentUser('id') userId: string,
  ): Promise<DeletedDocumentDto[]> {
    return this.recycleBinService.listDeletedDocuments(userId);
  }

  /** List deleted projects. */
  @Get('projects')
  async listDeletedProjects(
    @CurrentUser('id') userId: string,
  ): Promise<DeletedProjectDto[]> {
    return this.recycleBinService.listDeletedProjects(userId);
  }

  /** List the deleted documents of a deleted project. */
  @Get('projects/:id/documents')
  async listDeletedProjectDocuments(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
  ): Promise<DeletedDocumentDto[]> {
    return this.recycleBinService.listDeletedProjectDocuments(userId, id);
  }

  /** Restore a deleted project and the documents deleted with it. */
  @Post('projects/:id/restore')
  @HttpCode(HttpStatus.OK)
  async restoreProject(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
  ): Promise<RestoreProjectResultDto> {
    return this.recycleBinService.restoreProject(id, userId);
  }

  /** Permanently delete a deleted project, its documents and their files. */
  @Delete('projects/:id')
  async permanentlyDeleteProject(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
  ): Promise<IdDto> {
    return this.recycleBinService.permanentlyDeleteProject(id, userId);
  }

  /**
   * Restore a deleted document. `targetProjectId` picks the project to restore
   * it into; it is required when the document's own project was deleted.
   */
  @Post(':id/restore')
  @HttpCode(HttpStatus.OK)
  async restoreDocument(
    @Param('id') id: string,
    @Body() dto: RestoreDocumentDto,
    @CurrentUser('id') userId: string,
  ): Promise<IdDto> {
    return this.recycleBinService.restoreDocument(
      id,
      userId,
      dto.targetProjectId,
    );
  }

  /** Permanently delete a deleted document and its file. */
  @Delete(':id')
  async permanentlyDeleteDocument(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
  ): Promise<IdDto> {
    return this.recycleBinService.permanentlyDeleteDocument(id, userId);
  }
}
