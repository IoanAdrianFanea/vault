/*
Catches a crash anywhere in the app and shows a "something went wrong" screen
with a reload button, instead of a blank page. Wraps the whole app in main.tsx.
*/


import { Component, type ReactNode } from 'react';
import { Button } from '../ui';
import { AuthLayout } from './AuthLayout';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <AuthLayout
        title="Something went wrong"
        description="Reload the page to try again. If it keeps happening, tell your admin."
      >
        <Button variant="primary" className="w-full" onClick={() => window.location.reload()}>
          Reload page
        </Button>
      </AuthLayout>
    );
  }
}
