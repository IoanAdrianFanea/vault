/*
Request body for renaming a project.
*/


import { Transform } from 'class-transformer';
import { IsString, Matches } from 'class-validator';

export class UpdateProjectDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Matches(/\S/, { message: "Project name can't be blank." })
  name: string;
}
