/*
The Upload page's details: the project to upload into and the custom filter
fields, whose values apply to every file in the batch.
*/

import type { Dispatch, SetStateAction } from 'react';
import type { FilterDefinition } from '../../api/filters';
import type { Project } from '../../api/projects';
import { FormField, Input, Select } from '../ui';

interface UploadDetailsPanelProps {
  projects: Project[];
  isLoadingProjects: boolean;
  selectedProjectId: string;
  setSelectedProjectId: (id: string) => void;
  projectError: string | undefined;
  filterDefs: FilterDefinition[];
  filterValues: Record<string, string>;
  setFilterValues: Dispatch<SetStateAction<Record<string, string>>>;
}

export function UploadDetailsPanel({
  projects,
  isLoadingProjects,
  selectedProjectId,
  setSelectedProjectId,
  projectError,
  filterDefs,
  filterValues,
  setFilterValues,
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

        {filterDefs.length > 0 && (
          <div>
            <h3 className="text-label uppercase text-ink-muted">
              Document details
            </h3>
            <p className="text-small text-ink-muted">
              Applied to every file in this batch.
            </p>
            <div className="mt-2 grid grid-cols-2 gap-3 max-md:grid-cols-1">
              {filterDefs.map((def) => (
                <FormField
                  key={def.id}
                  label={def.name}
                  htmlFor={`filter-${def.id}`}
                >
                  {def.type === 'NUMBER' ? (
                    <Input
                      id={`filter-${def.id}`}
                      type="number"
                      value={filterValues[def.id] ?? ''}
                      onChange={(e) =>
                        setFilterValues((prev) => ({
                          ...prev,
                          [def.id]: e.target.value,
                        }))
                      }
                    />
                  ) : def.type === 'DATE' ? (
                    <Input
                      id={`filter-${def.id}`}
                      type="date"
                      value={filterValues[def.id] ?? ''}
                      onChange={(e) =>
                        setFilterValues((prev) => ({
                          ...prev,
                          [def.id]: e.target.value,
                        }))
                      }
                    />
                  ) : (
                    <Input
                      id={`filter-${def.id}`}
                      type="text"
                      placeholder={`Enter ${def.name.toLowerCase()}`}
                      value={filterValues[def.id] ?? ''}
                      onChange={(e) =>
                        setFilterValues((prev) => ({
                          ...prev,
                          [def.id]: e.target.value,
                        }))
                      }
                    />
                  )}
                </FormField>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
