/*
Builds a separate SQLite database for performance tests: 30 projects, 20 users
and 20,000 documents with realistic names, dates, statuses and 2-20 KB of
extracted text each, plus a tiny placeholder file per document. It writes only
into the folder given on the command line, which must be new or empty, so it
can never touch dev.db or a live database. The data comes from a fixed random
seed, so every run builds the same documents. Run it with
`npm run perf:seed -- <folder>`, then time it with `npm run perf:bench`.
*/
// Direct fs usage allowed: performance test seed script, writing only into its own new folder.

import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import { DocumentStatus, PrismaClient, type Prisma } from '@prisma/client';
import Database from 'better-sqlite3';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import {
  activeDocumentKey,
  deletedDocumentKey,
  documentFileName,
  extensionForMimeType,
} from '../storage/storage-keys';

const PROJECT_COUNT = 30;
const ARCHIVED_PROJECTS = 2;
const DELETED_PROJECTS = 1;
const ADMIN_COUNT = 2;
const MEMBER_COUNT = 18;
const DOCUMENT_COUNT = 20_000;
const SPAN_DAYS = 3 * 365;
// A word found in very few documents, for the keyword benchmark.
const RARE_TERM = 'zephyrquartz';
const COMMON_TERM = 'concrete';
const MIGRATIONS_DIR = path.resolve(
  __dirname,
  '..',
  '..',
  'prisma',
  'migrations',
);

/** Facts the benchmark needs about the seeded data. */
export interface PerfInfo {
  adminId: string;
  /** The member who can see the most documents: the slowest case for a member. */
  memberId: string;
  /** The member's project with the most documents. */
  memberProjectId: string;
  /** A processed document in that project. */
  documentId: string;
  commonTerm: string;
  rareTerm: string;
}

/** A project row with the fields the seed sets always present and typed as dates. */
type SeedProject = Prisma.ProjectCreateManyInput & {
  id: string;
  archivedAt?: Date;
  deletedAt?: Date;
};

// better-sqlite3 ships without type definitions, so describe the methods used here.
interface SqliteDatabase {
  exec(sql: string): void;
  close(): void;
}
const SqliteDb = Database as unknown as new (file: string) => SqliteDatabase;

/** Small seeded random number generator (mulberry32): the same seed gives the same data. */
function createRandom(seed: number) {
  let state = seed;
  const next = (): number => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (min: number, max: number) =>
    min + Math.floor(next() * (max - min + 1));
  const pick = <T>(items: readonly T[]): T =>
    items[Math.floor(next() * items.length)];
  return { next, int, pick };
}

const random = createRandom(20270101);

function makeId(): string {
  let id = 'c';
  while (id.length < 25) id += random.int(0, 35).toString(36);
  return id;
}

const PLACES = [
  'Riverside',
  'Harbour',
  'Kingsway',
  'Northgate',
  'Elm Park',
  'Station Road',
  'Canal Street',
  'Westfield',
  'Old Mill',
  'Queens Dock',
  'Hillcrest',
  'Market Square',
  'Victoria Wharf',
  'Oakwood',
  'Brunel Yard',
  'Castle Quay',
] as const;
const PROJECT_TYPES = [
  'Tower',
  'School Extension',
  'Bridge Refurbishment',
  'Office Fit-out',
  'Housing Phase 2',
  'Car Park',
  'Retail Unit',
  'Health Centre',
] as const;
const FIRST_NAMES = [
  'Amira',
  'Ben',
  'Chloe',
  'Dev',
  'Elena',
  'Femi',
  'Grace',
  'Hassan',
  'Isla',
  'Jonah',
  'Kasia',
  'Liam',
  'Maya',
  'Nico',
  'Olu',
  'Priya',
  'Rory',
  'Sana',
  'Tom',
  'Zara',
] as const;
const LAST_NAMES = [
  'Ahmed',
  'Brown',
  'Clarke',
  'Davies',
  'Evans',
  'Fischer',
  'Green',
  'Hughes',
  'Iqbal',
  'Jones',
  'Khan',
  'Lewis',
  'Murphy',
  'Novak',
  'Owusu',
  'Patel',
  'Quinn',
  'Reid',
  'Singh',
  'Taylor',
] as const;
const TRADES = [
  'Groundworks',
  'Scaffolding',
  'Electrical',
  'Roofing',
  'Drylining',
  'Plumbing',
] as const;
const WORDS = [
  'concrete',
  'delivery',
  'invoice',
  'steel',
  'rebar',
  'formwork',
  'scaffold',
  'inspection',
  'foundation',
  'drainage',
  'survey',
  'drawing',
  'revision',
  'contractor',
  'supplier',
  'site',
  'quantity',
  'tonnes',
  'cubic',
  'metres',
  'pour',
  'slab',
  'column',
  'beam',
  'render',
  'brick',
  'timber',
  'insulation',
  'plaster',
  'electrical',
  'cable',
  'conduit',
  'valve',
  'pump',
  'crane',
  'excavation',
  'backfill',
  'kerb',
  'asphalt',
  'signed',
  'received',
  'approved',
  'pending',
  'payment',
  'terms',
  'net',
  'total',
  'vat',
  'reference',
  'order',
  'weather',
  'safety',
  'permit',
] as const;

