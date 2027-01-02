/*
Rename and Move buttons for a document's detail view, with the small windows
they open. Rename keeps the extension; Move lists only the projects the user
can use. A failed save shows the server's message; a saved one shows a toast.
The windows can open over the preview window. Not for phones: they only view
documents.
*/

import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import type { Document } from '../../../types';
import { documentsService } from '../../../api/documents';
import { projectsService, type Project } from '../../../api/projects';
import { useApiData } from '../../../hooks/useApiData';
import { Button, FormField, Input, Modal, Select, useToast } from '../../ui';
import { toUiDocument } from '../documentConvert';

export interface DocumentEditActionsProps {
  document: Document;
  /** Called with the document as saved. */
  onChanged: (document: Document) => void;
}

export function DocumentEditActions({ document, onChanged }: DocumentEditActionsProps) {
  const [editing, setEditing] = useState<'rename' | 'move' | null>(null);
  const { showToast } = useToast();

  const handleSaved = (saved: Document, message: string) => {
    setEditing(null);
    showToast(message);
    onChanged(saved);
  };

  return (
    <>
      <Button icon="edit" onClick={() => setEditing('rename')}>
        Rename
      </Button>
      <Button icon="drive_file_move" onClick={() => setEditing('move')}>
        Move
      </Button>
      {editing === 'rename' && (
        <RenameDocumentModal
          document={document}
          onClose={() => setEditing(null)}
          onSaved={(saved) => handleSaved(saved, 'Document renamed')}
        />
      )}
      {editing === 'move' && (
        <MoveDocumentModal
          document={document}
          onClose={() => setEditing(null)}
          onSaved={(saved) => handleSaved(saved, `Moved to ${saved.projectName}`)}
        />
      )}
    </>
  );
}

interface EditModalProps {
  document: Document;
  onClose: () => void;
  onSaved: (document: Document) => void;
}

/** Saves the change and reports the server's message if it fails. */
function useSaveDocument(documentId: string, onSaved: (document: Document) => void) {
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  const save = async (changes: { originalFilename?: string; projectId?: string }) => {
    setIsSaving(true);
    setError('');
    try {
      onSaved(toUiDocument(await documentsService.updateDocument(documentId, changes)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save the document.");
      setIsSaving(false);
    }
  };

  return { isSaving, error, setError, save };
}

function RenameDocumentModal({ document, onClose, onSaved }: EditModalProps) {
  // The extension is shown after the field and can't be edited.
  const dot = document.fileName.lastIndexOf('.');
  const extension = dot > 0 ? document.fileName.slice(dot) : '';
  const currentBase = extension ? document.fileName.slice(0, dot) : document.fileName;

  const [base, setBase] = useState(currentBase);
  const { isSaving, error, setError, save } = useSaveDocument(document.id, onSaved);
  const inputRef = useRef<HTMLInputElement>(null);
  const formId = useId();
  const inputId = useId();

  useEffect(() => {
    inputRef.current?.select();
  }, []);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!base.trim()) {
      setError("Document name can't be blank.");
      return;
    }
    void save({ originalFilename: `${base.trim()}${extension}` });
  };

  return (
    <Modal
      isOpen
      layer="confirm"
      onClose={onClose}
      size="sm"
      title="Rename document"
      closeDisabled={isSaving}
      initialFocusRef={inputRef}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button
            variant="primary"
            type="submit"
            form={formId}
            loading={isSaving}
            disabled={isSaving || base.trim() === '' || base.trim() === currentBase}
          >
            Save
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={handleSubmit}>
        <FormField label="Name" htmlFor={inputId} error={error}>
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <Input
                ref={inputRef}
                id={inputId}
                type="text"
                maxLength={255 - extension.length}
                value={base}
                onChange={(e) => {
                  setBase(e.target.value);
                  setError('');
                }}
                invalid={Boolean(error)}
              />
            </div>
            {extension && <span className="text-body text-ink-muted">{extension}</span>}
          </div>
        </FormField>
      </form>
    </Modal>
  );
}

function MoveDocumentModal({ document, onClose, onSaved }: EditModalProps) {
  const projects = useApiData<Project[]>(
    loadUsableProjects,
    [],
    "Couldn't load the projects.",
  );
  const [projectId, setProjectId] = useState(document.projectId ?? '');
  const { isSaving, error, save } = useSaveDocument(document.id, onSaved);
  const selectRef = useRef<HTMLSelectElement>(null);
  const formId = useId();
  const selectId = useId();

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void save({ projectId });
  };

  return (
    <Modal
      isOpen
      layer="confirm"
      onClose={onClose}
      size="sm"
      title="Move document"
      closeDisabled={isSaving}
      initialFocusRef={selectRef}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button
            variant="primary"
            type="submit"
            form={formId}
            loading={isSaving}
            disabled={isSaving || !projectId || projectId === document.projectId}
          >
            Move
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={handleSubmit}>
        <FormField label="Project" htmlFor={selectId} error={error || projects.error}>
          <Select
            ref={selectRef}
            id={selectId}
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            invalid={Boolean(error || projects.error)}
          >
            {projects.isLoading && <option value={projectId}>Loading projects…</option>}
            {projects.data.map((project) => (
              <option key={project.id} value={project.id}>
                {project.id === document.projectId ? `${project.name} (current)` : project.name}
              </option>
            ))}
          </Select>
        </FormField>
      </form>
    </Modal>
  );
}

function loadUsableProjects(): Promise<Project[]> {
  return projectsService.listProjects('uploadable');
}
