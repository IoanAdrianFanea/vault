/*
Browser entry point: restores the saved download folder, then mounts the React
app into the page, inside an error boundary that shows a reload screen if it
crashes.
*/


import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { initSaveFolder } from './utils/saveFile'
import { ErrorBoundary } from './components/layout/ErrorBoundary'

void initSaveFolder();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
