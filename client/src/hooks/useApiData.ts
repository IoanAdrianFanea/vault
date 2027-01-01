/*
Loads a page's data: keeps the data, whether it is loading and the error
message, and can load it again. Only the latest load counts: a result that
arrives after the page has closed, or after a newer load started, is ignored.
*/

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react';

export interface ApiData<T> {
  data: T;
  /** Updates the loaded data in place, for example after a rename. */
  setData: Dispatch<SetStateAction<T>>;
  isLoading: boolean;
  /** The last load's error message; cleared when a load succeeds. */
  error: string;
  reload: () => void;
}

/**
 * Loads data when the page opens. `load` must not change between renders:
 * pass an API function, or wrap it in useCallback.
 */
export function useApiData<T>(
  load: () => Promise<T>,
  initialData: T,
  fallbackError: string,
): ApiData<T> {
  const [data, setData] = useState(initialData);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  // Counts loads, so a result is only used if no newer load has started.
  const latestLoad = useRef(0);
  const isOpen = useRef(false);

  const run = useCallback(() => {
    const thisLoad = ++latestLoad.current;
    const isLatest = () => isOpen.current && thisLoad === latestLoad.current;
    load()
      .then((result) => {
        if (!isLatest()) return;
        setData(result);
        setError('');
      })
      .catch((err: unknown) => {
        if (isLatest()) setError(err instanceof Error ? err.message : fallbackError);
      })
      .finally(() => {
        if (isLatest()) setIsLoading(false);
      });
  }, [load, fallbackError]);

  useEffect(() => {
    isOpen.current = true;
    run();
    return () => {
      isOpen.current = false;
    };
  }, [run]);

  const reload = useCallback(() => {
    setIsLoading(true);
    run();
  }, [run]);

  return { data, setData, isLoading, error, reload };
}