function pad(n: number, width: number): string {
  return String(n).padStart(width, '0');
}

function isoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** A realistic file name and its MIME type. */
function makeFileName(uploadedAt: Date): { name: string; mimeType: string } {
  const day = isoDay(uploadedAt);
  const compactDay = day.replaceAll('-', '');
  const year = uploadedAt.getUTCFullYear();
  const choice = random.int(0, 8);
  switch (choice) {
    case 0:
      return {
        name: `Delivery note DN-${pad(random.int(1, 99999), 5)}.pdf`,
        mimeType: 'application/pdf',
      };
    case 1:
      return {
        name: `Invoice INV-${year}-${pad(random.int(1, 9999), 4)}.pdf`,
        mimeType: 'application/pdf',
      };
    case 2:
      return {
        name: `Site survey ${random.pick(PLACES)} ${day}.pdf`,
        mimeType: 'application/pdf',
      };
    case 3:
      return {
        name: `Drawing ${random.pick(['A', 'S', 'M', 'E'])}-${pad(random.int(100, 999), 3)} rev ${random.pick(['A', 'B', 'C', 'D'])}.pdf`,
        mimeType: 'application/pdf',
      };
    case 4:
      return {
        name: `Site photo ${day} ${pad(random.int(1, 999), 3)}.jpg`,
        mimeType: 'image/jpeg',
      };
    case 5:
      return {
        name: `RAMS ${random.pick(TRADES)} v${random.int(1, 6)}.pdf`,
        mimeType: 'application/pdf',
      };
    case 6:
      return {
        name: `Timesheet week ${random.int(1, 52)} ${year}.pdf`,
        mimeType: 'application/pdf',
      };
    case 7:
      return {
        name: `Purchase order PO-${pad(random.int(1, 99999), 5)}.pdf`,
        mimeType: 'application/pdf',
      };
    default:
      return {
        name: `Scan_${compactDay}_${pad(random.int(1, 9999), 4)}.png`,
        mimeType: 'image/png',
      };
  }
}

/** Extracted text of 2-20 KB built from site vocabulary. */
function makeText(fileName: string, withRareTerm: boolean): string {
  const target = random.int(2_048, 20_480);
  const parts: string[] = [fileName, '\n'];
  let length = fileName.length + 1;
  while (length < target) {
    const wordCount = random.int(6, 16);
    const sentence: string[] = [];
    for (let i = 0; i < wordCount; i++) {
      sentence.push(
        random.next() < 0.08 ? String(random.int(1, 5000)) : random.pick(WORDS),
      );
    }
    const line = sentence.join(' ') + '.\n';
    parts.push(line);
    length += line.length;
  }
  if (withRareTerm)
    parts.splice(
      random.int(2, parts.length - 1),
      0,
      `Reference ${RARE_TERM}.\n`,
    );
  return parts.join('');
}

function prepareFolder(folder: string): void {
  if (fs.existsSync(folder) && fs.readdirSync(folder).length > 0) {
    throw new Error(`${folder} is not empty. Choose a new or empty folder.`);
  }
  fs.mkdirSync(folder, { recursive: true });
}

