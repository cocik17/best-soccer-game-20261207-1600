// main.ts — the entrypoint for the Golden Boot Cup entry (Node 22,
// standard library only). It hands the game in: it copies game/ and
// screenshots/ from this repository into the output directory and writes
// dossier.json there with the vendored make.fun library, so the judge can
// read the entry. Outside the grader, MAKEFUN_OUTPUT_DIR stands in for
// /output:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The run is staged: first the source tree is checked, then the output
// directory is cleared and filled, then the dossier is built. Nothing
// about the run depends on the clock, on randomness, or on the order the
// filesystem happens to list files: the output directory is cleared
// first, the same files are copied in the same order, and buildDossier
// sorts what it reads and writes the same canonical bytes for the same
// input, so two runs write identical bytes. A run that cannot produce a
// valid dossier — an empty screenshots/ has no cover, so no dossier can
// exist — fails loudly instead: a clear message on stderr and exit
// code 1, with no dossier.json left behind.

import { closeSync, cpSync, existsSync, lstatSync, mkdirSync, openSync, readSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** A clean failure: one line on stderr, exit code 1, no partial output. */
function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

// ---- stage 0: never let a bad output directory eat the repository ----
// Clearing the output directory deletes everything under it, so refuse
// outright when it is the repository itself or one of its ancestors
// (a stray MAKEFUN_OUTPUT_DIR=/ or the repo root would wipe the entry).
// An output directory inside the repository, such as ./out, is fine.
const resolvedOut = resolve(outDir);
const resolvedRepo = resolve(repoRoot);
const repoFromOut = relative(resolvedOut, resolvedRepo);
const outSwallowsRepo = repoFromOut === '' || (repoFromOut !== '..' && !repoFromOut.startsWith(`..${sep}`));
if (outSwallowsRepo) {
  fail(`refusing to clear ${outDir}: it is the repository or one of its parents`);
}

// ---- stage 1: check the source tree before anything is wiped ----
// Catching a broken source here, rather than after the copy, means the
// failure names the repository file at fault instead of a copy of it,
// and a run that fails here leaves the previous output untouched.

/** Plain files and directories only, in code-unit order: a symlink or a
 *  special file under game/ would be copied as one and refused by the
 *  gate, so it is a source problem, not an output problem. */
function checkSourceTree(): void {
  const problems: string[] = [];
  const gameDir = join(repoRoot, 'game');
  let gameStat;
  try {
    gameStat = lstatSync(gameDir);
  } catch {
    fail('game/ is missing from the repository');
  }
  if (!gameStat.isDirectory()) fail('game/ is not a directory');
  const indexStat = (() => {
    try {
      return lstatSync(join(gameDir, 'index.html'));
    } catch {
      return null;
    }
  })();
  if (indexStat === null) problems.push('game/index.html is missing');
  else if (!indexStat.isFile()) problems.push('game/index.html is not a plain file');

  const stack: string[] = [''];
  while (stack.length > 0) {
    const rel = stack.pop()!;
    let listing;
    try {
      listing = readdirSync(rel === '' ? gameDir : join(gameDir, rel), { withFileTypes: true });
    } catch {
      problems.push(`game/${rel === '' ? '' : `${rel}/`} cannot be read`);
      continue;
    }
    listing.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    for (const entry of listing) {
      const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
      const st = lstatSync(join(gameDir, path));
      if (st.isDirectory()) stack.push(path);
      else if (!st.isFile()) problems.push(`game/${path} is a link or special file, not a plain file`);
    }
  }

  const shotsDir = join(repoRoot, 'screenshots');
  if (existsSync(shotsDir) && !lstatSync(shotsDir).isDirectory()) {
    problems.push('screenshots/ is not a directory');
  }

  if (problems.length > 0) {
    fail(`source tree is not shippable:\n${problems.map((p) => `  - ${p}`).join('\n')}`);
  }
}

checkSourceTree();

// ---- stage 2: a clean output directory, then the copy ----
// Nothing stale can leak into the second run and break the byte-for-byte
// match the grader requires. The output directory itself is a mount the
// grader owns, so it must never be removed — only what sits inside it.
// Each entry goes one by one; the directory stays put.
mkdirSync(outDir, { recursive: true });
for (const entry of readdirSync(outDir)) {
  rmSync(join(outDir, entry), { recursive: true, force: true });
}
cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

// ---- stage 3: the dossier ----
// The scorer's caps: only text_max_bytes shapes the dossier's bytes; the
// rest refuse an entry the gate would refuse, so this program fails
// locally where the scorer would.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
  console.log(`dossier.json written to ${outDir}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${explainRefusal(outDir, caps, err)}`);
  process.exitCode = 1;
}

