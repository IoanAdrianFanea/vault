/*
HTTP endpoints for projects: any signed-in user can list the projects they
can see, and admins can create, rename and delete projects and manage their
members.
*/

import { Controller, Delete, Get, Patch, Post, Query } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user';
import { Roles } from '../auth/roles';
import { ProjectsService } from './projects.service';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { AddProjectMemberDto } from './dto/add-project-member.dto';
import {
  CountDto,
  ProjectDetailDto,
  ProjectDto,
  ProjectMemberDto,
  ProjectMembershipDto,
  ProjectSummaryDto,
} from './dto/project-response.dto';
import { Param, Body } from '@nestjs/common';

@Controller('projects')
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  /** List the projects the user can see: all of them for admins, otherwise the ones they're a member of. */
  @Get()
  async listProjects(
    @CurrentUser('id') userId: string,
    @Query('scope') scope?: 'all' | 'uploadable',
  ): Promise<ProjectSummaryDto[]> {
    return this.projectsService.listProjects(userId, scope);
  }

  /** Create a project. */
  @Post()
  @Roles('ADMIN')
  async createProject(
    @Body() createProjectDto: CreateProjectDto,
  ): Promise<ProjectSummaryDto> {
    return this.projectsService.createProject(createProjectDto);
  }

  /** Rename a project. */
  @Patch(':id')
  @Roles('ADMIN')
  async updateProjectName(
    @Param('id') id: string,
    @Body() updateProjectDto: UpdateProjectDto,
  ): Promise<ProjectDto> {
    return this.projectsService.updateProjectName(id, updateProjectDto);
  }

  /** Delete a project: it moves to the recycle bin with its documents. */
  @Delete(':id')
  @Roles('ADMIN')
  async deleteProject(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
  ): Promise<ProjectDto | null> {
    return this.projectsService.deleteProject(id, userId);
  }

  /** List a project's members. */
  @Get(':id/members')
  @Roles('ADMIN')
  async getProjectMembers(
    @Param('id') id: string,
  ): Promise<ProjectMemberDto[]> {
    return this.projectsService.getProjectMembers(id);
  }

  /** Add a user to a project. */
  @Post(':id/members')
  @Roles('ADMIN')
  async addProjectMember(
    @Param('id') id: string,
    @Body() { userId }: AddProjectMemberDto,
  ): Promise<ProjectMembershipDto> {
    return this.projectsService.addProjectMember(id, userId);
  }

  /** Remove a user from a project. */
  @Delete(':id/members/:userId')
  @Roles('ADMIN')
  async removeProjectMember(
    @Param('id') id: string,
    @Param('userId') userId: string,
  ): Promise<CountDto> {
    return this.projectsService.removeProjectMember(id, userId);
  }

  /** Get a project with its members. */
  @Get(':id')
  @Roles('ADMIN')
  async getProject(@Param('id') id: string): Promise<ProjectDetailDto> {
    return this.projectsService.getProject(id);
  }
}
