/*
Admin tab listing archived projects, with search, download, restore and delete.
It also shows when an archive operation is still in progress. The sections and
their logic live in components/admin/archive.
*/

import { ArchiveDialogs } from '../../components/admin/archive/ArchiveDialogs';
import { ArchivedProjectsTable } from '../../components/admin/archive/ArchivedProjectsTable';
import { useArchiveActions } from '../../components/admin/archive/useArchiveActions';
import { useArchivedProjects } from '../../components/admin/archive/useArchivedProjects';
import { AdminSection } from '../../components/admin/frame/AdminSection';
import { Input } from '../../components/ui';
import { usePageAlert } from '../../hooks/usePageAlert';

export default function AdminArchive() {
  const archive = useArchivedProjects();
  const pageAlert = usePageAlert();
  const actions = useArchiveActions(archive, pageAlert);

  return (
    <AdminSection
      alert={pageAlert}
      toolbarStart={
        <Input
          size="sm"
          leadingIcon="search"
          placeholder="Search archived projects"
          aria-label="Search archived projects"
          className="w-64"
          value={archive.search}
          onChange={(e) => archive.setSearch(e.target.value)}
        />
      }
    >
      <ArchivedProjectsTable archive={archive} actions={actions} />
      <ArchiveDialogs actions={actions} />
    </AdminSection>
  );
}
