/*
Request body for adding a user to a project.
*/

import { IsNotEmpty, IsString } from 'class-validator';

export class AddProjectMemberDto {
  @IsString()
  @IsNotEmpty()
  userId!: string;
}
