/*
Admin-only HTTP endpoints for project archives: list archived projects,
archive, restore, stream the zip for download and delete. Delegates all the
work to ArchiveService.
*/

import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Logger,
  Param,
  Post,
  Res,
} from '@nestjs/common';
import { CurrentUser } from '../auth/current-user';
import { Roles } from '../auth/roles';
import type { Response } from 'express';
import { pipeline } from 'stream';
import { ArchiveService } from './archive.service';

@Roles('ADMIN')
@Controller('archive')
export class ArchiveController {
  private readonly logger = new Logger(ArchiveController.name);

  constructor(private readonly archiveService: ArchiveService) {}

  /** List archived projects with their archive size and who archived them. */
  @Get()
  async listArchivedProjects() {
    return this.archiveService.listArchivedProjects();
  }

  /** Archive a project: pack its documents into a verified ZIP and hide it from normal views. */
  @Post(':id')
  @HttpCode(HttpStatus.OK)
  async archiveProject(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.archiveService.archiveProject(id, userId);
  }

  /** Restore an archived project and its documents to normal use. */
  @Post(':id/restore')
  @HttpCode(HttpStatus.OK)
  async unarchiveProject(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.archiveService.unarchiveProject(id, userId);
  }

  /** Download an archived project's ZIP. */
  @Get(':id/download')
  async downloadArchive(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @Res() res: Response,
  ) {
    const { stream, filename, sizeBytes } =
      await this.archiveService.getArchiveDownload(id, userId);

    res.attachment(filename);
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Length', sizeBytes);

    pipeline(stream, res, (err) => {
      if (err) {
        this.logger.error(
          `Failed to pipe archive download stream: ${String(err)}`,
        );
        if (!res.headersSent) {
          res.status(500).end();
        } else {
          res.destroy(err);
        }
      }
    });
  }

  /** Delete an archived project: it moves to the recycle bin with its documents. */
  @Delete(':id')
  async deleteArchivedProject(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.archiveService.deleteArchivedProject(id, userId);
  }
}
