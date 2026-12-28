// Shared by the JSON app, the direct-open preview and the verification tools.
function check(condition, message) {
  if (!condition) throw new Error(message);
}

function indexById(items, kind) {
  const index = new Map();
  for (const item of items) {
    check(typeof item.id === 'string' && /^[a-z0-9-]+$/.test(item.id), `Invalid ${kind} ID: ${item.id}`);
    check(!index.has(item.id), `Duplicate ${kind} ID: ${item.id}`);
    index.set(item.id, item);
  }
  return index;
}

function lookup(index, id, kind) {
  check(index.has(id), `Unknown ${kind}: ${id}`);
  return index.get(id);
}

function chartPositions(fanRings) {
  const generation = new Map();
  const validCuts = (cuts, size) => cuts.length === size + 1 &&
    cuts.every((angle, i) => Number.isFinite(angle) && Math.abs(angle) <= 104 && (!i || angle > cuts[i - 1]));
  check(fanRings.length, 'At least one generation is required');
  fanRings.forEach(({ boundaries, names }, row) => {
    check(names.length, `Empty generation ${row + 1}`);
    check(validCuts(boundaries, names.length),
      `Invalid semicircle boundaries in generation ${row + 1}`);
    for (const [id, wide, narrow = wide] of names) {
      check(!generation.has(id), `Duplicate chart position: ${id}`);
      check([wide, narrow].every(x => Number.isFinite(x) && x >= 0 && x <= 1000), `Invalid column: ${id}`);
      generation.set(id, row);
    }
  });
  return generation;
}

// Same-year entries use the recorded month and day, when known. Partial
// dates are sorted after more precise entries within the same period.
function withinYear(event) {
  const date = event.type === 'Birth' ? event.person.birthday : event.type === 'Death' ? event.person.deathDay : null;
  if (!date) return Infinity;
  const [month, day] = date.split(' ').reverse();
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  return months.indexOf(month) * 32 + Number(day || 32);
}

function chronological(a, b) {
  return (a.year ?? Infinity) - (b.year ?? Infinity) || withinYear(a) - withinYear(b);
}

