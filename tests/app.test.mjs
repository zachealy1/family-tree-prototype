import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { buildArchive, datasets } from '../app/archive.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const input = datasets.map(name => JSON.parse(read('app/data/' + name + '.json')));
const data = buildArchive(...input);
const { people, generationViews, timeline, byId, records, search } = data;
const { FamilyTree, FamilyFan, SoftFamilyFan, PlacesMap } = runInNewContext(
  ['soft-family-fan', 'family-fan', 'family-tree', 'places-map'].map(name => read('app/' + name + '.js')).join('\n') +
  '\n({FamilyTree, FamilyFan, SoftFamilyFan, PlacesMap})');

test('the served template matches the fictional source files and no other assets', async () => {
  await import('../checks/verify-transfer.mjs');
});

test('search preserves all original matches including accents, jobs, places, dates and generations', () => {
  const original = runInNewContext(read('prototype/family-data.js') + '\narchiveData');
  const normalise = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const terms = new Set(['', 'MONTREAL', 'Montréal', 'bath 2004', 'roland mercer', '1429', 'swansea 1455']);
  const entries = Array.from(original.people, person => {
    const events = person.events.map(event => event.place + ' ' + event.year);
    for (const term of [person.name, person.occupation, person.branch.name, ...events]) terms.add(term);
    return { id: person.id, text: normalise([person.name, person.occupation, person.branch.name, ...events].join(' ')) };
  });
  for (const term of terms) {
    const query = normalise(term);
    const found = new Set(search(term).map(person => person.id));
    for (const entry of entries) if (entry.text.includes(query)) assert.ok(found.has(entry.id), term + ' ' + entry.id);
  }
  for (const [index, group] of original.generations.entries()) {
    for (const prefix of ['Gen ', 'generation', 'GENERATION ']) {
      assert.deepEqual(search(prefix + (index + 1)).map(p => p.id), Array.from(group, p => p.id));
    }
  }
  assert.equal(search('montréal').length, 3);
  assert.equal(search('Gen 21').length, 0);
  assert.equal(search('   ').length, 386);
});

test('birth names, aliases and employer are searchable and exact names come first', () => {
  const args = structuredClone(input);
  const [first, second] = args[0].people;
  first.aliases = ['Orchid Hill'];
  second.birthName = 'Katherine Orchid';
  second.employer = 'Dahlia Press';
  second.aliases = ['Orchid'];
  const { search } = buildArchive(...args);
  for (const term of ['kit orchid', 'Katherine Orchid', 'dahlia', 'Orchid']) assert.equal(search(term)[0].id, second.id);
});

test('both charts fit every person and partner exactly once in every generation and household view', () => {
  assert.equal(data.fanRings.length, 20);
  assert.equal(generationViews.length, 38);
  assert.deepEqual(generationViews.slice(1, 5).flatMap(view => view.people), people);
  assert.equal(generationViews[5].people.length, 16);
  assert.equal(generationViews[0].people.length, 386);
  for (const view of generationViews) {
    const ids = new Set(view.people.map(person => person.id));
    const slots = SoftFamilyFan.makeSlots(view.fanRings, byId);
    assert.equal(slots.length, ids.size);
    assert.deepEqual(new Set(slots.map(s => s.person.id)), ids);
    assert.equal(view.branches.reduce((sum,b) => sum + b.count, 0), ids.size);
    if (view.label) assert.ok(ids.has(data.reference.id));
    const expected = data.partnerLinks.filter(pair => pair.every(id => ids.has(id)));
    assert.deepEqual(view.partnerLinks, expected);
    for (const [a,b] of expected) {
      assert.equal(Math.abs(slots.findIndex(s => s.person.id === a) - slots.findIndex(s => s.person.id === b)), 1);
    }
    for (const ring of view.fanRings) {
      for (const compact of [true, false]) {
        const row = ring.names.map(([id,column,narrow = column]) => ({ id, column, narrow, width: byId.get(id).name.length * 9 }));
        const width = row.reduce((sum, node) => sum + node.width + 8, 0);
        FamilyTree.placeRow(row, width, compact, 8);
        let edge = 0;
        for (const node of row) {
          assert.ok(node.x - node.width / 2 >= edge - .001);
          edge = node.x + node.width / 2 + 8;
        }
        assert.ok(edge - 8 <= width + .001);
      }
    }
  }
});

