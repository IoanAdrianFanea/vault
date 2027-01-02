/*
Admin tab for the recycle bin, covering deleted documents and deleted projects.
Items can be restored (asking which project when the original is gone) or
deleted permanently, one at a time or in bulk. The tables, dialogs and actions
live in components/recycle-bin.
*/


import { useCallback, useState } from 'react';
import {
  getDeletedDocuments,
  getDeletedProjects,
  getDeletedProjectDocuments,
  type DeletedDocument,
  type DeletedProject,
} from '../../api/recycleBin';
import { getProjects, type AdminProject } from '../../api/projects';
import { AdminSection } from '../../components/admin/frame/AdminSection';
import { DeletedDocumentsTable } from '../../components/admin/recycle-bin/DeletedDocumentsTable';
import { DeletedProjectsTable } from '../../components/admin/recycle-bin/DeletedProjectsTable';
import { DeletedProjectView } from '../../components/admin/recycle-bin/DeletedProjectView';
import { RecycleBinDialogs } from '../../components/admin/recycle-bin/RecycleBinDialogs';
import {
  useRecycleBinActions,
  type PageAlert,
} from '../../components/admin/recycle-bin/useRecycleBinActions';
import { useApiData } from '../../hooks/useApiData';
import { useRangeSelection } from '../../hooks/useRangeSelection';
import {
  BulkBar,
  Button,
  EmptyState,
  InlineAlert,
  SegmentedControl,
} from '../../components/ui';

interface RecycleBinContents {
  documents: DeletedDocument[];
  deletedProjects: DeletedProject[];
  /** Projects a document can be restored into. */
  activeProjects: AdminProject[];
}

const EMPTY_BIN: RecycleBinContents = {
  documents: [],
  deletedProjects: [],
  activeProjects: [],
};

async function loadRecycleBin(): Promise<RecycleBinContents> {
  const [documents, deletedProjects, activeProjects] = await Promise.all([
    getDeletedDocuments(),
    getDeletedProjects(),
    getProjects(),
  ]);
  return { documents, deletedProjects, activeProjects };
}