function validLink(value) {
  return /^https?:\/\/[^\s"<>]+$/i.test(value);
}

// Preserve the original searchable text, including place + year combinations.
// Index it only once so typing needn't scan every location on every keystroke.
function peopleSearch(people, placeFor) {
  const normalise = value => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
  const entries = people.map(person => {
    const names = [person.name, person.chartName, ...(person.aliases || [])];
    if (person.birthName) names.push(person.birthName, person.name.split(' ')[0] + ' ' + person.birthName.split(' ').at(-1));
    const events = person.locations.map(({ type, place, year }) => {
      const date = type === 'Birth' ? person.born : type === 'Death' ? person.died : year;
      return [placeFor(place).name, date].filter(Boolean).join(' ');
    });
    const terms = [person.name, person.occupation, person.branch.name, ...events, ...names, person.born,
      person.died, person.employer, ...person.locations.map(item => item.label)];
    return { person, names: names.map(normalise), text: normalise(terms.filter(Boolean).join(' ')) };
  });
  return input => {
    const query = normalise(input.trim());
    const generation = query.match(/^(?:gen|generation) *(\d+)$/);
    if (generation) return people.filter(person => person.generation === Number(generation[1]));
    const exact = [], partial = [];
    for (const { person, names, text } of entries) {
      if (names.includes(query)) exact.push(person);
      else if (text.includes(query)) partial.push(person);
    }
    return exact.concat(partial);
  };
}

function buildArchive({ branches, people: profiles, partnerLinks }, geography, records, layout) {
  const branchById = indexById(branches, 'branch');
  const recordById = indexById(records, 'document');
  const { fanRings, familyGroups = [] } = layout;
  for (const branch of branches) {
    check([branch.accent, branch.deep, branch.colour].every(colour => /^#[0-9a-f]{6}$/i.test(colour)),
      `Invalid colour for ${branch.id}`);
  }
  const generation = chartPositions(fanRings);
  const people = profiles.map(profile => ({
    parents: [], locations: [], chartName: profile.name, ...profile, partners: [],
    generation: generation.get(profile.id) + 1,
    branch: lookup(branchById, profile.branchId, 'branch'),
  }));
  const byId = indexById(people, 'person');
  const personFor = id => lookup(byId, id, 'person');
  const allIds = new Set(byId.keys());
  for (const id of generation.keys()) personFor(id);
  for (const person of people) {
    const { id, parents, unnamedParents = [] } = person;
    check(generation.has(id), `Missing chart position: ${id}`);
    check(person.name && person.chartName && person.biography, `Missing profile information: ${id}`);
    if (person.portrait != null) {
      check(/^assets\/portraits\/[a-zA-Z0-9_-]+\.(jpe?g|png|webp|avif)$/i.test(person.portrait),
        `Use a local portrait in assets/portraits/ for ${id}`);
    }
    for (const url of [person.birthIndexUrl, ...(person.citations || []).map(entry => entry.url),
        ...(person.awards || []).map(award => award.url), person.award?.url]) {
      if (url) check(validLink(url), `Invalid source link for ${id}`);
    }
    check(new Set(parents).size === parents.length, `Duplicate parent for ${id}`);
    for (const parent of parents) {
      personFor(parent);
      check(generation.get(parent) > generation.get(id), `Check parent generations for ${id}`);
    }
    for (const parent of unnamedParents) {
      check(parent.id && !allIds.has(parent.id), `Invalid or duplicate unnamed parent: ${parent.id}`);
      allIds.add(parent.id);
    }
    for (const year of [person.born, person.died, person.award?.year, ...(person.awards || []).map(award => award.year)]) {
      check(year == null || Number.isInteger(year), `Invalid year for ${id}`);
    }
    check(!person.died || !person.born || person.died >= person.born, `Check life dates for ${id}`);
  }

  // Descendants younger than the original starting row share its colour.
  // This keeps the colour of every existing relative stable.
  for (const branch of branches) {
    const members = people.filter(p => p.branch === branch);
    const younger = branch.youngerGenerations ?? 0;
    check(Number.isInteger(younger) && younger >= 0, `Invalid younger generation count for ${branch.id}`);
    const first = Math.min(...members.map(p => generation.get(p.id))) + younger;
    for (const person of members) person.row = Math.max(0, generation.get(person.id) - first);
  }
  for (const [a, b] of partnerLinks) {
    const left = personFor(a);
    const right = personFor(b);
    check(a !== b && !left.partners.includes(b) && generation.get(a) === generation.get(b),
      `Invalid partner pair: ${a}, ${b}`);
    left.partners.push(b);
    right.partners.push(a);
  }
  for (const record of records) {
    if (record.crop) check(/^\d+% \d+%$/.test(record.crop), `Invalid crop for ${record.id}`);
    if (record.sourceUrl) check(validLink(record.sourceUrl), `Invalid document link: ${record.id}`);
    if (record.person) check(record.personIds.includes(record.person), `Missing document subject: ${record.id}`);
    check(record.personIds.length === new Set(record.personIds).size, `Duplicate subject: ${record.id}`);
    record.personIds.forEach(personFor);
    check(/^assets\/(?:(?:artefacts|portraits)\/)?[a-zA-Z0-9_-][a-zA-Z0-9_.-]*\.(?:jpe?g|png|webp|avif)$/i.test(record.image),
      `Invalid image path: ${record.id}`);
    if (record.registerImage !== undefined) {
      check(/^assets\/artefacts\/[\w-]+\.(?:jpe?g|png|webp|avif)$/i.test(record.registerImage)
        && record.registerImage !== record.image, `Invalid register image: ${record.id}`);
      check(typeof record.registerPosition === 'string' && record.registerPosition.trim(),
        `Missing register position: ${record.id}`);
    }
  }

  function relativesOf(person) {
    return {
      parents: person.parents.map(personFor),
      siblings: people.filter(other => other !== person && other.parents.some(id => person.parents.includes(id))),
      partners: person.partners.map(personFor),
      children: people.filter(other => other.parents.includes(person.id)),
    };
  }

  function generationView(start, end, label, rows = fanRings.slice(start - 1, end)) {
    const ids = new Set(rows.flatMap(ring => ring.names.map(([id]) => id)));
    const members = people.filter(person => ids.has(person.id));
    return {
      start, end, label, fanRings: rows, people: members, relativesOf,
      branches: branches.map(branch => ({
        ...branch, count: members.filter(person => person.branch === branch).length,
      })).filter(branch => branch.count),
      partnerLinks: partnerLinks.filter(pair => pair.every(id => ids.has(id))),
    };
  }
  const generationViews = [generationView(1, fanRings.length)];
  if (fanRings.length > 5) {
    for (let start = 1; start <= fanRings.length; start += 5) {
      generationViews.push(generationView(start, Math.min(start + 4, fanRings.length)));
    }
  }
  if (layout.overviewEnd) {
    check(Number.isInteger(layout.overviewEnd) && layout.overviewEnd > 0 &&
      layout.overviewEnd <= fanRings.length, 'Invalid family overview');
    generationViews.push(generationView(1, layout.overviewEnd, 'Family overview'));
  }

  // Keep the youngest generations and the path to a selected household together.
  for (const { label, path } of familyGroups) {
    check(label && Array.isArray(path) && path.length, 'A family view needs a label and path');
    const line = path.map(personFor);
    check(line.every((person, index) => {
      if (!index) return true;
      const previous = line[index - 1];
      return previous.parents.includes(person.id) || person.parents.includes(previous.id);
    }), `Disconnected family path for ${label}`);
    const keep = new Set([...path, ...relativesOf(line.at(-1)).children.map(child => child.id)]);
    for (const id of [...keep]) {
      for (const partner of byId.get(id).partners) keep.add(partner);
    }
    const rings = fanRings.slice(0, generation.get(path[0]));
    for (const ring of fanRings.slice(rings.length)) {
      const members = ring.names.filter(([id]) => keep.has(id));
      if (!members.length) break;
      const names = members.map(([id], i) => [id, 1000 * (i + .5) / members.length]);
      const boundaries = Array.from({ length: names.length + 1 }, (_, i) => -104 + 208 * i / names.length);
      rings.push({ names, boundaries });
    }
    check([...keep].every(id => generation.get(id) < rings.length), `Incomplete family view: ${label}`);
    generationViews.push(generationView(1, rings.length, label, rings));
  }

  const places = geography.places.map(place => ({ offset: [0, 0], ...place, events: [], records: [] }));
  for (const item of [...places, ...geography.regions]) {
    const [x, y] = item.coordinates;
    check(Number.isFinite(x) && Math.abs(x) <= 180 && Number.isFinite(y) && Math.abs(y) <= 90,
      `Invalid coordinates for ${item.id}`);
  }
  const placeById = indexById(places, 'place');
  const placeFor = id => lookup(placeById, id, 'place');
  for (const record of records) {
    if (record.placeId) placeFor(record.placeId).records.push(record);
  }
  const regionsById = indexById(geography.regions, 'region');
  const timeline = [];
  const documentFor = (id, subject) => {
    const document = lookup(recordById, id, 'document');
    check(document.personIds.includes(subject), `Document does not mention ${subject}`);
    return document;
  };
  for (const person of people) {
    const { id, locations = [], story } = person;
    const years = { Birth: person.born, Death: person.died, Award: person.award?.year };
    const seen = new Set();
    for (const location of locations) {
      const { type, place, year, label, note } = location;
      const lifeEvent = type === 'Birth' || type === 'Death';
      check(lifeEvent || type === 'Work' || type === 'Residence', `Unknown event type for ${id}`);
      check(lifeEvent ? year == null : year == null || Number.isInteger(year), `Check location year for ${id}`);
      const key = lifeEvent ? type : `${type}:${place}:${year}`;
      check(!seen.has(key), `Duplicate ${type} for ${id}`);
      seen.add(key);
      const event = { person, type, year: lifeEvent ? years[type] : year, label, note };
      placeFor(place).events.push(event);
      if (type === 'Birth') person.birthplace = placeFor(place).name;
      if (type === 'Residence' && year) {
        const town = placeFor(place).name;
        timeline.push({ ...event, title: `${person.name} moved to ${town}`, text: `Generation ${person.generation}` });
      }
    }
    // A story can illustrate one life event without duplicating it.
    let attached = false;
    const events = [
      ['Birth', years.Birth], ['Death', years.Death],
      ...[person.award, ...(person.awards || [])].filter(Boolean).map(award => ['Award', award.year, award]),
    ];
    for (const [type, year, award] of events) {
      if (!year) continue;
      const location = locations.find(item => item.type === type);
      const title = award ? award.title : `${type} of ${person.name}`;
      const text = award ? person.name : location?.label || placeById.get(location?.place)?.name || '';
      const event = { person, type, year, title, text };
      if (!attached && story?.event === type && (!story.year || year === story.year)) {
        attached = true;
        event.story = story;
        event.record = documentFor(story.document, id);
      }
      timeline.push(event);
    }
    check(!story || attached, `Missing story event for ${id}`);
  }

  for (const place of places) {
    lookup(regionsById, place.group, 'region');
    place.events.sort(chronological);
    place.people = [...new Set(place.events.map(event => event.person))];
  }
  const regions = geography.regions.map(region => {
    const towns = places.filter(place => place.group === region.id).sort((a, b) => a.name.localeCompare(b.name));
    return { ...region, towns, count: new Set(towns.flatMap(place => place.people)).size };
  });

  const chapters = layout.chapters.map(({ branch, document, place, map = [], title, story, paragraphs = [] }) => {
    const members = people.filter(p => p.branchId === branch);
    const record = lookup(recordById, document, 'document');
    const related = location => location.people.some(p => p.branchId === branch);
    const feature = placeFor(place);
    const markers = map.map(placeFor);
    check(related(feature) && markers.every(related), `Unrelated place in chapter ${branch}`);
    check(members.some(p => record.personIds.includes(p.id)), `Unrelated document in chapter ${branch}`);
    // The fictional chapters describe the documents themselves. Keep their
    // original dates, separate from the subjects' births, moves and deaths.
    if (story) {
      const person = personFor(record.person);
      const year = Number(record.date.match(/\d{4}/)?.[0]);
      check(year && title, `Missing date or title for ${document}`);
      timeline.push({ year, type: 'Document', title, person, story: { title, text: story }, record });
    }
    return { id: branch, title: title || `The ${branchById.get(branch).name} family`,
      story, paragraphs, members, record, feature, markers };
  });
  check(indexById(chapters, 'chapter').size === branches.length, 'Expected a chapter for every branch');
  const reference = personFor(layout.reference);
  const search = peopleSearch(people, placeFor);
  for (const person of people) {
    if (!person.chapter) continue;
    const chapter = chapters.find(item => item.record.id === person.chapter);
    check(chapter, `Missing chapter for ${person.id}`);
    person.chapter = chapter;
  }
  timeline.sort(chronological);
  return { reference, search, branches, people, byId, records, recordById, fanRings, partnerLinks, relativesOf, generationViews,
    places, regions, timeline, chapters };
}

globalThis.ArchiveModel = { buildArchive };
