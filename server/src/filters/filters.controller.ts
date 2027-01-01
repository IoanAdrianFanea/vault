/*
HTTP endpoints for custom filter fields. Any signed-in user can list them;
only admins can create, update or delete them.
*/

import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { CurrentUser } from '../auth/current-user';
import { Roles } from '../auth/roles';
import { FiltersService } from './filters.service';
import { CreateFilterDefinitionDto } from './dto/create-filter-definition.dto';
import { UpdateFilterDefinitionDto } from './dto/update-filter-definition.dto';
import { FilterDefinitionDto } from './dto/filter-response.dto';
import { SuccessDto } from '../common/dto/success.dto';

// Custom filter fields (Phase 3). Reading the list is open to any authenticated user
// (filters appear on the upload form and document list for everyone); managing them
// (create/update/delete) is ADMIN ONLY.
@Controller('filters')
export class FiltersController {
  constructor(private readonly filtersService: FiltersService) {}

  /** List the custom filter fields, in display order. */
  @Get()
  async list(): Promise<FilterDefinitionDto[]> {
    return this.filtersService.list();
  }

  /** Create a custom filter field. */
  @Post()
  @Roles('ADMIN')
  async create(
    @Body() dto: CreateFilterDefinitionDto,
    @CurrentUser('id') userId: string,
  ): Promise<FilterDefinitionDto> {
    return this.filtersService.create(dto, userId);
  }

  /** Rename a custom filter field or change its type. */
  @Patch(':id')
  @Roles('ADMIN')
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateFilterDefinitionDto,
  ): Promise<FilterDefinitionDto> {
    return this.filtersService.update(id, dto);
  }

  /** Delete a custom filter field and the values documents had for it. */
  @Delete(':id')
  @Roles('ADMIN')
  async remove(@Param('id') id: string): Promise<SuccessDto> {
    await this.filtersService.remove(id);
    return { success: true };
  }
}
