/*
Client for the custom filter field endpoints: any signed-in user can list them,
and admins can create, edit and delete them. Exposes them as the filtersService
object.
*/


import { apiRequest } from './http';
import type { Schema } from './schema';

export type FilterType = Schema<'FilterType'>;

export const MAX_ACTIVE_FILTERS = 5;

export type FilterDefinition = Schema<'FilterDefinitionDto'>;

export const filtersService = {
  /** Available to any authenticated user — filters power the upload form and document list for everyone. */
  listFilters(): Promise<FilterDefinition[]> {
    return apiRequest('/filters', { fallback: 'Failed to fetch filters' });
  },

  /** ADMIN ONLY */
  createFilter(name: string, type: FilterType): Promise<FilterDefinition> {
    return apiRequest('/filters', {
      method: 'POST',
      body: { name, type },
      fallback: 'Failed to create filter',
    });
  },

  /** ADMIN ONLY */
  updateFilter(
    id: string,
    payload: Schema<'UpdateFilterDefinitionDto'>,
  ): Promise<FilterDefinition> {
    return apiRequest(`/filters/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: payload,
      fallback: 'Failed to update filter',
    });
  },

  /** ADMIN ONLY */
  async deleteFilter(id: string): Promise<void> {
    await apiRequest(`/filters/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      fallback: 'Failed to delete filter',
    });
  },
};
