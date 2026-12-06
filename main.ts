// main.ts — hand-in program for "The Lighthouse Keeper's Last Light".
//
// Stages the entry into the grader's output directory and writes the dossier
// the scorer compares against what buildDossier derives from the staged files:
//   1. copy game/ and screenshots/ from this repository into the output dir
//   2. run buildDossier over the staged copy
//   3. write the dossier out as dossier.json, readable by the grader
//
// The output directory is $MAKEFUN_OUTPUT_DIR when set (local runs), and
// /output in the grader. Nothing here deletes or clears that directory, and
// nothing depends on the clock, so two runs stage byte-identical trees.
//
// Node 22, standard library only; run as `node main.ts` from the repo root.

import { chmodSync, copyFileSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

/** Caps the competition's gate hands buildDossier (see competition.yaml). */
const DOSSIER_LIMITS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

/** The directory this file lives in — the repository root. */
function repoRoot() {
  return dirname(fileURLToPath(import.meta.url));
}

/** Where the entry goes: the env override for local runs, /output in the grader. */
function outputDir() {
  const override = (process.env.MAKEFUN_OUTPUT_DIR ?? '').trim();
  return resolve(override === '' ? '/output' : override);
}

/**
 * Copy a directory tree, files and subdirectories, in name order. The order
 * only keeps the staging deterministic; buildDossier sorts what it reads.
 */
function stageTree(from, to) {
  mkdirSync(to, { recursive: true });
  const entries = readdirSync(from, { withFileTypes: true }).sort((a, b) =>
    (a.name < b.name ? -1 : a.name > b.name ? 1 : 0),
  );
  for (const entry of entries) {
    const src = join(from, entry.name);
    const dst = join(to, entry.name);
    if (entry.isDirectory()) {
      stageTree(src, dst);
    } else if (entry.isFile()) {
      copyFileSync(src, dst);
    }
    // Anything else (a link, a device) is not part of an entry and is skipped.
  }
}

/** Stage the game, build its dossier, and write dossier.json next to it. */
function handIn() {
  const root = repoRoot();
  const out = outputDir();
  mkdirSync(out, { recursive: true });
  stageTree(join(root, 'game'), join(out, 'game'));
  stageTree(join(root, 'screenshots'), join(out, 'screenshots'));
  const dossier = buildDossier(out, DOSSIER_LIMITS);
  const dossierPath = join(out, 'dossier.json');
  writeFileSync(dossierPath, dossier);
  chmodSync(dossierPath, 0o644);
}

try {
  handIn();
} catch (err) {
  console.error(`main.ts: ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
}
