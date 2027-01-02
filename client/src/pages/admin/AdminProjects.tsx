/*
Admin tab listing projects, with search and actions to create, rename, manage
members, archive and delete them. The sections and their logic live in
components/admin/projects.
*/

import { useState } from 'react';
import { AdminSection } from '../../components/admin/frame/AdminSection';
import {
  ProjectDialogs,
  type ProjectDialog,
} from '../../components/admin/projects/ProjectDialogs';
import { ProjectsTable } from '../../components/admin/projects/ProjectsTable';
import { useProjectsList } from '../../components/admin/projects/useProjectsList';
import { Button, Input } from '../../components/ui';

export default function AdminProjects() {
  const list = useProjectsList();
  const [dialog, setDialog] = useState<ProjectDialog>(null);

  return (
    <AdminSection
      toolbarStart={
        <Input
          size="sm"
          leadingIcon="search"
          placeholder="Search projects"
          aria-label="Search projects"
          value={list.search}
          onChange={(e) => list.setSearch(e.target.value)}
          className="w-64"
        />
      }
      toolbarEnd={
        <Button variant="primary" size="sm" icon="add" onClick={() => setDialog({ type: 'create' })}>
          New project
        </Button>
      }
    >
      <ProjectDialogs dialog={dialog} onClose={() => setDialog(null)} list={list} />
      <ProjectsTable list={list} onOpenDialog={setDialog} />
    </AdminSection>
  );
}
