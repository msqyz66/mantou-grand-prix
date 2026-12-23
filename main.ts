// Mantou Grand Prix hand-in program.
// Copies the playable game and its screenshots into the output
// directory, then writes the dossier the judge reads.
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const destination = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function stageFolder(name: string): void {
  const from = join(here, name);
  const into = join(destination, name);
  mkdirSync(into, { recursive: true });
  cpSync(from, into, { recursive: true });
}

stageFolder('game');
stageFolder('screenshots');

const dossier = buildDossier(destination, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});

writeFileSync(join(destination, 'dossier.json'), dossier);
console.log('Mantou Grand Prix handed in to ' + destination);
