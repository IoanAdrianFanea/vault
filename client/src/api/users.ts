/*
Client for the admin user-management endpoints: list, search, create, edit and
delete users, change roles and approve or reject account requests. Also provides
bulk helpers that tolerate partial failures.
*/


import { apiRequest } from './http';
import type { Schema } from './schema';

export type AccountStatus = Schema<'AccountStatus'>;
export type UserRole = Schema<'UserRole'>;

export type UserSummary = Schema<'UserDto'>;

export type UserWithStatus = UserSummary;

export type CreateUserPayload = Schema<'CreateUserDto'>;

export function createUser(payload: CreateUserPayload): Promise<UserSummary> {
  return apiRequest('/users', {
    method: 'POST',
    body: payload,
    fallback: 'Failed to create user',
  });
}

export function searchUsers(q: string): Promise<UserSummary[]> {
  const params = new URLSearchParams({ q });
  return apiRequest(`/users/search?${params}`, { fallback: 'Failed to search users' });
}

export function findAllUsers(): Promise<UserSummary[]> {
  return apiRequest('/users', { fallback: 'Failed to fetch users' });
}

export function setUserRole(userId: string, role: UserRole): Promise<UserSummary> {
  return apiRequest(`/users/${encodeURIComponent(userId)}/role`, {
    method: 'POST',
    body: { role },
    fallback: 'Failed to update user role',
  });
}

export async function deleteUser(userId: string): Promise<void> {
  await apiRequest(`/users/${encodeURIComponent(userId)}`, {
    method: 'DELETE',
    fallback: 'Failed to delete user',
  });
}

export function getPendingUsers(): Promise<UserWithStatus[]> {
  return apiRequest('/users/pending', { fallback: 'Failed to fetch pending users' });
}

export function getRejectedUsers(): Promise<UserWithStatus[]> {
  return apiRequest('/users/rejected', { fallback: 'Failed to fetch rejected users' });
}

export function updateUserAccountStatus(
  userId: string,
  status: AccountStatus,
): Promise<UserWithStatus> {
  return apiRequest(`/users/${encodeURIComponent(userId)}/status`, {
    method: 'PATCH',
    body: { status },
    fallback: 'Failed to update account status',
  });
}

export type AdminEditUserPayload = Schema<'AdminEditUserDto'>;

export function adminEditUser(userId: string, payload: AdminEditUserPayload): Promise<UserSummary> {
  return apiRequest(`/users/${encodeURIComponent(userId)}`, {
    method: 'PATCH',
    body: payload,
    fallback: 'Failed to update user',
  });
}

// Bulk helpers — use allSettled so partial failures are handled gracefully

export async function bulkDeleteUsers(
  ids: string[],
): Promise<{ succeeded: string[]; failed: number; firstError?: string }> {
  const results = await Promise.allSettled(ids.map((id) => deleteUser(id)));
  const succeeded = ids.filter((_, i) => results[i].status === 'fulfilled');
  const firstRejected = results.find(
    (r): r is PromiseRejectedResult => r.status === 'rejected',
  );
  const reason = firstRejected?.reason;
  return {
    succeeded,
    failed: results.filter((r) => r.status === 'rejected').length,
    ...(reason instanceof Error ? { firstError: reason.message } : {}),
  };
}

export async function bulkUpdateAccountStatus(
  ids: string[],
  status: AccountStatus,
): Promise<{ updated: UserWithStatus[]; succeededIds: string[]; failed: number }> {
  const results = await Promise.allSettled(ids.map((id) => updateUserAccountStatus(id, status)));
  const updated: UserWithStatus[] = [];
  const succeededIds: string[] = [];
  results.forEach((r, i) => {
    if (r.status === 'fulfilled') {
      updated.push(r.value);
      succeededIds.push(ids[i]);
    }
  });
  return { updated, succeededIds, failed: results.filter((r) => r.status === 'rejected').length };
}
