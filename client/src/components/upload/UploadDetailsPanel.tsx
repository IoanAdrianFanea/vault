/*
The Upload page's details: the project to upload into.
*/

import type { Project } from '../../api/projects';
import { FormField, Select } from '../ui';

interface UploadDetailsPanelProps {
  projects: Project[];
  isLoadingProjects: boolean;
  selectedProjectId: string;
  setSelectedProjectId: (id: string) => void;
  projectError: string | undefined;
}

export function UploadDetailsPanel({
  projects,
  isLoadingProjects,
  selectedProjectId,
  setSelectedProjectId,
  projectError,
}: UploadDetailsPanelProps) {
  return (
    <div className="rounded border border-line bg-canvas">
      <header className="border-b border-line px-4 py-3">
        <h2 className="text-panel text-ink">Upload details</h2>
      </header>
      <div className="space-y-4 p-4">
        <FormField
          label="Project"
          htmlFor="upload-project"
          error={projectError}
        >
          <Select
            id="upload-project"
            invalid={Boolean(projectError)}
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
            disabled={isLoadingProjects || projects.length === 0}
          >
            {isLoadingProjects ? (
              <option value="" disabled>
                Loading projects…
              </option>
            ) : projects.length === 0 ? (
              <option value="" disabled>
                No projects available — ask an admin to add you to a
                project
              </option>
            ) : (
              <>
                <option value="" disabled>
                  Choose a project
                </option>
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </>
            )}
          </Select>
        </FormField>
      </div>
    </div>
  );
}
