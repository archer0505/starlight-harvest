// STARLIGHT HARVEST — the entrypoint (Node 22, standard library only).
// The game is this directory's game/ folder: plain static files a desktop browser
// loads offline (game/index.html and its ES modules, no library and no network
// request). This program hands it in: it copies game/ and screenshots/ from beside
// this file to /output and writes /output/dossier.json, the summary the judge
// reads, with the vendored make.fun library.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Caps the scorer holds the entry to: the dossier text cap, at most 4 screenshots
// of at most 256 KiB each, and the game/ tree caps (993 entries, 48 MiB).
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(from, to) {
  mkdirSync(to, { recursive: true });
  for (const entry of readdirSync(from, { withFileTypes: true })) {
    const source = join(from, entry.name);
    const target = join(to, entry.name);
    if (entry.isDirectory()) copyTree(source, target);
    else if (entry.isFile()) writeFileSync(target, readFileSync(source));
    else throw new Error(`main.ts: ${source} is not a plain file or directory`);
  }
}

function countEntries(dir) {
  let total = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    total += 1;
    if (entry.isDirectory()) total += countEntries(join(dir, entry.name));
  }
  return total;
}

mkdirSync(out, { recursive: true });
copyTree(join(here, 'game'), join(out, 'game'));
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) copyTree(join(here, 'screenshots'), join(out, 'screenshots'));

// A quick local pre-flight before the dossier library has its say: the counts
// and sizes the gate refuses outright, so a mistake is caught here, not on the
// server. buildDossier below repeats them and is the authority.
const gameEntries = countEntries(join(out, 'game'));
if (gameEntries > caps.game_max_files) {
  console.error(`main.ts: game/ holds ${gameEntries} entries (max ${caps.game_max_files})`);
  process.exitCode = 1;
}
const indexStat = lstatSync(join(out, 'game', 'index.html'));
if (indexStat.size > 1024 * 1024) {
  console.error(`main.ts: game/index.html is ${indexStat.size} bytes (max 1048576)`);
  process.exitCode = 1;
}
const shots = readdirSync(join(out, 'screenshots')).filter((name) => !name.startsWith('.'));
if (shots.length < 3 || shots.length > 4) {
  console.error(`main.ts: screenshots/ holds ${shots.length} images (need 3 or 4)`);
  process.exitCode = 1;
}
for (const name of shots) {
  const size = lstatSync(join(out, 'screenshots', name)).size;
  if (size > caps.screenshots.max_bytes) {
    console.error(`main.ts: screenshots/${name} is ${size} bytes (max ${caps.screenshots.max_bytes})`);
    process.exitCode = 1;
  }
}
if (process.exitCode === 1) process.exit(1);

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`main.ts: wrote ${join(out, 'dossier.json')} (${shots.length} screenshots, ${gameEntries} game entries)`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
