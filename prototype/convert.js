// Convert the original fictional archive without changing its records. This
// runs in both the file preview and the read-only Node synchronisation check.
function archiveInputs(source) {
  const { branches, people, generations, regions, records, chapters, reference } = source;
  const idFor = name => name.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, '-');
  const types = { Born: 'Birth', Died: 'Death', Moved: 'Residence' };
  const profiles = people.map(person => {
    const { id, name, born, died, occupation, biography, relationship, portrait, chapter, workplace } = person;
    const locations = person.events.map(({ type, year, place }) => ({
      type: types[type], place: idFor(place), ...(type === 'Moved' && { year }),
    }));
    if (workplace) locations.push({ type: 'Work', place: idFor(workplace.place), label: workplace.label });
    return {
      id, name, branchId: person.branch.id, parents: person.parents.map(parent => parent.id),
      born, died, occupation, biography, relationship, portrait, locations, chapter: chapter?.record,
    };
  });
  const partnerLinks = people.filter(p => p.partner && p.id < p.partner.id).map(p => [p.id, p.partner.id]);
  const geography = {
    regions: regions.map(({ towns, count, ...area }) => area),
    places: regions.flatMap(({ id: group, towns }) => towns.map(({ name, region, coordinates, offset }) =>
      ({ id: idFor(name), name, region, coordinates, offset, group }))),
  };
  const documents = records.map(({ alsoLinked, branch, ...record }) => ({
    ...record, placeId: idFor(record.place),
    attribution: 'AI-generated illustration for the fictional Alder family archive.',
  }));

  // Keep equal branch angles even where only one ancestral line continues.
  const fanRings = generations.map(row => {
    const boundaries = [-104];
    const sizes = new Map();
    for (const { branch } of row) sizes.set(branch, (sizes.get(branch) || 0) + 1);
    for (const { branch } of row) {
      boundaries.push(boundaries.at(-1) + 208 / sizes.size / sizes.get(branch));
    }
    boundaries[boundaries.length - 1] = 104;
    const names = row.map(({ id }, i) => [id, Math.round(1000 * (i + .5) / row.length)]);
    return { names, boundaries: boundaries.map(value => +value.toFixed(5)) };
  });

  // Offer nearby households and a route to each of the oldest couples.
  const familyGroups = [];
  for (const row of [...generations.slice(2, 6), generations.at(-1)]) {
    const paired = new Set();
    for (const person of row) {
      if (!person.partner || paired.has(person)) continue;
      paired.add(person.partner);
      const path = [];
      for (let p = person; p && p.generation >= 3; p = p.children[0]) path.unshift(p.id);
      familyGroups.push({ label: person.name + ' & ' + person.partner.name, path });
    }
  }
  const layout = {
    reference: reference.id, overviewEnd: 4, fanRings, familyGroups,
    chapters: chapters.map(({ record, ...chapter }) => {
      const document = records.find(item => item.id === record);
      const members = people.filter(p => p.branch.id === document.branch);
      const towns = [...new Set([document.place, ...members.map(p => p.place)])];
      return { ...chapter, branch: document.branch, document: record, place: idFor(document.place),
        map: towns.slice(0, 2).map(idFor) };
    }),
  };
  return [{ branches, people: profiles, partnerLinks }, geography, documents, layout];
}