test('every fan sector selects its owner at the centre and near either edge after pan and zoom', () => {
  const slots = SoftFamilyFan.makeSlots(data.fanRings, byId);
  const chart = Object.assign(Object.create(FamilyFan.prototype), {
    slots, center: { x: 620, y: 530 }, scale: .92, view: { zoom: 2.7, x: 150, y: -170 },
  });
  const origin = chart.origin();
  for (const { block, person } of slots) {
    const r = (block.inner + block.outer) / 2 * chart.scale * chart.view.zoom;
    for (const fraction of [.01, .5, .99]) {
      const angle = block.start + (block.end - block.start) * fraction;
      const point = { x: origin.x + Math.cos(angle) * r, y: origin.y + Math.sin(angle) * r };
      assert.equal(chart.personAt(point)?.id, person.id);
    }
  }
  assert.equal(chart.personAt(origin), undefined);
});

test('branch highlighting preserves positions, colours and cross-branch relatives', () => {
  const person = byId.get('eliza-bennett');
  const nearby = new Set(['eliza-bennett']);
  const appearance = (selected, branch) => SoftFamilyFan.appearance({ person }, selected, nearby, branch);
  assert.equal(appearance(null, 'alder').fill, appearance(null, '').fill);
  assert.ok(appearance(null, 'alder').opacity < 1);
  assert.equal(appearance('julian-alder', 'alder').opacity, 1);
});

test('all 828 dated events and four fictional stories survive without adding undated workplaces', () => {
  const count = type => timeline.filter(event => event.type === type).length;
  assert.deepEqual(['Birth','Death','Residence','Document'].map(count), [386,378,64,4]);
  assert.equal(timeline.length, 832);
  assert.equal(data.places.flatMap(place => place.events).length, 833);
  assert.equal(new Set(data.chapters.flatMap(chapter => chapter.members)).size, 386);
  assert.ok(data.chapters.every(chapter => chapter.markers.length && chapter.story && chapter.paragraphs.length));
  assert.equal(byId.get('mary-keane').chapter.record.id, 'household');
  assert.ok(!records.some(record => record.personIds.includes('mary-keane')));
  assert.ok(timeline.every((event,i) => !i || event.year >= timeline[i-1].year));
});

test('partial dates, linked awards, multiple partners and unnamed parents work in a synthetic edit', () => {
  const args = structuredClone(input);
  const person = id => args[0].people.find(p => p.id === id);
  const subject = person('alfred-mercer');
  subject.awards = [{ title: 'Test prize', year: 1918 }, { title: 'Other prize', year: 1920 }];
  subject.story = { title: 'Test story', event: 'Award', document: 'workshop', year: 1920 };
  person('arthur-alder').birthday = 'October';
  person('beatrice-lane').birthday = '20 October';
  person('roland-mercer').unnamedParents = [{ id: 'unknown', label: 'Parent' }];
  args[0].partnerLinks.push(['simon-alder', 'robin-bennett']);
  const app = buildArchive(...args);
  const awards = app.timeline.filter(event => event.type === 'Award');
  assert.equal(awards.length, 2);
  assert.equal(awards[1].record.id, 'workshop');
  const born = app.timeline.filter(event => event.year === 1898 && event.type === 'Birth');
  assert.equal(born[0].person.id, 'beatrice-lane');
  assert.equal(born[1].person.id, 'arthur-alder');
  assert.equal(app.relativesOf(app.byId.get('simon-alder')).partners.length, 2);
  assert.equal(app.byId.get('roland-mercer').unnamedParents.length, 1);
});

test('validation catches dangling links, invalid positions, duplicate IDs and unsafe sources', () => {
  for (const [edit, pattern] of [
    [args => args[0].people.push(args[0].people[0]), /Duplicate person/],
    [args => args[2][0].personIds.push('nobody'), /Unknown person/],
    [args => args[3].fanRings[0].boundaries[0] = 105, /boundaries/],
    [args => args[3].familyGroups[0].path.push('roland-mercer'), /Disconnected/],
    [args => args[2][0].registerImage = 'assets/artefacts/page.png', /register position/],
    [args => args[2][0].image = '../outside.png', /image path/],
    [args => args[2][0].sourceUrl = 'file:///outside', /document link/],
    [args => args[0].people[0].portrait = 'https://example.org/pic.jpg', /local portrait/],
  ]) {
    const args = structuredClone(input);
    edit(args);
    assert.throws(() => buildArchive(...args), pattern);
  }
});

test('the map keeps its viewport within bounds when panned or resized with the drawer open', () => {
  const { west, east, north, south } = PlacesMap.worldBounds;
  for (const [width, height] of [[390,844],[1280,800],[844,390]]) {
    const map = Object.assign(Object.create(PlacesMap.prototype), { width, height, drawerBounds: { right: width * .7 } });
    for (const zoom of [1, 5, 24]) for (const coordinates of [[-180,85],[180,-85]]) {
      const { x, y, scale } = map.getFrame({ coordinates, zoom });
      assert.ok(x + west * scale <= .001 && x + east * scale >= width - .001);
      assert.ok(y + north * scale <= .001 && y + south * scale >= height - .001);
    }
  }
});