export default function AdminRecycleBin() {
  const {
    data: { documents, deletedProjects, activeProjects },
    isLoading,
    error,
    reload,
  } = useApiData(
    loadRecycleBin,
    EMPTY_BIN,
    'Failed to load the recycle bin. Please try refreshing.',
  );

  const [tab, setTab] = useState<'documents' | 'projects'>('documents');
  const [selectedProject, setSelectedProject] = useState<DeletedProject | null>(null);
  const [projectDocuments, setProjectDocuments] = useState<DeletedDocument[]>([]);
  const [isLoadingProjectDocuments, setIsLoadingProjectDocuments] = useState(false);
  const [pageAlert, setPageAlert] = useState<PageAlert | null>(null);

  const selection = useRangeSelection(
    documents.map((d) => d.id),
    tab,
  );

  const loadProjectDocuments = useCallback(async (projectId: string) => {
    setIsLoadingProjectDocuments(true);
    try {
      const docs = await getDeletedProjectDocuments(projectId);
      setProjectDocuments(docs);
    } catch (err) {
      setPageAlert({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Failed to load project documents.',
      });
    } finally {
      setIsLoadingProjectDocuments(false);
    }
  }, []);

  const openProject = (project: DeletedProject) => {
    setSelectedProject(project);
    loadProjectDocuments(project.id);
  };

  const closeProject = () => {
    setSelectedProject(null);
    setProjectDocuments([]);
  };

  const handleRefresh = () => {
    reload();
    if (selectedProject) {
      loadProjectDocuments(selectedProject.id);
    }
  };

  const reloadAfterAction = useCallback(
    (removedProjectId?: string) => {
      reload();
      if (selectedProject) {
        if (removedProjectId && selectedProject.id === removedProjectId) {
          closeProject();
        } else {
          loadProjectDocuments(selectedProject.id);
        }
      }
    },
    [reload, loadProjectDocuments, selectedProject],
  );

  const actions = useRecycleBinActions({
    documents,
    activeProjects,
    selection,
    setPageAlert,
    reloadAfterAction,
  });

  const isBinEmpty =
    !isLoading &&
    !error &&
    documents.length === 0 &&
    deletedProjects.length === 0;

  const alert = pageAlert && (
    <InlineAlert tone={pageAlert.tone} onDismiss={() => setPageAlert(null)}>
      {pageAlert.message}
    </InlineAlert>
  );

  return (
    <AdminSection
      bulkBarSpace={
        !selectedProject &&
        tab === 'documents' &&
        selection.selectedIds.size > 0
      }
      toolbarStart={
        !selectedProject ? (
          <SegmentedControl
            label="Recycle bin contents"
            idPrefix="recycle-bin"
            value={tab}
            onChange={setTab}
            items={[
              {
                value: 'documents',
                label: 'Documents',
                count: documents.length,
              },
              {
                value: 'projects',
                label: 'Projects',
                count: deletedProjects.length,
              },
            ]}
          />
        ) : undefined
      }
      toolbarEnd={
        !selectedProject ? (
          <Button
            variant="secondary"
            size="sm"
            icon="refresh"
            onClick={handleRefresh}
            disabled={isLoading}
          >
            Refresh
          </Button>
        ) : undefined
      }
    >
      {selectedProject ? (
        <DeletedProjectView
          project={selectedProject}
          documents={projectDocuments}
          isLoading={isLoadingProjectDocuments}
          alert={alert}
          onBack={closeProject}
          onRestore={() =>
            actions.setPendingAction({
              type: 'restore-project',
              project: selectedProject,
            })
          }
          onDelete={() =>
            actions.setPendingAction({
              type: 'purge-project',
              project: selectedProject,
            })
          }
        />
      ) : (
        <>
          {alert}

          {error && <InlineAlert tone="error">{error}</InlineAlert>}

          {isBinEmpty ? (
            <EmptyState
              className="rounded border border-line"
              icon="delete"
              title="Recycle bin is empty"
              description="Deleted documents and projects stay here for 30 days before they're permanently removed."
            />
          ) : tab === 'documents' ? (
            <DeletedDocumentsTable
              documents={documents}
              isLoading={isLoading}
              selection={selection}
              isActing={actions.isActing}
              onRestore={actions.handleRestoreDocument}
              onDelete={(doc) =>
                actions.setPendingAction({ type: 'purge-document', document: doc })
              }
            />
          ) : (
            <DeletedProjectsTable
              projects={deletedProjects}
              isLoading={isLoading}
              onOpen={openProject}
              onRestore={(project) =>
                actions.setPendingAction({ type: 'restore-project', project })
              }
              onDelete={(project) =>
                actions.setPendingAction({ type: 'purge-project', project })
              }
            />
          )}

          {!selectedProject &&
            tab === 'documents' &&
            selection.selectedIds.size > 0 && (
              <BulkBar
                selectedCount={selection.selectedIds.size}
                busy={actions.isBulkRunning || actions.isActing}
                onClear={selection.clear}
                actions={[
                  {
                    key: 'restore',
                    label: 'Restore selected',
                    icon: 'restore_from_trash',
                    onClick: actions.handleBulkRestore,
                  },
                  {
                    key: 'purge',
                    label: 'Delete permanently',
                    icon: 'delete_forever',
                    onClick: () =>
                      actions.setPendingAction({
                        type: 'bulk-purge',
                        ids: [...selection.selectedIds],
                      }),
                  },
                ]}
              />
            )}
        </>
      )}

      <RecycleBinDialogs
        pendingAction={actions.pendingAction}
        isActing={actions.isActing}
        activeProjects={activeProjects}
        selectedProjectId={actions.selectedProjectId}
        setSelectedProjectId={actions.setSelectedProjectId}
        onConfirm={actions.handleConfirm}
        onCancel={() => actions.setPendingAction(null)}
      />
    </AdminSection>
  );
}
