// DRIFTBANK GP — slipstream-bank kart racing (make.fun program/v1, Node 22+).
// Hands the game in: copies game/ and screenshots/ from beside this file to
// /output (MAKEFUN_OUTPUT_DIR outside the grader) and writes dossier.json
// with buildDossier from the vendored kit library, unchanged.
//
// Mount-safe: /output may be a Docker mount point, so this program empties
// the output directory's CONTENTS only — it never removes the directory.
// Deterministic: identical repo bytes produce identical /output bytes.
// Entry: DRIFTBANK GP — 16 layouts, 12 karts, 8 items, 12-race cup, 60 medals.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { lstatSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });

// Empty the contents (stale files from a previous run) without touching `out`.
for (const name of readdirSync(out)) {
  rmSync(join(out, name), { recursive: true, force: true });
}

cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  const shots = readdirSync(join(out, 'screenshots')).filter((n) => !n.startsWith('.'));
  console.log(`driftbank-gp: dossier.json ${Buffer.byteLength(dossier)} bytes, ${shots.length} screenshots handed in`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`driftbank-gp: dossier refused: ${err.message}`);
  for (const name of readdirSync(join(out, 'screenshots'))) {
    const bytes = lstatSync(join(out, 'screenshots', name)).size;
    if (bytes > caps.screenshots!.max_bytes!) {
      console.error(`  screenshots/${name} is ${bytes} bytes (max ${caps.screenshots!.max_bytes})`);
    }
  }
  process.exitCode = 1;
}