// ---- refusal report: every problem buildDossier could be refusing on ----

/** Walk a directory tree and count entries, bytes and over-long paths.
 *  Entries are visited in sorted order, so the report reads the same
 *  every run instead of following the filesystem's listing order. */
function walkTree(root: string, rel: string, seen: { entries: number; bytes: number; longPaths: string[]; badLinks: string[] }): void {
  let listing;
  try {
    listing = readdirSync(rel === '' ? root : join(root, rel), { withFileTypes: true });
  } catch {
    return;
  }
  listing.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  for (const entry of listing) {
    const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
    seen.entries++;
    if (Buffer.byteLength(path) > GAME_PATH_MAX_BYTES) seen.longPaths.push(path);
    const st = lstatSync(join(root, path));
    if (st.isDirectory()) walkTree(root, path, seen);
    else if (st.isFile()) seen.bytes += st.size;
    else seen.badLinks.push(path);
  }
}

/** A short, human-readable list of what is wrong with the output dir. */
function explainRefusal(dir: string, caps: DossierCaps, err: Error): string {
  const problems: string[] = [];
  const fmt = (n: number): string => n.toLocaleString('en-US');

  const gameDir = join(dir, 'game');
  if (!existsSync(gameDir)) {
    problems.push('game/ is missing');
  } else {
    const seen = { entries: 0, bytes: 0, longPaths: [] as string[], badLinks: [] as string[] };
    walkTree(gameDir, '', seen);
    if (seen.entries > (caps.game_max_files ?? 993)) problems.push(`game/ holds ${fmt(seen.entries)} entries (max ${fmt(caps.game_max_files ?? 993)})`);
    if (seen.bytes > (caps.game_max_bytes ?? 50331648)) problems.push(`game/ totals ${fmt(seen.bytes)} bytes (max ${fmt(caps.game_max_bytes ?? 50331648)})`);
    for (const p of seen.longPaths.slice(0, 3)) problems.push(`game/${p} is over ${fmt(GAME_PATH_MAX_BYTES)} bytes long`);
    for (const p of seen.badLinks.slice(0, 3)) problems.push(`game/${p} is a link or special file, not a plain file`);
    const index = join(gameDir, 'index.html');
    if (!existsSync(index)) problems.push('game/index.html is missing');
    else if (lstatSync(index).size > INDEX_HTML_MAX_BYTES) problems.push(`game/index.html is over ${fmt(INDEX_HTML_MAX_BYTES)} bytes`);
  }

  const shotsDir = join(dir, 'screenshots');
  if (!existsSync(shotsDir)) {
    problems.push('screenshots/ is missing');
  } else {
    const names = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
    const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
    if (names.length === 0) problems.push('screenshots/ holds no image');
    if (names.length > maxShots) problems.push(`screenshots/ holds ${names.length} files (max ${maxShots})`);
    for (const name of names) {
      const path = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) problems.push(`screenshots/${name}: bad name`);
      let size: number | null = null;
      let head: Buffer | null = null;
      try {
        size = lstatSync(path).size;
        const buf = Buffer.alloc(8);
        const fd = openSync(path, 'r');
        try {
          readSync(fd, buf, 0, 8, 0);
        } finally {
          closeSync(fd);
        }
        head = buf;
      } catch {
        problems.push(`screenshots/${name}: cannot be read`);
        continue;
      }
      if (size > maxShotBytes) problems.push(`screenshots/${name} is over ${fmt(maxShotBytes)} bytes`);
      const png = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
      const jpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!png && !jpeg) problems.push(`screenshots/${name} is neither a PNG nor a JPEG`);
    }
  }

  const detail = problems.length === 0 ? err.message : `${problems.map((p) => `  - ${p}`).join('\n')}\n(buildDossier stopped at: ${err.message})`;
  return `buildDossier refuses this entry:\n${detail}`;
}
