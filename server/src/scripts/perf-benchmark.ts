/*
Times the real document services against the database built by perf-seed.ts:
the documents list (first and last page, one project, each sort order,
keyword), status counts, one document and search, each as an admin and as a
member. Every scenario runs a few times untimed, then RUNS times, and the
script reports the median and slowest time, flagging anything over TARGET_MS.
It works on a throwaway copy of perf.db (see perf-environment.ts). Run it with
`npm run perf:bench -- <folder>`. It is not part of CI.
*/
// Direct fs usage allowed: performance benchmark script, removing its temporary copy afterwards.

// Must stay the first import: it prepares the environment AppModule reads on import.
import { seedFolder, workDir } from './perf-environment';
import type { INestApplicationContext } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import * as fs from 'fs';
import * as path from 'path';
import { performance } from 'perf_hooks';
import { AppModule } from '../app.module';
import {
  DOCUMENTS_PAGE_SIZE,
  DocumentReadService,
} from '../documents/document-read.service';
import { DocumentSearchService } from '../documents/document-search.service';
import type { PerfInfo } from './perf-seed';

const WARM_UP_RUNS = 3;
const RUNS = 20;
const TARGET_MS = 300;

interface Scenario {
  name: string;
  run: (userId: string) => Promise<unknown>;
}

interface Result {
  name: string;
  who: string;
  medianMs: number;
  slowestMs: number;
}

async function time(
  scenario: Scenario,
  userId: string,
): Promise<{ medianMs: number; slowestMs: number }> {
  for (let i = 0; i < WARM_UP_RUNS; i++) await scenario.run(userId);
  const times: number[] = [];
  for (let i = 0; i < RUNS; i++) {
    const start = performance.now();
    await scenario.run(userId);
    times.push(performance.now() - start);
  }
  times.sort((a, b) => a - b);
  const middle = Math.floor(times.length / 2);
  const medianMs =
    times.length % 2 ? times[middle] : (times[middle - 1] + times[middle]) / 2;
  return { medianMs, slowestMs: times[times.length - 1] };
}

function printResults(results: Result[]): void {
  const nameWidth = Math.max(
    ...results.map((r) => r.name.length),
    'Scenario'.length,
  );
  const row = (cells: string[]) =>
    `${cells[0].padEnd(nameWidth)}  ${cells[1].padEnd(6)}  ${cells[2].padStart(8)}  ${cells[3].padStart(8)}  ${cells[4]}`;
  console.log('');
  console.log(row(['Scenario', 'As', 'Median', 'Slowest', '']));
  console.log('-'.repeat(nameWidth + 36));
  for (const r of results) {
    const flag = r.slowestMs > TARGET_MS ? `over ${TARGET_MS} ms` : '';
    console.log(
      row([
        r.name,
        r.who,
        `${r.medianMs.toFixed(1)} ms`,
        `${r.slowestMs.toFixed(1)} ms`,
        flag,
      ]),
    );
  }
  const over = results.filter((r) => r.slowestMs > TARGET_MS).length;
  console.log('');
  console.log(
    over === 0
      ? `Every scenario is under ${TARGET_MS} ms.`
      : `${over} of ${results.length} scenarios are over ${TARGET_MS} ms at their slowest.`,
  );
}

async function main(): Promise<void> {
  const info = JSON.parse(
    fs.readFileSync(path.join(seedFolder, 'perf-info.json'), 'utf8'),
  ) as PerfInfo;
  let app: INestApplicationContext | undefined;
  try {
    console.log(
      'Starting the app against a copy of the performance database...',
    );
    app = await NestFactory.createApplicationContext(AppModule, {
      logger: ['error', 'warn'],
    });
    const read = app.get(DocumentReadService, { strict: false });
    const search = app.get(DocumentSearchService, { strict: false });

    const sortOrders = [
      'upload-newest',
      'upload-oldest',
      'name-asc',
      'name-desc',
      'status',
    ] as const;
    // Each user's last page: paging is slowest at the end of the list.
    const lastPage: Record<string, number> = {};
    for (const userId of [info.adminId, info.memberId]) {
      const { total } = await read.listDocuments(userId, {});
      lastPage[userId] = Math.ceil(total / DOCUMENTS_PAGE_SIZE);
    }

    const scenarios: Scenario[] = [
      { name: 'List, first page', run: (u) => read.listDocuments(u, {}) },
      {
        name: 'List, last page',
        run: (u) => read.listDocuments(u, { page: lastPage[u] }),
      },
      {
        name: 'List, one project',
        run: (u) => read.listDocuments(u, { projectId: info.memberProjectId }),
      },
      ...sortOrders.map((sortBy) => ({
        name: `List, sorted ${sortBy}`,
        run: (u: string) => read.listDocuments(u, { sortBy }),
      })),
      {
        name: `List, keyword "${info.commonTerm}"`,
        run: (u) => read.listDocuments(u, { mainFilter: info.commonTerm }),
      },
      { name: 'Status counts', run: (u) => read.getStatusCounts(u, {}) },
      {
        name: 'Status counts, one project',
        run: (u) =>
          read.getStatusCounts(u, { projectId: info.memberProjectId }),
      },
      {
        name: 'One document',
        run: (u) => read.getDocument(info.documentId, u),
      },
      {
        name: `Search "${info.commonTerm}"`,
        run: (u) => search.searchDocuments(u, info.commonTerm),
      },
      {
        name: `Search "${info.rareTerm}"`,
        run: (u) => search.searchDocuments(u, info.rareTerm),
      },
    ];

    const results: Result[] = [];
    for (const scenario of scenarios) {
      for (const [who, userId] of [
        ['admin', info.adminId],
        ['member', info.memberId],
      ] as const) {
        const { medianMs, slowestMs } = await time(scenario, userId);
        results.push({ name: scenario.name, who, medianMs, slowestMs });
        process.stdout.write('.');
      }
    }
    printResults(results);
  } finally {
    await app?.close();
    process.chdir(seedFolder);
    fs.rmSync(workDir, { recursive: true, force: true });
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.stack : error);
  process.exit(1);
});
