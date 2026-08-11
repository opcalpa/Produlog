// Content-addressed judgment cache. Keyed by the two image hashes + presentation
// order + rubric version, so re-running after a template tweak only pays for the
// candidates whose screenshots actually changed (new hash). Bumping rubricVersion
// invalidates the whole cache. Stored one JSON file per judgment under
// cache/<rubricVersion>/.

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

function keyFile(cacheDir, rubricVersion, hashA, hashB, order) {
  const dir = join(cacheDir, rubricVersion);
  mkdirSync(dir, { recursive: true });
  return join(dir, `${hashA.slice(0, 16)}__${hashB.slice(0, 16)}__${order}.json`);
}

export function readCache(cacheDir, rubricVersion, hashA, hashB, order) {
  const f = keyFile(cacheDir, rubricVersion, hashA, hashB, order);
  if (!existsSync(f)) return null;
  try {
    return JSON.parse(readFileSync(f, 'utf8'));
  } catch {
    return null;
  }
}

export function writeCache(cacheDir, rubricVersion, hashA, hashB, order, verdict) {
  const f = keyFile(cacheDir, rubricVersion, hashA, hashB, order);
  writeFileSync(f, JSON.stringify(verdict, null, 2));
}
