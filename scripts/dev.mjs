/*
Runs the API and the client together for local development: `npm run dev` in
the project root. Each output line is prefixed with [server] or [client].
Ctrl+C stops both, and if one of them stops, the other is stopped too.
*/

import { spawn, spawnSync } from 'node:child_process';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const isWindows = process.platform === 'win32';
const CLEAR_SCREEN = /\x1b\[[0-3]?J|\x1b\[H/g;

const apps = [
  { name: 'server', script: 'start:dev', color: 36 }, // cyan
  { name: 'client', script: 'dev', color: 35 }, // magenta
];

let stopping = false;
const children = apps.map(start);

function start({ name, script, color }) {
  const child = spawn(`npm run ${script}`, {
    cwd: fileURLToPath(new URL(`../${name}/`, import.meta.url)),
    // npm is a .cmd file on Windows, which only runs through a shell.
    shell: true,
    // On other systems the child gets its own process group, so stopping it
    // also stops the processes npm starts (see stop below).
    detached: !isWindows,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, FORCE_COLOR: '1' },
  });
  const prefix = `\x1b[${color}m[${name}]\x1b[0m `;
  for (const stream of [child.stdout, child.stderr]) {
    createInterface({ input: stream }).on('line', (line) =>
      // Drops "clear screen" codes: Nest clears the terminal on every
      // recompile, which would wipe the client's output too.
      process.stdout.write(prefix + line.replace(CLEAR_SCREEN, '') + '\n'),
    );
  }
  child.on('exit', (code, signal) => {
    if (!stopping) {
      console.log(`${prefix}stopped (${signal ?? `exit code ${code}`}), stopping the other one.`);
      stopAll(code ?? 1);
    }
  });
  return child;
}

/** Stops a child and everything it started. */
function stop(child) {
  if (child.exitCode !== null || child.signalCode !== null) return;
  if (isWindows) {
    spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], {
      stdio: 'ignore',
    });
  } else {
    try {
      process.kill(-child.pid, 'SIGTERM');
    } catch {
      // Already stopped.
    }
  }
}

function stopAll(exitCode) {
  stopping = true;
  children.forEach(stop);
  process.exit(exitCode);
}

process.on('SIGINT', () => stopAll(0));
process.on('SIGTERM', () => stopAll(0));

console.log('Starting the API and the client. Press Ctrl+C to stop both.');
