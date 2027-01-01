/*
Client for the authentication and own-profile endpoints: register, log in and
out, fetch or update the current user, change password and verify an email
address. Exposes them as the authService object.
*/


import { apiRequest } from './http';
import type { Schema } from './schema';

export type LoginResponse = Schema<'LoginResponseDto'>;
export type MessageResponse = Schema<'MessageDto'>;
export type User = Schema<'UserProfileDto'>;
export type UpdateMePayload = Schema<'ProfileDto'>;

// Auth service
export const authService = {
  /** Register a new user. */
  register(email: string, password: string, fullName?: string): Promise<MessageResponse> {
    return apiRequest('/auth/register', {
      method: 'POST',
      auth: false,
      body: { email, password, ...(fullName ? { fullName } : {}) },
      fallback: 'Registration failed',
    });
  },

  /** Login with email and password. */
  login(email: string, password: string): Promise<LoginResponse> {
    return apiRequest('/auth/login', {
      method: 'POST',
      auth: false,
      body: { email, password },
      fallback: 'Login failed',
    });
  },

  /** Get current user information. */
  getMe(): Promise<User> {
    return apiRequest('/auth/me', { fallback: 'Failed to get user information' });
  },

  /** Logout user. Revokes refresh tokens on the backend. */
  async logout(): Promise<void> {
    await apiRequest('/auth/logout', { method: 'POST', fallback: 'Logout failed' });
  },

  /** PATCH /auth/me - Update user profile information. */
  updateMe(profileData: UpdateMePayload): Promise<User> {
    return apiRequest('/auth/me', {
      method: 'PATCH',
      body: profileData,
      fallback: 'Failed to update user information',
    });
  },

  /** PATCH /auth/me/password - Change own password. */
  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    await apiRequest('/auth/me/password', {
      method: 'PATCH',
      body: { currentPassword, newPassword },
      fallback: 'Failed to change password',
    });
  },

  /** GET /auth/verify-email?token=xxx — verify email from link in inbox. */
  verifyEmail(token: string): Promise<MessageResponse> {
    return apiRequest(`/auth/verify-email?token=${encodeURIComponent(token)}`, {
      auth: false,
      fallback: 'Email verification failed',
    });
  },
};
