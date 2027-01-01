/*
Responses of the project endpoints. They return the fields in
PROJECT_SUMMARY_SELECT (ProjectsService), never the whole project row.
*/

import { ApiProperty } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';

export class ProjectMemberCountDto {
  memberships: number;
}

/** A project with its member count. */
export class ProjectSummaryDto {
  id: string;
  name: string;
  createdAt: Date;
  _count: ProjectMemberCountDto;
}

export class ProjectMemberUserDto {
  id: string;
  email: string;
  fullName: string | null;
  @ApiProperty({ enum: UserRole, enumName: 'UserRole' })
  role: UserRole;
}

export class ProjectMemberDto {
  user: ProjectMemberUserDto;
}

export class ProjectDetailDto extends ProjectSummaryDto {
  memberships: ProjectMemberDto[];
}

export class ProjectMembershipDto {
  userId: string;
  projectId: string;
  createdAt: Date;
}

/** How many memberships a remove request deleted. */
export class CountDto {
  count: number;
}
