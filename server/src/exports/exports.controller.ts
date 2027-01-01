/*
Authenticated endpoint that streams the selected documents to the client as a
single zip download.
*/

import {
  Controller,
  Post,
  Body,
  Res,
  HttpCode,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { ApiOkResponse, ApiProduces } from '@nestjs/swagger';
import { CurrentUser } from '../auth/current-user';
import type { Response } from 'express';
import { pipeline } from 'stream';
import { ExportsService } from './exports.service';
import { CreateExportDto } from './dto/create-export.dto';

@Controller('exports')
export class ExportsController {
  private readonly logger = new Logger(ExportsController.name);

  constructor(private exportsService: ExportsService) {}

  /** Download the selected documents as one ZIP. */
  @Post()
  @HttpCode(HttpStatus.OK)
  @ApiProduces('application/zip')
  @ApiOkResponse({ schema: { type: 'string', format: 'binary' } })
  async createExport(
    @Body() createExportDto: CreateExportDto,
    @CurrentUser('id') userId: string,
    @Res() res: Response,
  ): Promise<void> {
    // Create ZIP and stream it to the client
    const { stream, filename } = await this.exportsService.exportDocuments(
      createExportDto.documentIds,
      userId,
    );

    // Set response headers
    res.attachment(filename);
    res.setHeader('Content-Type', 'application/zip');

    // Unlike pipe, pipeline ends the response if the ZIP fails partway, for
    // example on a stored file that can't be read, so the request can't hang.
    pipeline(stream, res, (error) => {
      if (error) {
        this.logger.error(`Export failed: ${error.message}`);
      }
    });
  }
}
