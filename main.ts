// Harbor Drift entrypoint (Node 22, TypeScript run as-is).
// Copies the static game and its screenshots into out/ and writes a
// deterministic dossier.json describing the entry. No timestamps, no
// randomness: two runs produce byte-identical output.
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, relative } from 'node:path';

const root = import.meta.dirname;
const out = join(root, 'out');

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(join(root, 'game'), join(out, 'game'), { recursive: true });
cpSync(join(root, 'screenshots'), join(out, 'screenshots'), { recursive: true });

function listFiles(dir: string): string[] {
  const found: string[] = [];
  for (const name of readdirSync(dir).sort()) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) found.push(...listFiles(full));
    else found.push(relative(root, full));
  }
  return found;
}

const files = [...listFiles(join(root, 'game')), ...listFiles(join(root, 'screenshots'))]
  .sort()
  .map((path) => {
    const bytes = readFileSync(join(root, path));
    return { path, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') };
  });

const dossier = {
  title: 'Harbor Drift',
  summary:
    'Original top-down harbor kart racer: 8 karts on a container-quay circuit, ' +
    'drift-charge boosts, turbo/oil/shield pickups, a plank-bridge shortcut, ' +
    '3 laps, live standings and minimap. Static files, no network requests.',
  entry: 'game/index.html',
  controls: 'WASD/arrows drive, SPACE drift (release to boost), SHIFT or click to use item, R restart',
  screenshots: files.filter((f) => f.path.startsWith('screenshots/')).map((f) => f.path),
  files,
};

writeFileSync(join(out, 'dossier.json'), JSON.stringify(dossier, null, 2) + '\n');
console.log(`Harbor Drift: wrote out/ with ${files.length} files and dossier.json`);
