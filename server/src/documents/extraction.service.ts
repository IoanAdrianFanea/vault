/*
Extracts searchable text from uploads: unpdf (Mozilla's pdf.js) for PDFs and
English tesseract.js OCR for JPEG and PNG images. Used by DocumentsService during
upload.
*/


import { Injectable } from '@nestjs/common';
import { recognize } from 'tesseract.js';
import { extractText, getDocumentProxy } from 'unpdf';

// PDF text extraction and image OCR service
@Injectable()
export class ExtractionService {
  /**
   * Extract text from a PDF file
   */
  async extractTextFromPdfBuffer(
    buffer: Buffer,
  ): Promise<{ text: string; pageCount: number }> {
    // Give pdf.js its own copy. An upload can be a slice of a larger shared
    // memory block, and the reader must only ever see this file's bytes.
    const pdf = await getDocumentProxy(new Uint8Array(buffer));
    try {
      const { totalPages, text } = await extractText(pdf, { mergePages: true });

      return {
        text: text.replace(/\s+/g, ' ').trim(),
        pageCount: totalPages,
      };
    } finally {
      await pdf.loadingTask.destroy();
    }
  }

  /**
   * OCR a JPEG/PNG image so its text content becomes searchable (Phase 3).
   * Uses tesseract.js's English model; each call spins up and tears down its own
   * worker, which is simple and safe for the current per-upload volume.
   *
   * `errorHandler` is required here, not optional: without it, tesseract.js
   * rethrows worker-side failures (e.g. an unreadable/corrupt image) as an
   * uncaught exception on the worker's message port instead of only rejecting
   * the returned promise, which would crash the whole Node process. Providing
   * a handler (even a no-op) keeps that failure inside the awaited promise so
   * the caller's try/catch can handle it.
   */
  async extractTextFromImageBuffer(buffer: Buffer): Promise<{ text: string }> {
    const {
      data: { text },
    } = await recognize(buffer, 'eng', { errorHandler: () => {} });

    return { text: text.replace(/\s+/g, ' ').trim() };
  }
}
