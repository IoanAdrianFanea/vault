/*
Responses of the project endpoints. They describe what the endpoints return
today, field for field.
*/

import { ApiProperty } from '@nestjs/swagger';
import { ArchiveOperation, UserRole } from '@prisma/client';

export class ProjectMemberCountDto {
  memberships: number;
}

/** A project in a list, with its member count. */
export class ProjectSummaryDto {
  id: string;
  name: string;
  createdAt: Date;
  _count: ProjectMemberCountDto;
}

/** Every column of a project row. */
export class ProjectDto {
  id: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
  deletedById: string | null;
  deletedByEmail: string | null;
  archivedAt: Date | null;
  archivedById: string | null;
  archivedByEmail: string | null;
  /**
   * Set only on archived projects. JSON has no BigInt, so a response for an
   * archived project fails with 500 (GET /projects/:id).
   */
  archiveSizeBytes: bigint | null;
  @ApiProperty({
    enum: ArchiveOperation,
    enumName: 'ArchiveOperation',
    nullable: true,
  })
  archiveOperation: ArchiveOperation | null;
  archiveOperationStartedAt: Date | null;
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

export class ProjectDetailDto extends ProjectDto {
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
