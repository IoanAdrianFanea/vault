/*
Tests for the admin's manage-members form: when the server refuses to add a
member, the form shows the server's message.
*/

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { setAccessToken } from '../../api/http';
import { ManageMembersModal } from './ManageMembersModal';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

describe('ManageMembersModal', () => {
  it("shows the server's message when a member can't be added", async () => {
    setAccessToken('token-1');
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        const path = new URL(url).pathname;
        if (init?.method === 'POST' && path === '/projects/project-1/members') {
          return json({ statusCode: 404, message: 'User not found' }, 404);
        }
        if (path === '/projects/project-1/members') return json([]);
        if (path === '/users/search') {
          return json([
            { id: 'user-1', email: 'jane@example.com', fullName: 'Jane Doe' },
          ]);
        }
        return json({ message: `Unexpected request: ${path}` }, 500);
      }),
    );
    const onMembersUpdated = vi.fn();
    const user = userEvent.setup();
    render(
      <ManageMembersModal
        isOpen
        projectId="project-1"
        projectName="Project"
        onClose={vi.fn()}
        onMembersUpdated={onMembersUpdated}
      />,
    );

    await user.click(await screen.findByRole('checkbox', { name: /Jane Doe/ }));
    await user.click(screen.getByRole('button', { name: /Save changes/ }));

    expect(await screen.findByText('User not found')).toBeInTheDocument();
    expect(onMembersUpdated).not.toHaveBeenCalled();
  });
});
