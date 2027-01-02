/*
Tests for the admin's new-project form: when the server refuses the name, the
form shows the server's message.
*/

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { setAccessToken } from '../../../api/http';
import { CreateProjectModal } from './CreateProjectModal';

const RECYCLE_BIN_MESSAGE =
  'A project with this name is in the recycle bin. Restore it or choose another name.';

describe('CreateProjectModal', () => {
  it("shows the server's message when the name is refused", async () => {
    setAccessToken('token-1');
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({ statusCode: 409, message: RECYCLE_BIN_MESSAGE }),
            { status: 409, headers: { 'Content-Type': 'application/json' } },
          ),
      ),
    );
    const onCreated = vi.fn();
    const user = userEvent.setup();
    render(<CreateProjectModal isOpen onClose={vi.fn()} onCreated={onCreated} />);

    await user.type(screen.getByLabelText('Project name'), 'Bravo');
    await user.click(screen.getByRole('button', { name: 'Create project' }));

    expect(await screen.findByText(RECYCLE_BIN_MESSAGE)).toBeInTheDocument();
    expect(onCreated).not.toHaveBeenCalled();
  });
});
