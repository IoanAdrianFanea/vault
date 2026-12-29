import * as fs from 'fs';
import * as path from 'path';
import { ExtractionService } from './extraction.service';

const fixture = (name: string): Buffer =>
  fs.readFileSync(path.join(__dirname, '..', '..', 'test', 'fixtures', name));

/**
 * Holds a file the way the server receives a small upload: as a slice of a
 * shared 64 KB memory block that still contains an earlier upload of the same
 * file further along. On a running server, pdf-parse 1 read past the slice
 * into those leftovers and failed with "bad XRef entry" or "Illegal
 * character". That failure only showed outside Vitest, so the regression test
 * for it is the smoke test in test/built-app.e2e-spec.ts; these tests check
 * the reader handles the layout.
 */
function asUploadInSharedBlock(
  bytes: Buffer,
  offset: number,
  leftoverAt: number,
): Buffer {
  const block = new ArrayBuffer(65536);
  bytes.copy(Buffer.from(block), leftoverAt);
  const upload = Buffer.from(block, offset, bytes.length);
  bytes.copy(upload);
  return upload;
}

describe('ExtractionService.extractTextFromPdfBuffer', () => {
  const service = new ExtractionService();

  it('reads the text and page count of a PDF', async () => {
    await expect(
      service.extractTextFromPdfBuffer(fixture('alpha.pdf')),
    ).resolves.toEqual({ text: 'Alpha site survey', pageCount: 1 });
  });

  it('reads small PDFs held in a shared memory block next to an earlier upload', async () => {
    const pdf = fixture('charlie.pdf');
    // Several uploads in a row, as on a running server.
    for (const [offset, leftoverAt] of [
      [0, 16792],
      [4096, 24000],
      [0, 16792],
      [4096, 24000],
      [0, 16792],
    ]) {
      const upload = asUploadInSharedBlock(pdf, offset, leftoverAt);
      await expect(service.extractTextFromPdfBuffer(upload)).resolves.toEqual({
        text: 'Charlie site survey',
        pageCount: 1,
      });
    }
  });

  it('leaves the uploaded bytes unchanged', async () => {
    const upload = asUploadInSharedBlock(fixture('charlie.pdf'), 4096, 24000);
    const before = Buffer.from(upload);

    await service.extractTextFromPdfBuffer(upload);

    expect(Buffer.compare(upload, before)).toBe(0);
  });

  it('rejects a file that is not a PDF', async () => {
    await expect(
      service.extractTextFromPdfBuffer(Buffer.from('not a pdf at all')),
    ).rejects.toThrow();
  });
});
