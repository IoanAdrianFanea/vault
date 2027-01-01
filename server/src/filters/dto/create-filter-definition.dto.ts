/*
Request body for creating a custom filter field: a name of up to 60
characters and its type.
*/

import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsString, Length, Matches } from 'class-validator';
import { FilterType } from '@prisma/client';

export class CreateFilterDefinitionDto {
  @IsString()
  @Matches(/\S/, { message: "Filter name can't be blank." })
  @Length(1, 60)
  name!: string;

  @IsEnum(FilterType)
  @ApiProperty({ enum: FilterType, enumName: 'FilterType' })
  type!: FilterType;
}
