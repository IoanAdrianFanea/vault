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
import { Param, Body } from '@nestjs/common';

@Controller('projects')
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Get()
  async listProjects(
    @CurrentUser('id') userId: string,
    @Query('scope') scope?: 'all' | 'uploadable',
  ) {
    return this.projectsService.listProjects(userId, scope);
  }

  @Post()
  @Roles('ADMIN')
  async createProject(@Body() createProjectDto: CreateProjectDto) {
    return this.projectsService.createProject(createProjectDto);
  }

  @Patch(':id')
  @Roles('ADMIN')
  async updateProjectName(
    @Param('id') id: string,
    @Body() updateProjectDto: UpdateProjectDto,
  ) {
    return this.projectsService.updateProjectName(id, updateProjectDto);
  }

  @Delete(':id')
  @Roles('ADMIN')
  async deleteProject(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.projectsService.deleteProject(id, userId);
  }

  @Get(':id/members')
  @Roles('ADMIN')
  async getProjectMembers(@Param('id') id: string) {
    return this.projectsService.getProjectMembers(id);
  }

  @Post(':id/members')
  @Roles('ADMIN')
  async addProjectMember(
    @Param('id') id: string,
    @Body() { userId }: AddProjectMemberDto,
  ) {
    return this.projectsService.addProjectMember(id, userId);
  }

  @Delete(':id/members/:userId')
  @Roles('ADMIN')
  async removeProjectMember(
    @Param('id') id: string,
    @Param('userId') userId: string,
  ) {
    return this.projectsService.removeProjectMember(id, userId);
  }

  @Get(':id')
  @Roles('ADMIN')
  async getProject(@Param('id') id: string) {
    return this.projectsService.getProject(id);
  }
}
