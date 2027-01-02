/*
Tests for the admin's manage-members form: when the server refuses to add one
member, the form names them with the server's message, and still records the
members that were added.
*/

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { setAccessToken } from '../../../api/http';
import { ManageMembersModal } from './ManageMembersModal';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

describe('ManageMembersModal', () => {
  it('keeps the members that were added when another one fails', async () => {
    setAccessToken('token-1');
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        const path = new URL(url).pathname;
        if (init?.method === 'POST' && path === '/projects/project-1/members') {
          const { userId } = JSON.parse(String(init.body)) as {
            userId: string;
          };
          return userId === 'user-1'
            ? json({ statusCode: 404, message: 'User not found' }, 404)
            : json({ userId, projectId: 'project-1' }, 201);
        }
        if (path === '/projects/project-1/members') return json([]);
        if (path === '/users/search') {
          return json([
            { id: 'user-1', email: 'jane@example.com', fullName: 'Jane Doe' },
            {
              id: 'user-2',
              email: 'sam@example.com',
              fullName: 'Sam Lee',
              role: 'USER',
            },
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
    await user.click(screen.getByRole('checkbox', { name: /Sam Lee/ }));
    await user.click(screen.getByRole('button', { name: /Save changes/ }));

    expect(
      await screen.findByText("Couldn't add Jane Doe: User not found"),
    ).toBeInTheDocument();
    expect(onMembersUpdated).toHaveBeenCalledWith('project-1', 1);
    expect(screen.getByText('Current members (1)')).toBeInTheDocument();
    // Only Jane stays staged, so saving again doesn't re-add Sam.
    expect(
      screen.getByRole('button', { name: /Save changes \(1\)/ }),
    ).toBeInTheDocument();
  });
});
