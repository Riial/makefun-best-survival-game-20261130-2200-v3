// WHITEOUT v3 hand-in entrypoint.
// Copies the static game plus its four judge screenshots into the output
// directory, runs a local pre-flight against the dossier caps, and writes the
// judge dossier with the vendored make.fun library. The output directory is
// only ever created and filled — never wiped — so a re-run is idempotent.
// Screenshot staging states live in game/src/shots.js; every HUD number in the
// shots is derived from those states, never hardcoded.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function listShots(): string[] {
  const dir = join(here, 'screenshots');
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((n) => /\.(jpe?g|png)$/i.test(n)).sort();
}

function measureGame(): { files: number; bytes: number; longestPath: number } {
  let files = 0;
  let bytes = 0;
  let longestPath = 0;
  const walk = (dir: string, rel: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      const relPath = rel ? `${rel}/${entry.name}` : entry.name;
      if (entry.isDirectory()) walk(path, relPath);
      else if (entry.isFile()) {
        files += 1;
        bytes += statSync(path).size;
        longestPath = Math.max(longestPath, relPath.length);
      }
    }
  };
  walk(join(here, 'game'), '');
  return { files, bytes, longestPath };
}

// Pre-flight: refuse locally with a readable reason instead of failing at
// the grader with an opaque cap error.
function preflight(): string[] {
  const problems: string[] = [];
  const shots = listShots();
  if (shots.length < 3 || shots.length > caps.screenshots.max) {
    problems.push(`screenshots: ${shots.length} images (need 3-${caps.screenshots.max})`);
  }
  for (const name of shots) {
    const bytes = statSync(join(here, 'screenshots', name)).size;
    if (bytes > caps.screenshots.max_bytes) {
      problems.push(`screenshots/${name}: ${bytes} bytes over ${caps.screenshots.max_bytes}`);
    }
  }
  const indexPath = join(here, 'game', 'index.html');
  const indexBytes = statSync(indexPath).size;
  if (indexBytes > 1048576) problems.push(`game/index.html: ${indexBytes} bytes over 1 MiB`);
  const indexHtml = readFileSync(indexPath, 'utf8');
  if (!indexHtml.includes('src/main.js')) problems.push('game/index.html: does not load src/main.js');
  // v3 guard: the feedback layer is a judged feature, so refuse to hand
  // in a build where it silently fell out of the module graph.
  const juicePath = join(here, 'game', 'src', 'juice.js');
  if (!existsSync(juicePath)) {
    problems.push('game/src/juice.js: missing (v3 feedback layer)');
  } else {
    const mainJs = readFileSync(join(here, 'game', 'src', 'main.js'), 'utf8');
    if (!mainJs.includes('juice.update')) problems.push('game/src/main.js: juice.update not wired into the frame loop');
    if (!mainJs.includes('timeScale')) problems.push('game/src/main.js: hit-stop time scale not applied to the simulation dt');
    const renderJs = readFileSync(join(here, 'game', 'src', 'render.js'), 'utf8');
    if (!renderJs.includes('juice.offset')) problems.push('game/src/render.js: shake offset not applied');
  }
  // The screenshot manifest and the files on disk must agree, or the
  // dossier would ship a stale frame the judge reads as current.
  const manifest = JSON.parse(readFileSync(join(here, 'shots.json'), 'utf8')) as Array<{ name: string }>;
  const manifestNames = manifest.map((s) => s.name).sort();
  if (JSON.stringify(manifestNames) !== JSON.stringify(shots)) {
    problems.push(`shots.json manifest ${manifestNames.join(',')} != screenshots on disk ${shots.join(',')}`);
  }
  const game = measureGame();
  if (game.files > caps.game_max_files) problems.push(`game/: ${game.files} files over ${caps.game_max_files}`);
  if (game.bytes > caps.game_max_bytes) problems.push(`game/: ${game.bytes} bytes over ${caps.game_max_bytes}`);
  if (game.longestPath > caps.game_path_max_bytes) {
    problems.push(`game/: longest path ${game.longestPath} chars over ${caps.game_path_max_bytes}`);
  }
  console.log(
    `WHITEOUT v3 pre-flight: ${shots.length} screenshots, game ${game.files} files / ${game.bytes} bytes, index ${indexBytes} bytes`,
  );
  return problems;
}

const problems = preflight();
if (problems.length > 0) {
  for (const problem of problems) console.error(`pre-flight: ${problem}`);
  process.exit(1);
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

const dossier = buildDossier(out, caps);
writeFileSync(join(out, 'dossier.json'), dossier);
console.log(`WHITEOUT v3 dossier written to ${join(out, 'dossier.json')} (${dossier.length} bytes)`);
