// TIDELINE KEEPERS — hand-in program for the make.fun turn-based tactics bounty.
// The game itself is the static site under game/ (plain files, no build step, no
// network). This program copies game/ and screenshots/ into the output directory
// and writes dossier.json there with buildDossier from the vendored kit library,
// exactly as the bounty rules require. Outside the grader, MAKEFUN_OUTPUT_DIR
// stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps mirror the sealed gate's own limits, so a local run refuses the same
// entries the scorer would refuse: too many screenshots, an oversized image, a
// game tree past its file or byte budget, or a path too long to hand in.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntryFiles(root: string, out: string): void {
  mkdirSync(out, { recursive: true });
  cpSync(join(root, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(root, 'screenshots'))) {
    cpSync(join(root, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  }
}

function writeDossier(out: string): boolean {
  try {
    writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
    return true;
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    return false;
  }
}

copyEntryFiles(repoRoot, outputDir);
if (!writeDossier(outputDir)) process.exitCode = 1;
