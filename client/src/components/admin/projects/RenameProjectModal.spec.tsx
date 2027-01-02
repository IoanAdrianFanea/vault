/*
Tests for the admin's rename-project form: when the server refuses the new
name, the form shows the server's message.
*/

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { setAccessToken } from '../../../api/http';
import { RenameProjectModal } from './RenameProjectModal';

const DUPLICATE_MESSAGE = 'A project with this name already exists.';

describe('RenameProjectModal', () => {
  it("shows the server's message when the new name is refused", async () => {
    setAccessToken('token-1');
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({ statusCode: 409, message: DUPLICATE_MESSAGE }),
            { status: 409, headers: { 'Content-Type': 'application/json' } },
          ),
      ),
    );
    const onRenamed = vi.fn();
    const user = userEvent.setup();
    render(
      <RenameProjectModal
        isOpen
        projectId="project-1"
        currentName="Delta"
        onClose={vi.fn()}
        onRenamed={onRenamed}
      />,
    );

    const input = screen.getByLabelText('Project name');
    await user.clear(input);
    await user.type(input, 'Alpha');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText(DUPLICATE_MESSAGE)).toBeInTheDocument();
    expect(onRenamed).not.toHaveBeenCalled();
  });
});
