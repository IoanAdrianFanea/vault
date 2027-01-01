/*
Test for useApiData's guard against overlapping loads: when an older load
answers after a newer one, its result is ignored.
*/

import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useApiData } from './useApiData';

/** A promise the test resolves by hand. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

describe('useApiData', () => {
  it('keeps the newest result when an older load answers last', async () => {
    const first = deferred<string>();
    const second = deferred<string>();
    const answers = [first.promise, second.promise];
    const load = () => answers.shift()!;
    const { result } = renderHook(() => useApiData(load, '', 'Failed'));

    act(() => result.current.reload());
    await act(async () => second.resolve('new'));
    await act(async () => first.resolve('old'));

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toBe('new');
  });
});
