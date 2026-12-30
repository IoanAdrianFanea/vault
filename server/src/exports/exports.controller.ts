/*
Authenticated endpoint that streams the selected documents to the client as a
single zip download.
*/


import {
  Controller,
  Post,
  Body,
  UseGuards,
  Request,
  Res,
  HttpCode,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import { pipeline } from 'stream';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ExportsService } from './exports.service';
import { CreateExportDto } from './dto/create-export.dto';

@Controller('exports')
@UseGuards(JwtAuthGuard)
export class ExportsController {
  private readonly logger = new Logger(ExportsController.name);

  constructor(private exportsService: ExportsService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  async createExport(
    @Body() createExportDto: CreateExportDto,
    @Request() req,
    @Res() res: Response,
  ) {
    const userId = req.user.id;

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
