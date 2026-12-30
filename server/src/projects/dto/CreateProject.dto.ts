/*
Request body for creating a project.
*/


import { IsString, Matches } from 'class-validator';

export class CreateProjectDto {
  @IsString()
  @Matches(/\S/, { message: "Project name can't be blank." })
  name: string;
}
