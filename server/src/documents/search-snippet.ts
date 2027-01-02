/*
The snippet shown under a document that matches the keyword filter: the text
around the first match, or the file name when only the name matches, with the
match wrapped in <mark> tags.
*/

const CHARS_BEFORE = 80;
const CHARS_AFTER = 80;

export function buildSearchSnippet(
  filename: string,
  text: string | null | undefined,
  term: string,
): string {
  const lowerTerm = term.toLowerCase();

  // Normalize whitespace so the snippet reads as one line.
  const normalizedText = (text ?? '').replace(/\s+/g, ' ').trim();
  const textIndex = normalizedText.toLowerCase().indexOf(lowerTerm);
  if (textIndex !== -1) {
    return textSnippet(normalizedText, textIndex, term.length);
  }

  const nameIndex = filename.toLowerCase().indexOf(lowerTerm);
  if (nameIndex !== -1) {
    return `Filename: ${highlight(filename, nameIndex, term.length)}`;
  }

  // The database matched the raw text, but not once its spaces and line breaks
  // are squashed (a keyword with two spaces in a row, for example).
  return '...';
}

function textSnippet(text: string, matchIndex: number, matchLength: number) {
  const startIndex = Math.max(0, matchIndex - CHARS_BEFORE);
  const endIndex = Math.min(
    text.length,
    matchIndex + matchLength + CHARS_AFTER,
  );
  const prefixEllipsis = startIndex > 0 ? '... ' : '';
  const suffixEllipsis = endIndex < text.length ? ' ...' : '';
  const snippet = text.substring(startIndex, endIndex);

  return `${prefixEllipsis}${highlight(snippet, matchIndex - startIndex, matchLength)}${suffixEllipsis}`;
}

function highlight(text: string, start: number, length: number) {
  const end = start + length;
  return `${text.substring(0, start)}<mark>${text.substring(start, end)}</mark>${text.substring(end)}`;
}
