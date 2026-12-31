/*
Admin-only HTTP endpoints for the recycle bin: list deleted documents and
projects, restore them or delete them permanently.
*/


import { Body, Controller, Delete, Get, Param, Post } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user';
import { Roles } from '../auth/roles';
import { RecycleBinService } from './recycle-bin.service';
import { RestoreDocumentDto } from './dto/restore-document.dto';

// Recycle bin — soft-deleted documents and projects within the retention window. ADMIN ONLY.
@Roles('ADMIN')
@Controller('recycle-bin')
export class RecycleBinController {
  constructor(private readonly recycleBinService: RecycleBinService) {}

  // List soft-deleted documents whose project is still active - ADMIN ONLY
  @Get()
  async listDeletedDocuments(@CurrentUser('id') userId: string) {
    return this.recycleBinService.listDeletedDocuments(userId);
  }

  // List soft-deleted projects - ADMIN ONLY
  @Get('projects')
  async listDeletedProjects(@CurrentUser('id') userId: string) {
    return this.recycleBinService.listDeletedProjects(userId);
  }

  // List every soft-deleted document within a deleted project - ADMIN ONLY
  @Get('projects/:id/documents')
  async listDeletedProjectDocuments(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.recycleBinService.listDeletedProjectDocuments(userId, id);
  }

  // Restore a soft-deleted project and every document swept up by its deletion - ADMIN ONLY
  @Post('projects/:id/restore')
  async restoreProject(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.recycleBinService.restoreProject(id, userId);
  }

  // Permanently delete a soft-deleted project - ADMIN ONLY
  @Delete('projects/:id')
  async permanentlyDeleteProject(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.recycleBinService.permanentlyDeleteProject(id, userId);
  }

  // Restore a soft-deleted document - ADMIN ONLY
  // `targetProjectId` lets the admin choose the destination project; required when the
  // document's original project has itself been deleted.
  @Post(':id/restore')
  async restoreDocument(
    @Param('id') id: string,
    @Body() dto: RestoreDocumentDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.recycleBinService.restoreDocument(
      id,
      userId,
      dto.targetProjectId,
    );
  }

  // Permanently delete a soft-deleted document - ADMIN ONLY
  @Delete(':id')
  async permanentlyDeleteDocument(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.recycleBinService.permanentlyDeleteDocument(id, userId);
  }
}
