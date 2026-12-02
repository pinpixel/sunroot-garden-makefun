// Sunroot Garden's hand-in program (Node 22, standard library only).
//
// The game itself is the static site in game/ — plain files a desktop browser opens
// offline. This program hands it in: it copies game/ and screenshots/ from beside this
// file into the output directory and writes dossier.json there with buildDossier from
// the vendored make.fun library, under the scorer's own caps, so what the grader reads
// is byte for byte what a local run writes. Outside the grader, MAKEFUN_OUTPUT_DIR
// stands in for /output:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this bounty, as the kit's gate states them: the dossier's text
// is cut at 160 KiB, screenshots are at most 4 files of 256 KiB, and game/ holds at most
// 993 entries and 48 MiB with no path over 1,000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  const gameFiles = readdirSync(join(out, 'game'), { recursive: true }).length;
  const shotBytes = readdirSync(join(out, 'screenshots'))
    .reduce((sum, name) => sum + statSync(join(out, 'screenshots', name)).size, 0);
  console.log(`sunroot-garden: handed in game/ (${gameFiles} entries), screenshots/ (${shotBytes} bytes), dossier.json (${dossier.length} bytes)`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`sunroot-garden: the dossier was refused: ${err.message}`);
  process.exitCode = 1;
}
