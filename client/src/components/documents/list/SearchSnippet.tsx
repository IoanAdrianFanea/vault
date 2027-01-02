/*
Renders the snippet under a document that matches the keyword filter, with the
match highlighted.
*/


import { parseSnippet } from './parseSnippet';

export interface SearchSnippetProps {
  snippet: string;
  className?: string;
}

export function SearchSnippet({ snippet, className }: SearchSnippetProps) {
  const segments = parseSnippet(snippet);

  return (
    <span className={`block ${className ?? ''}`}>
      {segments.map((segment, index) =>
        segment.highlighted ? (
          <mark key={index}>{segment.text}</mark>
        ) : (
          <span key={index}>{segment.text}</span>
        ),
      )}
    </span>
  );
}
