// Compare the served app with the fictional source, including its images.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { buildArchive, datasets } from '../app/archive.mjs';

const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, root));
const source = runInNewContext(read('prototype/family-data.js') + '\narchiveData');
const inputs = datasets.map(name => JSON.parse(read('app/data/' + name + '.json')));
const app = buildArchive(...inputs);
const expected = runInNewContext(read('prototype/convert.js') + '\narchiveInputs(source)', { source });
assert.deepEqual(inputs, JSON.parse(JSON.stringify(expected)), 'Preview and served data differ');
assert.equal(app.reference.name, source.reference.name);
assert.equal(app.people.length, source.people.length);
assert.equal(app.records.length, source.records.length);
assert.equal(app.places.length, source.places.length);
assert.equal(app.fanRings.length, source.generations.length);
const places = new Map(app.places.map(place => [place.id, place.name]));
for (const original of source.people) {
  const person = app.byId.get(original.id);
  for (const key of ['name','born','died','biography','relationship','occupation','generation','portrait']) {
    assert.equal(person[key], original[key], original.id + '.' + key);
  }
  assert.equal(person.branchId, original.branch.id);
  assert.deepEqual(person.parents, Array.from(original.parents, p => p.id));
  assert.deepEqual(person.partners, original.partner ? [original.partner.id] : []);
  assert.equal(person.chapter?.record.id, original.chapter?.record);
  const events = person.locations.filter(item => item.type !== 'Work');
  assert.equal(events.length, original.events.length);
  for (const [index, { type, place, year }] of original.events.entries()) {
    assert.equal(events[index].type, { Born: 'Birth', Died: 'Death', Moved: 'Residence' }[type]);
    assert.equal(places.get(events[index].place), place);
    assert.equal({ Born: person.born, Died: person.died }[type] ?? events[index].year, year);
  }
  const work = person.locations.find(item => item.type === 'Work');
  assert.equal(places.get(work?.place), original.workplace?.place);
  assert.equal(work?.label, original.workplace?.label);
}
for (const original of source.records) {
  const record = app.recordById.get(original.id);
  for (const key of ['title','date','image','description','place','imageAlt']) assert.equal(record[key], original[key]);
  assert.deepEqual(record.personIds, Array.from(original.personIds));
}
for (const [i, original] of source.chapters.entries()) {
  const chapter = app.chapters[i];
  assert.equal(chapter.title, original.title);
  assert.equal(chapter.story, original.story);
  assert.deepEqual(chapter.paragraphs, Array.from(original.paragraphs));
}
function files(folder) {
  const dir = fileURLToPath(new URL(folder, root));
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter(entry => !entry.isDirectory() && entry.name !== '.DS_Store')
    .map(entry => [...relative(dir, entry.parentPath).split(sep), entry.name].filter(Boolean).join('/')).sort();
}
assert.deepEqual(files('app/data'), datasets.map(name => name + '.json').sort());
const assets = files('app/assets');
assert.deepEqual(assets, files('prototype/assets'));
for (const path of assets) {
  assert.ok(read('app/assets/' + path).equals(read('prototype/assets/' + path)), 'Image or asset differs: ' + path);
}
console.log(`Verified ${app.people.length} people, ${app.places.length} places, ${app.records.length} artefacts, ${app.chapters.length} chapters and ${assets.length} matching assets.`);
