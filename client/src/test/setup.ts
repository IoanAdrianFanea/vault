/*
Runs before every client test file: adds the jest-dom checks such as
toBeInTheDocument() to expect, and resets the page and session storage after
each test so tests never affect each other.
*/

import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

afterEach(() => {
  cleanup();
  sessionStorage.clear();
});
