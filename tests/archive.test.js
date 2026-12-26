const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync, existsSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

const source = ['family-data', 'family-tree']
  .map(file => readFileSync(require.resolve(`../prototype/${file}.js`), 'utf8')).join('\n');
const { archiveData, FamilyChart } = vm.runInNewContext(source + '\n({ archiveData, FamilyChart })');
const { byId, people, generations, branches, records, places, regions, chapters } = archiveData;

test('all 20 generations belong to one connected family', () => {
  assert.equal(generations.length, 20);
  assert.equal(people.length, 386);
  assert.equal(byId.size, people.length);
  const visited = new Set();
  function visit(person) {
    if (visited.has(person)) return;
    visited.add(person);
    for (const parent of person.parents) visit(parent);
  }
  for (const person of generations[0]) visit(person);
  assert.equal(visited.size, people.length);
  for (const branch of branches) {
    assert.ok(generations.at(-1).some(person => person.branch === branch));
  }
});

test('partners, parents and children agree on relationships and dates', () => {
  for (const person of people) {
    assert.equal(byId.get(person.id), person);
    assert.ok(branches.includes(person.branch));
    assert.ok(!person.died || person.died > person.born);
    if (person.partner) {
      assert.equal(person.partner.partner, person);
      assert.equal(person.partner.generation, person.generation);
    }
    for (const child of person.children) assert.ok(child.parents.includes(person));
    for (const parent of person.parents) {
      assert.ok(parent.children.includes(person));
      assert.equal(parent.generation, person.generation + 1);
      assert.ok(parent.born + 18 <= person.born);
      assert.ok(!parent.died || parent.died >= person.born);
    }
  }
});

test('both charts place each visible person once, including filtered ranges', () => {
  for (const branch of [null, ...branches]) {
    for (const start of [null, 0, 5, 10, 15]) {
      const range = start === null ? generations : generations.slice(start, start + 5);
      const rows = range.map(row => row.filter(p => !branch || p.branch === branch)).filter(row => row.length);
      const shown = rows.flat();
      const visible = new Set(shown);
      for (const diagram of [FamilyChart.tree(rows), FamilyChart.fan(rows)]) {
        assert.equal(diagram.nodes.length, shown.length);
        const centres = new Set();
        for (const { person, x, y, shape } of diagram.nodes) {
          assert.ok(visible.has(person));
          assert.ok(Math.abs(x) <= diagram.width / 2);
          assert.ok(y >= diagram.top && y <= diagram.top + diagram.height);
          assert.doesNotMatch(shape, /NaN|Infinity/);
          centres.add(`${x},${y}`);
        }
        assert.equal(centres.size, shown.length);
        assert.deepEqual(new Set(diagram.nodes.map(node => node.person)), visible);
      }
      const { links } = FamilyChart.tree(rows);
      for (const child of shown) {
        for (const parent of child.parents.filter(person => visible.has(person))) {
          assert.ok(links.some(({ members }) => members.includes(parent) && members.includes(child)));
        }
      }
    }
  }
});

test('each life event belongs to a named place and falls within the person’s lifetime', () => {
  const events = people.flatMap(person => person.events);
  assert.equal(places.length, 22);
  assert.equal(regions.length, 6);
  assert.equal(events.length, 828);
  const mapped = places.flatMap(place => place.links.flatMap(link => link.events));
  assert.equal(mapped.length, events.length);
  assert.deepEqual(new Set(mapped), new Set(events));
  for (const person of people) {
    assert.equal(person.events[0].year, person.born);
    assert.equal(person.events[0].place, person.place);
    if (person.died) assert.equal(person.events.at(-1).year, person.died);
    for (let i = 1; i < person.events.length; i++) {
      assert.ok(person.events[i - 1].year < person.events[i].year, person.name);
    }
  }
  for (const region of regions) {
    const residents = new Set();
    for (const place of region.towns) {
      assert.ok(place.links.length);
      assert.ok(place.coordinates.every(Number.isFinite));
      for (const { person, events } of place.links) {
        residents.add(person);
        assert.ok(events.every(event => event.place === place.name && person.events.includes(event)));
      }
    }
    assert.equal(region.count, residents.size);
  }
});

test('every story and image links to a profile in the same archive', () => {
  assert.deepEqual(new Set(chapters.map(chapter => chapter.record)), new Set(records.map(record => record.id)));
  for (const record of records) {
    const person = byId.get(record.person);
    assert.equal(record.branch, person.branch.id);
    assert.equal(record.place, person.place);
    const year = Number(record.date.match(/\d{4}/)[0]);
    assert.ok(year >= person.born && year <= person.died);
    assert.ok(existsSync(join(__dirname, '..', 'prototype', record.image)));
  }
});

test('every profile describes a life and its relationship to Mira Alder', () => {
  assert.equal(archiveData.reference.name, 'Mira Alder');
  assert.equal(archiveData.reference.relationship, '');
  assert.equal(byId.get('kit-alder').relationship, 'Sibling');
  assert.equal(byId.get('eliza-bennett').relationship, 'Parent');
  assert.equal(byId.get('simon-alder').relationship, 'Grandparent');
  assert.equal(byId.get('ruth-linden').relationship, 'Great-grandparent');
  assert.equal(generations.at(-1)[0].relationship, '17× great-grandparent');
  for (const person of people) {
    assert.ok(person.biography, person.name);
    assert.doesNotMatch(person.biography, /undefined|null|NaN/);
    if (person !== archiveData.reference) assert.ok(person.relationship, person.name);
    if (person.chapter) assert.ok(chapters.includes(person.chapter));
  }
});

test('artefact links are reciprocal and distinguish story mentions from direct links', () => {
  for (const record of records) {
    assert.ok(record.personIds.includes(record.person));
    for (const id of record.personIds) assert.ok(byId.get(id).records.includes(record));
  }
  for (const person of people) {
    for (const record of person.records) assert.ok(record.personIds.includes(person.id));
  }
  const household = records.find(record => record.id === 'household');
  for (const id of ['patrick-keane', 'alice-byrne']) assert.ok(byId.get(id).records.includes(household));
  const mary = byId.get('mary-keane');
  assert.equal(mary.chapter.record, 'household');
  assert.equal(mary.records.length, 0);
});

test('workplace links open the correct person at a mapped town without inventing dated events', () => {
  const locations = people.filter(person => person.workplace);
  assert.equal(locations.length, 5);
  assert.equal(byId.get('alfred-mercer').workplace.place, 'Swansea');
  assert.equal(byId.get('sidney-rowe').workplace.place, 'Bath');
  assert.equal(byId.get('mira-alder').workplace, undefined);
  for (const person of locations) {
    const place = places.find(place => place.id === person.workplace.place);
    const link = place.links.find(item => item.person === person);
    assert.equal(link.workplace, person.workplace);
    assert.ok(link.events.every(event => person.events.includes(event)));
  }
});
