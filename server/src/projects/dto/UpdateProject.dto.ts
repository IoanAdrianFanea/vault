/*
Request body for renaming a project.
*/


import { IsString, Matches } from 'class-validator';

export class UpdateProjectDto {
  @IsString()
  @Matches(/\S/, { message: "Project name can't be blank." })
  name: string;
}
