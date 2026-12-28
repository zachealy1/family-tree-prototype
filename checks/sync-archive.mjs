// Deliberately use only the template's original, known inputs. No scanning
// of neighbouring repositories, research directories or unreferenced files.
import { strict as assert } from 'node:assert';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { buildArchive, datasets } from '../app/archive.mjs';

const args = process.argv.slice(2);
assert.ok(!args.length || args.length === 1 && args[0] === '--write', 'Usage: node checks/sync-archive.mjs [--write]');
const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL('prototype/' + path, root));
const inputs = runInNewContext(read('family-data.js') + '\n' + read('convert.js') + '\narchiveInputs(archiveData)');
const archive = buildArchive(...inputs);
const assets = new Set([
  'assets/favicon.png', 'assets/britain-ireland-map.js', 'assets/world-map.js',
  'assets/fonts/dm-sans.woff2', 'assets/fonts/instrument-serif.woff2',
  'assets/fonts/OFL-dm-sans.txt', 'assets/fonts/OFL-instrument-serif.txt',
  ...archive.records.flatMap(record => [record.image, record.registerImage].filter(Boolean)),
  ...archive.people.map(person => person.portrait).filter(Boolean),
]);
const output = new Map([...assets].map(path => [path, read(path)]));
datasets.forEach((name, i) => output.set('data/' + name + '.json', Buffer.from(JSON.stringify(inputs[i], null, 2) + '\n')));
let changed = 0;
for (const [path, bytes] of output) {
  const target = new URL('app/' + path, root);
  if (existsSync(target) && readFileSync(target).equals(bytes)) continue;
  changed++;
  if (args.length) {
    mkdirSync(new URL('.', target), { recursive: true });
    writeFileSync(target, bytes);
  }
  console.log(args.length ? 'Updated' : 'Would update', path);
}
console.log(`${archive.people.length} profiles, ${archive.places.length} places, ${archive.records.length} artefacts. ${changed} files ${args.length ? 'written' : 'pending'}.`);
