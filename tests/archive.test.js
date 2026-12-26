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