/** Runs every migration.sql in order, the same SQL `prisma migrate deploy` applies. */
function applyMigrations(dbFile: string): void {
  const db = new SqliteDb(dbFile);
  try {
    const migrations = fs
      .readdirSync(MIGRATIONS_DIR, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();
    for (const name of migrations) {
      db.exec(
        fs.readFileSync(
          path.join(MIGRATIONS_DIR, name, 'migration.sql'),
          'utf8',
        ),
      );
    }
  } finally {
    db.close();
  }
}

async function main(): Promise<void> {
  const folder = path.resolve(
    process.argv[2] ?? path.join(os.tmpdir(), 'vault-perf'),
  );
  prepareFolder(folder);
  const dbFile = path.join(folder, 'perf.db');
  const storageRoot = path.join(folder, 'storage');
  const started = Date.now();
  console.log(`Building the performance test database in ${folder}`);

  applyMigrations(dbFile);
  const prisma = new PrismaClient({
    adapter: new PrismaBetterSqlite3({ url: `file:${dbFile}` }),
  });

  try {
    const now = new Date();
    const daysAgo = (days: number) =>
      new Date(now.getTime() - days * 86_400_000);

    // Users: the first ADMIN_COUNT are admins, the rest are members.
    const users = Array.from({ length: ADMIN_COUNT + MEMBER_COUNT }, (_, i) => {
      const isAdmin = i < ADMIN_COUNT;
      const fullName = `${FIRST_NAMES[i % FIRST_NAMES.length]} ${LAST_NAMES[(i * 7) % LAST_NAMES.length]}`;
      return {
        id: makeId(),
        email: isAdmin
          ? `admin${i + 1}@perf.test`
          : `user${pad(i - ADMIN_COUNT + 1, 2)}@perf.test`,
        fullName,
        // Nobody signs in to this database, so no real password is needed.
        passwordHash: 'not-a-real-hash',
        role: isAdmin ? ('ADMIN' as const) : ('USER' as const),
        accountStatus: 'ACTIVE' as const,
        emailVerifiedAt: daysAgo(SPAN_DAYS),
        createdAt: daysAgo(SPAN_DAYS),
      };
    });
    await prisma.user.createMany({ data: users });
    const admins = users.slice(0, ADMIN_COUNT);
    const members = users.slice(ADMIN_COUNT);

    // Projects: the last ones are archived, then deleted.
    const projectNames = new Set<string>();
    while (projectNames.size < PROJECT_COUNT) {
      projectNames.add(`${random.pick(PLACES)} ${random.pick(PROJECT_TYPES)}`);
    }
    const firstArchived = PROJECT_COUNT - ARCHIVED_PROJECTS - DELETED_PROJECTS;
    const firstDeleted = PROJECT_COUNT - DELETED_PROJECTS;
    const projects = [...projectNames].map((name, i) => {
      const project: SeedProject = {
        id: makeId(),
        name,
        createdAt: daysAgo(SPAN_DAYS + 30),
      };
      if (i >= firstArchived && i < firstDeleted) {
        project.archivedAt = daysAgo(random.int(10, 200));
        project.archivedById = admins[0].id;
        project.archivedByEmail = admins[0].email;
        project.archiveSizeBytes = BigInt(random.int(50, 900) * 1_000_000);
      }
      if (i >= firstDeleted) {
        project.deletedAt = daysAgo(random.int(1, 20));
        project.deletedById = admins[0].id;
        project.deletedByEmail = admins[0].email;
      }
      return project;
    });
    await prisma.project.createMany({ data: projects });
    // Archived projects keep their documents in the archive zip, not in the table.
    const projectsWithDocuments = projects.filter((p) => !p.archivedAt);
    const activeProjects = projectsWithDocuments.filter((p) => !p.deletedAt);

    // Memberships: every member is in 2 to 5 active projects.
    const membersOf = new Map<string, string[]>();
    const memberships: Prisma.ProjectMembershipCreateManyInput[] = [];
    for (const member of members) {
      const chosen = new Set<string>();
      const target = random.int(2, 5);
      while (chosen.size < target) chosen.add(random.pick(activeProjects).id);
      for (const projectId of chosen) {
        memberships.push({ userId: member.id, projectId });
        membersOf.set(projectId, [
          ...(membersOf.get(projectId) ?? []),
          member.id,
        ]);
      }
    }
    await prisma.projectMembership.createMany({ data: memberships });

    // Uneven project sizes, like real sites: some have far more documents.
    const weights = projectsWithDocuments.map(() => random.int(1, 10) ** 2);
    const totalWeight = weights.reduce((sum, w) => sum + w, 0);
    const pickProject = () => {
      let roll = random.next() * totalWeight;
      for (let i = 0; i < weights.length; i++) {
        roll -= weights[i];
        if (roll < 0) return projectsWithDocuments[i];
      }
      return projectsWithDocuments[projectsWithDocuments.length - 1];
    };
    const usersById = new Map(users.map((u) => [u.id, u]));

    const rareDocuments = new Set<number>();
    while (rareDocuments.size < 3)
      rareDocuments.add(random.int(0, DOCUMENT_COUNT - 1));

    const documents: (Prisma.DocumentCreateManyInput & { id: string })[] = [];
    const texts: Prisma.DocumentTextCreateManyInput[] = [];

    for (let i = 0; i < DOCUMENT_COUNT; i++) {
      const project = pickProject();
      const uploaderId = random.pick(
        membersOf.get(project.id) ?? [admins[1].id],
      );
      const uploader = usersById.get(uploaderId)!;
      const uploadedAt = new Date(
        daysAgo(SPAN_DAYS).getTime() + random.next() * SPAN_DAYS * 86_400_000,
      );
      const { name, mimeType } = makeFileName(uploadedAt);
      const id = makeId();

      const roll = random.next();
      const status =
        roll < 0.92
          ? DocumentStatus.PROCESSED
          : roll < 0.97
            ? DocumentStatus.FAILED
            : roll < 0.99
              ? DocumentStatus.PROCESSING
              : DocumentStatus.UPLOADED;
      const isDeleted = Boolean(project.deletedAt) || random.next() < 0.02;
      const fileName = documentFileName(id, extensionForMimeType(mimeType));
      const storageKey = isDeleted
        ? deletedDocumentKey(project.id, fileName)
        : activeDocumentKey(project.id, fileName);

      documents.push({
        id,
        projectId: project.id,
        uploadedById: uploader.id,
        uploadedByEmail: uploader.email,
        uploadedByName: uploader.fullName,
        originalFilename: name,
        storageKey,
        mimeType,
        sizeBytes: random.int(50_000, 8_000_000),
        uploadedAt,
        status,
        errorMessage:
          status === DocumentStatus.FAILED
            ? "Couldn't read text from this file."
            : null,
        deletedAt: isDeleted
          ? (project.deletedAt ?? daysAgo(random.int(1, 25)))
          : null,
      });
      if (status === DocumentStatus.PROCESSED) {
        texts.push({
          documentId: id,
          extractedText: makeText(name, rareDocuments.has(i)),
          pageCount: mimeType === 'application/pdf' ? random.int(1, 40) : 1,
          extractedAt: new Date(
            uploadedAt.getTime() + random.int(2, 90) * 1000,
          ),
        });
      }
    }

    const BATCH = 500;
    for (let i = 0; i < documents.length; i += BATCH) {
      await prisma.document.createMany({ data: documents.slice(i, i + BATCH) });
    }
    for (let i = 0; i < texts.length; i += BATCH) {
      await prisma.documentText.createMany({ data: texts.slice(i, i + BATCH) });
    }

    // One tiny placeholder per document: nothing reads the files.
    for (const doc of documents) {
      const filePath = path.join(storageRoot, ...doc.storageKey.split('/'));
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
      fs.writeFileSync(filePath, 'placeholder');
    }

    // Facts for the benchmark: the member who sees the most documents, their
    // biggest project and a document in it.
    const counts = new Map<string, number>();
    for (const doc of documents) {
      if (!doc.deletedAt)
        counts.set(doc.projectId, (counts.get(doc.projectId) ?? 0) + 1);
    }
    const visibleCount = (userId: string) =>
      memberships
        .filter((m) => m.userId === userId)
        .reduce((sum, m) => sum + (counts.get(m.projectId) ?? 0), 0);
    const member = members.reduce((best, m) =>
      visibleCount(m.id) > visibleCount(best.id) ? m : best,
    );
    const memberProjectId = memberships
      .filter((m) => m.userId === member.id)
      .map((m) => m.projectId)
      .sort((a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0))[0];
    const document = documents.find(
      (d) =>
        d.projectId === memberProjectId &&
        !d.deletedAt &&
        d.status === DocumentStatus.PROCESSED,
    )!;
    const info: PerfInfo = {
      adminId: admins[0].id,
      memberId: member.id,
      memberProjectId,
      documentId: document.id,
      commonTerm: COMMON_TERM,
      rareTerm: RARE_TERM,
    };
    fs.writeFileSync(
      path.join(folder, 'perf-info.json'),
      JSON.stringify(info, null, 2) + '\n',
    );

    const textBytes = texts.reduce((sum, t) => sum + t.extractedText.length, 0);
    console.log(
      `Done in ${Math.round((Date.now() - started) / 1000)} s: ${projects.length} projects, ` +
        `${users.length} users, ${documents.length} documents, ` +
        `${Math.round(textBytes / 1_048_576)} MB of extracted text.`,
    );
    console.log(
      `The benchmark member can see ${visibleCount(member.id)} documents.`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
