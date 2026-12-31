/*
Document search: finds documents whose text or file name contains the query and
returns them with a highlighted snippet. Non-admins only find documents from
projects they belong to.
*/

import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ProjectAccessService } from '../projects/project-access.service';
import { LIVE_PROJECT_WHERE } from '../projects/project-visibility';

@Injectable()
export class DocumentSearchService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projectAccess: ProjectAccessService,
  ) {}

  /**
   * Search documents by filename and text content
   */
  async searchDocuments(userId: string, query: string) {
    // Return empty results for invalid queries
    if (!query || query.trim().length < 2) {
      return { results: [] };
    }

    const user = await this.projectAccess.findUser(userId);
    const allowedProjectIds =
      await this.projectAccess.getAccessibleProjectIds(user);

    const lowerQuery = query.toLowerCase();

    const allDocuments = await this.prisma.document.findMany({
      where: {
        deletedAt: null,
        project: LIVE_PROJECT_WHERE,
        ...(allowedProjectIds !== null && {
          projectId: { in: allowedProjectIds },
        }),
      },
      include: {
        text: {
          select: {
            extractedText: true,
          },
        },
        project: { select: { name: true } },
      },
      orderBy: { uploadedAt: 'desc' },
    });

    // Filter documents that contain the query in filename or text content (case-insensitive)
    const matchingDocuments = allDocuments
      .filter((doc) => {
        const filename = doc.originalFilename.toLowerCase();
        const text = doc.text?.extractedText || '';
        const lowerText = text.toLowerCase();

        return filename.includes(lowerQuery) || lowerText.includes(lowerQuery);
      })
      .slice(0, 20); // Limit to 20 results

    // Generate snippets for each result
    const results = matchingDocuments.map((doc) => {
      const filename = doc.originalFilename.toLowerCase();
      const text = doc.text?.extractedText || '';
      const lowerText = text.toLowerCase();

      // Check if query matches in filename
      const matchesFilename = filename.includes(lowerQuery);
      const matchesText = lowerText.includes(lowerQuery);

      let snippet: string;
      if (matchesText) {
        // If query found in text, create text snippet
        snippet = this.createSnippet(text, query);
      } else if (matchesFilename) {
        // If query only found in filename, create filename snippet
        snippet = this.createFilenameSnippet(doc.originalFilename, query);
      } else {
        snippet = '...';
      }

      return {
        documentId: doc.id,
        filename: doc.originalFilename,
        snippet,
        projectName: doc.project.name,
      };
    });

    return { results };
  }

  /**
   * Create a contextual snippet with highlighted match
   */
  private createSnippet(text: string, query: string): string {
    const CHARS_BEFORE = 80;
    const CHARS_AFTER = 80;

    // Normalize whitespace in text
    const normalizedText = text.replace(/\s+/g, ' ').trim();

    // Find first match (case-insensitive)
    const lowerText = normalizedText.toLowerCase();
    const lowerQuery = query.toLowerCase();
    const matchIndex = lowerText.indexOf(lowerQuery);

    // No match found (shouldn't happen due to query, but safety check)
    if (matchIndex === -1) {
      return '...';
    }

    // Calculate snippet boundaries
    const startIndex = Math.max(0, matchIndex - CHARS_BEFORE);
    const endIndex = Math.min(
      normalizedText.length,
      matchIndex + query.length + CHARS_AFTER,
    );

    // Extract snippet
    const snippet = normalizedText.substring(startIndex, endIndex);

    // Add ellipsis if clipped
    const prefixEllipsis = startIndex > 0 ? '... ' : '';
    const suffixEllipsis = endIndex < normalizedText.length ? ' ...' : '';

    // Highlight the match with <mark> tags
    const matchStart = matchIndex - startIndex;
    const matchEnd = matchStart + query.length;
    const beforeMatch = snippet.substring(0, matchStart);
    const match = snippet.substring(matchStart, matchEnd);
    const afterMatch = snippet.substring(matchEnd);

    return `${prefixEllipsis}${beforeMatch}<mark>${match}</mark>${afterMatch}${suffixEllipsis}`;
  }

  /**
   * Create a snippet for filename matches
   */
  private createFilenameSnippet(filename: string, query: string): string {
    const lowerFilename = filename.toLowerCase();
    const lowerQuery = query.toLowerCase();
    const matchIndex = lowerFilename.indexOf(lowerQuery);

    if (matchIndex === -1) {
      return `Filename: ${filename}`;
    }

    // Highlight the match in the filename
    const beforeMatch = filename.substring(0, matchIndex);
    const match = filename.substring(matchIndex, matchIndex + query.length);
    const afterMatch = filename.substring(matchIndex + query.length);

    return `Filename: ${beforeMatch}<mark>${match}</mark>${afterMatch}`;
  }
}
