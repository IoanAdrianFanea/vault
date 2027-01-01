/*
A custom filter field as the filter endpoints return it.
*/

import { ApiProperty } from '@nestjs/swagger';
import { FilterType } from '@prisma/client';

export class FilterDefinitionDto {
  id: string;
  name: string;
  @ApiProperty({ enum: FilterType, enumName: 'FilterType' })
  type: FilterType;
  /** Display position, lowest first. */
  order: number;
  createdAt: Date;
  updatedAt: Date;
}
