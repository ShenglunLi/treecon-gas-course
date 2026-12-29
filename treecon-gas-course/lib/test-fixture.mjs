import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

function copyTree(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const source = path.join(from, entry.name), target = path.join(to, entry.name);
    if (entry.isDirectory()) copyTree(source, target);
    else fs.copyFileSync(source, target);
  }
}
function removeTree(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) removeTree(target);
    else fs.unlinkSync(target);
  }
  fs.rmdirSync(directory);
}

export async function withTestFixture(root, prefix, run) {
  const temporaryBase = path.resolve(os.tmpdir());
  const fixture = fs.mkdtempSync(path.join(temporaryBase, prefix));
  if (path.dirname(fixture) !== temporaryBase || !path.basename(fixture).startsWith(prefix)) throw new Error('測試目錄路徑不符');
  try {
    for (const file of ['build.mjs', 'verify.mjs']) fs.copyFileSync(path.join(root, file), path.join(fixture, file));
    for (const directory of ['content', 'lib', 'docs/assets']) copyTree(path.join(root, directory), path.join(fixture, directory));
    return await run(fixture);
  } finally {
    if (path.dirname(fixture) === temporaryBase && path.basename(fixture).startsWith(prefix)) removeTree(fixture);
  }
}
