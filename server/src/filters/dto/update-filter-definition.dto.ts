/*
Request body for renaming a custom filter field or changing its type; both
fields are optional.
*/

import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, Length, Matches } from 'class-validator';
import { FilterType } from '@prisma/client';

export class UpdateFilterDefinitionDto {
  @IsOptional()
  @IsString()
  @Matches(/\S/, { message: "Filter name can't be blank." })
  @Length(1, 60)
  name?: string;

  @IsOptional()
  @IsEnum(FilterType)
  @ApiProperty({ enum: FilterType, enumName: 'FilterType' })
  type?: FilterType;
}
