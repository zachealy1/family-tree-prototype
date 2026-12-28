async function openArchive(load) {
  try {
    start(await load());
  } catch (error) {
    console.error(error);
    const message = document.createElement('p');
    message.className = 'archive-status';
    message.setAttribute('role', 'alert');
    message.textContent = `Could not open the family archive. ${error.message} Check the local files and reload.`;
    document.getElementById('workspace').replaceChildren(message);
  }
}

function start(archive) {
  const { branches, byId, generationViews, records, recordById, places, regions, chapters, timeline } = archive;
  const worldView = () => ({ coordinates: [35, 7], zoom: 1 });
  const views = {
    tree: { label: 'Tree', title: 'The family tree', icon: 'tree' },
    archive: { label: 'Artefacts', title: 'Family artefacts', icon: 'archive' },
    timeline: { label: 'Timeline', title: 'Through the years', icon: 'timeline' },
    places: { label: 'Places', title: 'Places we called home', icon: 'map' },
    stories: { label: 'Summary', icon: 'book' },
  };
  const chartCamera = layout => ({ x: 0, y: layout === 'fan' ? 0 : null, zoom: 1, fitted: layout === 'tree' });
  const allGenerations = 0;
  const state = {
    route: 'tree', filters: { tree: '', timeline: '', archive: '' }, layout: 'fan', profileTab: 'overview', place: null,
    timelineMode: 'stories', archiveLayout: 'gallery', placePerson: '',
    mapCamera: worldView(), range: allGenerations,
    selectedPerson: null, treeViews: { fan: chartCamera('fan'), tree: chartCamera('tree') },
  };
  let treeChart;
  let restoringTreeFocus = false;
  let chartGestures;
  let reader;
  let placesMap;
  const workspace = document.getElementById('workspace');
  const search = document.querySelector('.people-search');
  const searchTrigger = search.querySelector('.search-trigger');
  const searchInput = document.getElementById('person-search');
  const searchResults = document.getElementById('search-results');
  const searchMatches = document.getElementById('search-matches');
  const recordDrawer = document.getElementById('record-drawer');
  const recordZoomDialog = document.getElementById('record-zoom-dialog');
  const appHeader = document.querySelector('.app-header');
  const activeBranch = () => state.filters[state.route];
  const activeTreeView = () => state.treeViews[state.layout];

  const icon = name => `<span class="icon icon-${name}" aria-hidden="true"></span>`;
  const dot = branch => `<span class="branch-dot" style="--dot:${branch.accent}" aria-hidden="true"></span>`;
  const initials = person => {
    const names = (person.chartName || person.name).trim().split(/\s+/);
    return (names[0][0] + (names.length > 1 ? names.at(-1)[0] : '')).toUpperCase();
  };

  function personBadge(person) {
    const photo = person.portrait ? `<img class="person-photo" src="${encodeURI(person.portrait)}" alt="" hidden>` : '';
    return `<span class="person-monogram" style="--monogram:${person.branch.colour}" aria-hidden="true">${initials(person)}${photo}</span>`;
  }

  function profilePortrait(person) {
    return `<span class="profile-portrait">
      ${personBadge(person)}
      ${person.portrait ? `<button class="portrait-open" data-action="profile-portrait" aria-haspopup="dialog"
        aria-label="View full portrait of ${person.name}">${icon('expand')}</button>` : ''}
    </span>`;
  }

  // Keep the initials in place until a photo actually loads, including for broken paths.
  document.addEventListener('load', event => {
    if (event.target.classList?.contains('person-photo')) event.target.hidden = false;
  }, true);

  document.addEventListener('error', event => {
    const image = event.target;
    if (image.classList?.contains('person-photo')) {
      image.closest('.profile-portrait')?.querySelector('.portrait-open')?.remove();
      image.remove();
    } else if (image.closest?.('.portrait-image')) {
      recordZoomDialog.close();
    }
  }, true);

  const personRow = person => `<button class="person-row" data-action="person" data-id="${person.id}">
      ${personBadge(person)}
      <span><strong>${person.name}</strong><small>${[SoftFamilyFan.lifeYears(person), person.birthplace, 'Gen ' + person.generation].filter(Boolean).join(' · ')}</small></span>
      ${icon('chevron')}
    </button>`;

  function archiveSelect(id, label, options) {
    return `<select class="archive-select" id="${id}" aria-label="${label}">
      <button type="button"><selectedcontent></selectedcontent>${icon('down')}</button>
      ${options}
    </select>`;
  }

  function option(value, label, marker, selected) {
    return `<option value="${value}" ${selected ? 'selected' : ''}>${marker}<span class="option-label">${label}</span></option>`;
  }

  function collectionControls() {
    if (state.route === 'places') {
      const towns = region => region.towns.map(place =>
        option(place.id, `${place.name} (${place.people.length})`, icon('map'), state.place === place.id)).join('');
      return archiveSelect('place-picker', 'Browse family places',
        option('', `All ${places.length} places`, icon('map')) +
        regions.map(region => `<optgroup label="${region.name}">${towns(region)}</optgroup>`).join(''));
    }
    if (state.route === 'tree') {
      return archiveSelect('generation-range', 'Generations or family to display', generationViews.map(({ start, end, label }, index) =>
        option(index, label ?? (index ? `Generations ${start}–${end}` : `All ${end} generations`), icon('pedigree'), state.range === index)
      ).join(''));
    }
    const isArchive = state.route === 'archive';
    if (!isArchive && state.route !== 'timeline') return '';
    const choices = isArchive ? { gallery: 'Gallery', index: 'List' } : { stories: 'Stories', events: 'All events' };
    const mode = isArchive ? state.archiveLayout : state.timelineMode;
    const action = isArchive ? 'archive-layout' : 'timeline-mode';
    const swatch = `<span class="branch-swatch" aria-hidden="true">${branches.map(dot).join('')}</span>`;
    const options = branches.map(branch =>
      option(branch.id, `${branch.name} branch`, dot(branch), activeBranch() === branch.id)).join('');
    const filter = archiveSelect('branch-filter', 'Filter by family branch', option('', 'All branches', swatch) + options);
    return `${filter}
      <div class="segmented view-switch" role="group" aria-label="${isArchive ? 'Artefact layout' : 'Timeline view'}">
        ${Object.entries(choices).map(([id, label]) => `<button data-action="${action}" data-id="${id}" aria-pressed="${mode === id}">${label}</button>`).join('')}
      </div>`;
  }

  function recordsFor(person) {
    return records.filter(record => record.personIds.includes(person.id));
  }

  function archiveImage(record, descriptive = false) {
    return `<img src="${record.image}" alt="${descriptive ? record.imageAlt.replaceAll('"', '&quot;') : ''}" draggable="false">`;
  }

  function drawerContents({ titleId, title, metadata, closeAction, closeLabel, body, tabs, photo = '' }) {
    const panel = tabs
      ? `role="tabpanel" id="profile-panel" aria-labelledby="profile-tab-${state.profileTab}"`
      : `role="region" aria-labelledby="${titleId}"`;
    return `<header class="detail-drawer-header">
      ${photo}<div><h2 id="${titleId}" tabindex="-1">${title}</h2><p class="detail-drawer-meta">${metadata}</p></div>
      <button class="icon-button detail-drawer-close" data-action="${closeAction}" aria-label="${closeLabel}">${icon('close')}</button>
    </header>
    ${tabs ? profileTabs(tabs) : ''}
    <div class="detail-drawer-body" tabindex="0" ${panel}>${body}</div>`;
  }

  function drawerLayout(stage) {
    const primary = stage.parentElement.querySelector('.detail-drawer');
    const activeElement = () => recordDrawer.hidden ? primary : recordDrawer;
    return {
      elements: [primary, recordDrawer],
      header: appHeader,
      visibleBounds() {
        const drawer = activeElement();
        if (drawer.hidden) return null;
        const stageRect = stage.getBoundingClientRect();
        const drawerRect = drawer.getBoundingClientRect();
        const sheet = getComputedStyle(drawer).getPropertyValue('--drawer-placement').trim() === 'bottom';
        const bottom = sheet ? drawerRect.top - stageRect.top : stageRect.height;
        return {
          top: Math.min(bottom, Math.max(0, appHeader.getBoundingClientRect().bottom - stageRect.top)),
          right: sheet ? stageRect.width : drawerRect.left - stageRect.left,
          bottom,
        };
      },
    };
  }

  function render() {
    document.body.dataset.view = state.route;
    document.getElementById('collection-controls').innerHTML = collectionControls();
    document.getElementById('app-nav').innerHTML = Object.entries(views).map(([id, item]) =>
      `<button class="nav-button ${id === state.route ? 'is-active' : ''}" data-action="route" data-id="${id}" ${id === state.route ? 'aria-current="page"' : ''}>
        ${icon(item.icon)}<span>${item.label}</span>
      </button>`).join('');
    chartGestures?.destroy();
    chartGestures = null;
    treeChart?.destroy();
    treeChart = null;
    placesMap?.destroy();
    placesMap = null;
    const treeData = generationViews[state.range];
    const renderPage = { tree: () => renderTree(treeData), timeline: renderTimeline, places: renderPlaces, archive: renderArchive, stories: renderStories };
    const { title } = views[state.route];
    workspace.innerHTML = (title ? `<h1 class="visually-hidden">${title}</h1>` : '') + renderPage[state.route]();
    syncRecordContext();
    if (state.route === 'tree') {
      const root = document.getElementById('tree-chart');
      const view = updateTreeView();
      const drawer = drawerLayout(root);
      treeChart = state.layout === 'fan'
        ? new FamilyFan(root, treeData, view, selectPerson, resetTree, drawer, setZoom)
        : new FamilyTree(root, treeData, view, drawer, updateZoomLevel);
      // The semicircle handles its own gestures.
      if (treeChart.setCamera) {
        root.addEventListener('focus', event => {
          if (!restoringTreeFocus && event.target.matches(':focus-visible')) keepChartButtonVisible(treeChart, event.target);
        }, { capture: true });
        chartGestures = new ViewGestures(root, () => ({ ...treeChart.origin(), zoom: view.zoom }),
          camera => treeChart.setCamera(camera), zoom => treeChart.limitZoom(zoom), zoom => treeChart.rowZoom(zoom));
      }
    }
    if (state.route === 'places') {
      const stage = document.querySelector('.map-stage');
      placesMap = new PlacesMap(stage, state.mapCamera, archive, state.place, drawerLayout(stage));
    }
    if (state.route === 'stories') drawSummaryMaps();
  }

  function renderTree(data) {
    const branch = activeBranch();
    const selectedBranch = data.branches.find(item => item.id === branch);
    const count = selectedBranch?.count ?? data.people.length;
    const fan = state.layout === 'fan';
    const details = selectedBranch ? `${selectedBranch.name} branch` : `${data.fanRings.length} generations`;
    const layoutClass = fan ? ' family-fan' : ' family-tree';
    return `<section class="tree-scene${layoutClass}" aria-label="${fan ? 'Family tree semicircle' : 'Traditional family tree'}">
        <div class="${fan ? 'fan-stage' : 'flow-stage'}" id="tree-chart">${fan
          ? '<canvas aria-hidden="true"></canvas><div class="fan-targets" aria-label="People in the tree"></div>'
          : ''}</div>
        <footer class="tree-controls">
          <div class="tree-key"><div class="branch-key" aria-label="Family branches">
            ${data.branches.map(item => `<button data-action="branch" data-id="${item.id}" aria-pressed="${branch === item.id}">${dot(item)} ${item.name}</button>`).join('')}
          </div><p class="tree-meta"><span>${count} ${count === 1 ? 'person' : 'people'}</span><span class="meta-dot"></span><span>${details}</span><span class="meta-dot"></span><span>Fictional family</span></p>
          ${!fan ? `<p class="tree-meta fan-guide">
            <span><i class="family-line-key" aria-hidden="true"></i> Parent / child</span>
            <span><i class="family-line-key partner-line-key" aria-hidden="true"></i> Partners</span>
          </p>` : ''}</div>
          <div class="tree-corner-controls">
            <div class="segmented view-switch tree-layout-switch" role="group" aria-label="Tree layout">
              <button type="button" data-action="layout" data-id="fan" aria-label="Semicircle" aria-controls="tree-chart" aria-pressed="${fan}">${icon('fan')}<span class="tree-layout-label">Semicircle</span></button>
              <button type="button" data-action="layout" data-id="tree" aria-label="Tree view" aria-controls="tree-chart" aria-pressed="${!fan}">${icon('pedigree')}<span class="tree-layout-label">Tree view</span></button>
            </div>
            <div class="zoom-controls" aria-label="Chart zoom">
            <button class="icon-button" data-action="zoom-out" aria-label="Zoom out">${icon('minus')}</button>
            <output id="zoom-level" aria-live="polite">${Math.round(activeTreeView().zoom * 100)}%</output>
            <button class="icon-button" data-action="zoom-in" aria-label="Zoom in">${icon('plus')}</button>
            <span class="control-divider"></span>
            <button class="icon-button" data-action="fit" aria-label="Fit tree to view" title="Fit tree to view">${icon('fit')}</button>
            </div>
          </div>
        </footer>
        <aside class="detail-drawer" id="tree-aside" aria-labelledby="profile-title" ${state.selectedPerson ? '' : 'hidden'}>${treeAside()}</aside>
      </section>`;
  }

  function profileTabs(tabs) {
    return `<div class="profile-tabs" role="tablist" aria-label="Profile views">${Object.entries(tabs).map(([id, label]) => {
      const selected = state.profileTab === id;
      return `<button role="tab" id="profile-tab-${id}" aria-selected="${selected}" aria-controls="profile-panel"
        tabindex="${selected ? 0 : -1}" data-action="profile-tab" data-id="${id}">${label}</button>`;
    }).join('')}</div>`;
  }

  function treeAside() {
    const person = byId.get(state.selectedPerson);
    if (!person) return '';
    const years = SoftFamilyFan.lifeYears(person);
    const linked = recordsFor(person);
    const tabs = { overview: 'Overview', family: 'Family', sources: 'Sources' };
    return drawerContents({
      titleId: 'profile-title', title: person.name, photo: profilePortrait(person),
      metadata: `<span class="profile-branch">${dot(person.branch)} ${person.branch.name} branch · Gen ${person.generation}</span>
        ${years ? `<span class="profile-years">${years}</span>` : ''}`,
      closeAction: 'close-person', closeLabel: 'Close profile', tabs,
      body: `<div class="profile-content">${familyProfile(person, linked)}</div>`,
    });
  }

  function familyProfile(person, linked) {
    if (state.profileTab === 'family') return familyConnections(person);
    const events = places.flatMap(place => place.events.filter(event => event.person === person)
      .map(event => ({ ...event, place }))).sort((a, b) => (a.year ?? Infinity) - (b.year ?? Infinity));
    if (state.profileTab === 'sources') return familySources(person, events, linked);

    const locations = type => events.filter(event => event.type === type).map(({ place, label, year }) => {
      const name = label || (place.approximate ? place.name : `${place.name}, ${place.region}`);
      const when = year && (type === 'Residence' || type === 'Work') ? `${year} · ` : '';
      return `<button class="profile-place" data-action="profile-place" data-id="${place.id}"
        aria-label="View ${when}${name} on the map">${icon('map')}<span>${when}${name}</span></button>`;
    }).join('');
    const birth = [person.birthday, person.born].filter(Boolean).join(' ');
    const death = [person.deathDay, person.died].filter(Boolean).join(' ');
    const years = person.died - person.born;
    const age = person.ageAtDeath ?? (person.born && person.died && years > 0 && !person.birthday && !person.deathDay
      ? `${years - 1}–${years}` : null);
    const facts = [
      ['Birth name', person.birthName],
      ['Born', birth && !person.born ? `${birth} · year unknown` : birth, locations('Birth')],
      ['Died', age == null ? death : [death, `Aged ${age}`].filter(Boolean).join(' · '), locations('Death')],
      ['Cause of death', person.causeOfDeath],
      ['Lived in', locations('Residence')],
      ['Occupation', person.occupation],
      ['Employer', person.employer],
      ['Worked in', locations('Work')],
      ...awardsFor(person).map(({ year, title, detail, url }) =>
        ['Award', `${year ? year + ' · ' : ''}${sourceLink(title, url)}${detail ? `<small>${detail}</small>` : ''}`]),
      ['Gender', person.gender],
    ];
    const rows = facts.filter(([, value, place]) => value || place).map(([label, value, place]) =>
      `<div><dt>${label}</dt><dd>${value || ''}${place || ''}</dd></div>`).join('');
    return `<p class="profile-biography">${person.biography}</p><dl class="profile-facts">${rows}</dl>`;
  }

  function familyConnections(person) {
    const { branch, relationship, unnamedParents = [] } = person;
    const { parents, siblings, partners, children } = archive.relativesOf(person);
    const group = (label, people) => people.length ? `<h3>${label}</h3>${people.map(personRow).join('')}` : '';
    return `<div class="family-connections">
      ${relationship ? `<p class="profile-relation"><span>Relationship to ${archive.reference.name}</span>${relationship}</p>` : ''}
      ${group(partners.length === 1 ? 'Partner' : 'Partners', partners)}
      ${parents.length || unnamedParents.length ? `<h3>Parents</h3>${parents.map(personRow).join('')}
        ${unnamedParents.map(parent => `<p class="unnamed-relative">${parent.label} · ${parent.birthSurname ? `Birth surname ${parent.birthSurname}` : 'Name unknown'}</p>`).join('')}` : ''}
      ${group(children.length === 1 ? 'Child' : 'Children', children)}
      ${group(siblings.length === 1 ? 'Sibling' : 'Siblings', siblings)}
      <button class="profile-branch-action" data-action="focus-branch" data-id="${branch.id}">${icon('tree')} ${activeBranch() === branch.id ? 'Show all branches' : `Show ${branch.name} branch`}</button>
    </div>`;
  }

  function sourceLink(title, url) {
    return url ? `<a href="${url.replaceAll('"', '&quot;')}" target="_blank" rel="noopener noreferrer">${title} <span aria-hidden="true">↗</span></a>` : title;
  }

  function awardsFor(person) {
    return [person.award, ...(person.awards || [])].filter(Boolean);
  }

  function familySources(person, events, linked) {
    // A claim-specific citation can replace a shorter legacy link to the same document.
    const citations = person.citations || [];
    const entries = [
      ['Family confirmation', person.confirmation],
      ['Birth index', person.registration, person.birthIndexUrl],
      ...awardsFor(person).filter(award => award.url).map(award =>
        [award.sourceTitle || 'Award announcement', award.title, award.url]),
    ].filter(([, detail, url]) => detail && !(url && citations.some(source => source.url === url)));
    entries.unshift(...citations.map(({ title, detail, url }) => [title, detail, url]));
    // Keep several findings from one document together under one source link.
    const sources = new Map();
    for (const [title, detail, url] of entries) {
      const key = url || title;
      if (!sources.has(key)) sources.set(key, { title, url, findings: new Set() });
      if (detail) sources.get(key).findings.add(detail);
    }
    const notes = [...new Set([person.researchNote, ...events.map(event => event.note)].filter(Boolean))];
    return `<div class="profile-sources">
      <article>
        <div class="source-heading"><h3>Artefacts</h3><button data-action="all-artefacts">View all ${icon('chevron')}</button></div>
        ${linked.map(recordLink).join('') || `<p>No artefacts are linked directly to ${person.name}.</p>`}</article>
      ${person.chapter ? `<article><h3>Family story</h3>
        <button class="record-link" data-action="profile-chapter" data-id="${person.chapter.id}">
          ${icon('book')}<span><strong>${person.chapter.title}</strong><small>Read in Summary</small></span>${icon('chevron')}
        </button></article>` : ''}
      <article><h3>Family records</h3><p>This profile belongs to the fictional ${person.branch.name} family records.</p></article>
      ${[...sources.values()].map(({ title, findings, url }) =>
        `<article><h3>${sourceLink(title, url)}</h3>${[...findings].map(detail => `<p>${detail}</p>`).join('')}</article>`).join('')}
      ${notes.length ? `<article><h3>Research notes</h3>${notes.map(note => `<p>${note}</p>`).join('')}</article>` : ''}
      ${person.question ? `<article><h3>Open question</h3><p>${person.question}</p></article>` : ''}
    </div>`;
  }

  // Some sources have a folio, section or web heading instead of a page number.
  function pageLabel(page) {
    return /^\d+$/.test(page) ? `Page ${page}` : page;
  }

  function recordLink(record) {
    return `<button class="record-link" data-action="record" data-id="${record.id}" aria-controls="record-drawer">
      ${archiveImage(record)}<span><strong>${record.title}</strong>
        <small>${pageLabel(record.page) || record.type} · ${record.date}</small></span>${icon('chevron')}
    </button>`;
  }

  function renderTimeline() {
    const branch = activeBranch();
    const stories = state.timelineMode === 'stories';
    const events = timeline.filter(event => (!branch || event.person.branch.id === branch) && (!stories || event.story));
    return `<section class="timeline-view" aria-label="Family timeline">
      <div class="chronicle">${events.map(timelineEntry).join('') || '<p class="empty-message">No dated events for this branch.</p>'}</div>
    </section>`;
  }

  function timelineEntry({ year, type, title, text, person, story, record }) {
    const stories = state.timelineMode === 'stories';
    const heading = stories ? story.title : title;
    const description = story ? story.text || person.biography : text;
    const documentLink = stories || type === 'Document';
    return `<article class="chronicle-entry ${story ? 'chronicle-illustrated' : ''}" data-event="${type}" data-person="${person.id}">
      <time class="chronicle-year" datetime="${year}">${type === 'Document' ? record.date : year}</time><span class="chronicle-dot" aria-hidden="true"></span>
      ${record ? `<button class="chronicle-image" data-action="record" data-id="${record.id}" aria-label="View ${record.title}">${archiveImage(record)}</button>` : ''}
      <div class="chronicle-copy"><h2><button data-action="${documentLink ? 'record' : 'person'}" data-id="${documentLink ? record.id : person.id}">${heading}</button></h2>
      ${description ? `<p>${description}</p>` : ''}
      ${story ? `<button class="chronicle-person" data-action="person" data-id="${person.id}">${personBadge(person)}${person.name}</button>` : ''}</div>
    </article>`;
  }

  function renderPlaces() {
    const current = places.find(place => place.id === state.place);
    return `<section class="places-scene" aria-label="Map of fictional family events">
      <div class="map-stage"><canvas id="places-map" aria-hidden="true"></canvas>
        ${regions.map(region => `<button class="map-pin map-cluster" data-map-pin="group-${region.id}" data-action="map-cluster" data-id="${region.id}"
          aria-label="Explore ${region.name} (${region.count} ${region.count === 1 ? 'person' : 'people'})"><b>${region.count}</b><span>${region.name}</span></button>`).join('')}
        ${places.map(place => `<button class="map-pin ${place.approximate ? 'map-pin-approximate' : ''}" data-map-pin="${place.id}" data-action="place" data-id="${place.id}" aria-pressed="${place.id === state.place}">
          <b>${place.people.length}</b><span>${place.name}</span></button>`).join('')}
      </div>
      <p class="map-credit">Fictional events · Natural Earth</p>
      <div class="map-controls zoom-controls" aria-label="Map controls">
        <button class="icon-button" data-action="map-zoom-out" aria-label="Zoom map out">${icon('minus')}</button>
        <button class="icon-button" data-action="map-zoom-in" aria-label="Zoom map in">${icon('plus')}</button>
        <span class="control-divider"></span><button class="icon-button" data-action="map-reset" aria-label="Reset map view">${icon('fit')}</button>
      </div>
      <aside class="detail-drawer place-card" aria-labelledby="place-title" ${current ? '' : 'hidden'}>${current ? placePanel(current) : ''}</aside>
    </section>`;
  }

  function placePanel(place) {
    const years = [...place.events.map(event => event.year), ...place.records.map(record => Number(record.date.match(/\d{4}/)?.[0]))].filter(Number.isFinite);
    const earliest = Math.min(...years);
    const latest = Math.max(...years);
    const body = `${years.length ? `<p class="place-span">${earliest === latest ? earliest : `${earliest}–${latest}`}</p>` : ''}
      <p class="place-count">${place.people.length} ${place.people.length === 1 ? 'person' : 'people'}${place.records.length ? ` · ${place.records.length} ${place.records.length === 1 ? 'artefact' : 'artefacts'}` : ''}</p>
      ${place.records.length ? `<div class="place-artefacts" aria-label="Artefacts associated with ${place.name}">${place.records.map(record => `<button class="place-artefact" data-action="record" data-id="${record.id}" aria-label="View ${record.title}">${archiveImage(record)}</button>`).join('')}</div>` : ''}
      <h3>People &amp; events</h3>
      ${place.people.length > 1 ? archiveSelect('place-person', `Filter people in ${place.name}`,
        option('', `All people in ${place.name}`, icon('search')) +
        place.people.map(person => option(person.id, person.name, dot(person.branch), state.placePerson === person.id)).join('')) : ''}
      <div id="place-events">${placeEvents(place)}</div>`;
    return drawerContents({
      titleId: 'place-title', title: place.name, metadata: place.region + (place.approximate ? ' · Approximate location' : ''),
      closeAction: 'close-place', closeLabel: 'Close place', body,
    });
  }

  function placeEvents(place) {
    const filtered = state.placePerson ? place.events.filter(event => event.person.id === state.placePerson) : place.events;
    return filtered.map(({ person, type, year, note, label }) => {
      const date = type === 'Birth' ? person.birthday : type === 'Death' ? person.deathDay : '';
      return `<article class="place-event">
      <button class="place-person-link" data-action="person" data-id="${person.id}">${personBadge(person)}
      <span><strong>${person.name}</strong><small>${person.branch.name} branch</small></span>${icon('chevron')}</button>
      <p>${year ? `<time datetime="${year}">${type === 'Document' ? record.date : year}</time>` : ''}<span>${type} in ${label || place.name}${date ? ` · ${date}` : ''}</span></p>
      ${note ? `<p class="place-event-note">${note}</p>` : ''}
    </article>`;
    }).join('');
  }

  function matchesArchiveBranch(record) {
    const branch = state.filters.archive;
    return !branch || record.personIds.some(id => byId.get(id).branch.id === branch);
  }

  function artefactPlates(collection) {
    return [...collection.map(record => ({ record, detail: false })),
      ...collection.filter(record => record.crop).map(record => ({ record, detail: true }))];
  }

  function renderArchive() {
    const layout = state.archiveLayout === 'gallery' ? archiveGallery : archiveIndex;
    const filtered = records.filter(matchesArchiveBranch);
    return `<div class="archive-view ${state.archiveLayout === 'gallery' ? 'gallery-view' : 'index-view'}">
      <section class="archive-collection" aria-label="Family artefacts">
        <h2>Fictional artefacts <span>${filtered.length}</span></h2>
        ${filtered.length ? layout(filtered) : '<p class="empty-message">No artefacts for this branch.</p>'}
      </section>
    </div>`;
  }

  function archiveGallery(collection) {
    return `<div class="archive-gallery">${artefactPlates(collection).map(archiveTile).join('')}</div>`;
  }

  function archiveTile({ record, detail }) {
    return `<button class="artefact-tile" data-action="record" data-id="${record.id}" data-frame="${detail ? 'detail' : 'full'}" aria-controls="record-drawer" aria-label="${record.title}${detail ? ', detail' : ''}">
      <span class="artefact-paper ${detail ? 'paper-detail' : ''}" style="--paper-crop:${record.crop || 'center'}">${archiveImage(record)}</span>
      <span class="artefact-caption"><strong>${record.title}${detail ? ' · Detail' : ''}</strong><small>${record.type} · ${record.date}</small></span>
    </button>`;
  }

  function archiveIndex(collection) {
    return `<div class="archive-index">${collection.map(record => `<button class="artefact-index-row" data-action="record" data-id="${record.id}" aria-controls="record-drawer">
      <span class="index-paper">${archiveImage(record)}</span><span class="index-date">${record.date}</span>
      <span class="index-record"><strong>${record.title}</strong><small>${[record.type, record.place || pageLabel(record.page) || record.repository].filter(Boolean).join(' · ')}</small></span>
      ${icon('chevron')}
    </button>`).join('')}</div>`;
  }

  function renderStories() {
    return `<section class="summary-sheet" aria-label="Family summary">
      <nav class="chapter-nav" aria-label="Summary chapters">${chapters.map((chapter, index) =>
        `<button data-action="summary-chapter" data-id="${chapter.id}" aria-label="${chapter.title}" title="${chapter.title}" ${index === 0 ? 'aria-current="location"' : ''}><span></span></button>`).join('')}</nav>
      <article class="family-essay">
        <header class="essay-cover"><h1>A Family History</h1><p>Twenty generations of the fictional Alder family</p></header>
        ${chapters.map(({ id, members, title, feature, record, markers, story, paragraphs }, index) => `
          <section class="essay-chapter" id="chapter-${id}">
            <header><p>${feature.name} · Chapter ${index + 1}</p><h2>${title}</h2></header>
            ${story ? `<p>${story}</p>` : ''}
            ${paragraphs.map(text => `<p>${text}</p>`).join('')}
            <details class="essay-members"><summary>${members[0].branch.name} branch · ${members.length} biographies</summary>
              ${members.map(person => `<p><button class="essay-person" data-action="person" data-id="${person.id}">${person.name}</button><br>${person.biography}</p>`).join('')}
            </details>
            ${markers.length ? `<figure class="essay-figure essay-map">
              <button data-action="place" data-id="${feature.id}" aria-label="Explore ${feature.name} on the map"><canvas width="720" height="324" aria-hidden="true"></canvas></button>
              <figcaption>${markers.map(place => place.name).join(' and ')}</figcaption></figure>` : ''}
            <figure class="essay-figure"><button data-action="record" data-id="${record.id}" aria-label="View ${record.title}">${archiveImage(record, true)}</button>
              <figcaption>${record.title} · ${record.date} · Fictional artefact</figcaption></figure>
          </section>`).join('')}
      </article>
    </section>`;
  }

  function drawSummaryMaps() {
    for (const { id, markers } of chapters) {
      if (!markers.length) continue;
      const canvas = document.querySelector(`#chapter-${id} canvas`);
      const ctx = canvas.getContext('2d');
      const points = markers.map(place => PlacesMap.project(place.coordinates));
      const xs = points.map(([x]) => x);
      const ys = points.map(([, y]) => y);
      const scale = Math.min(580, (canvas.width - 200) / (Math.max(...xs) - Math.min(...xs)),
        (canvas.height - 96) / (Math.max(...ys) - Math.min(...ys)));
      const frame = { width: canvas.width, height: canvas.height, scale, ratio: 1,
        x: (canvas.width - (Math.min(...xs) + Math.max(...xs)) * scale) / 2,
        y: (canvas.height - (Math.min(...ys) + Math.max(...ys)) * scale) / 2 };
      PlacesMap.paint(ctx, frame, 12);
      ctx.fillStyle = '#536853';
      ctx.font = '18px Georgia, serif';
      markers.forEach((place, i) => {
        const x = frame.x + xs[i] * scale;
        const y = frame.y + ys[i] * scale;
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.textAlign = x > canvas.width / 2 ? 'left' : 'right';
        ctx.fillText(place.name, x + (x > canvas.width / 2 ? 9 : -9), y - 7);
      });
    }
  }

  function highlightChapter() {
    if (state.route !== 'stories') return;
    const current = [...document.querySelectorAll('.essay-chapter')]
      .filter(section => section.getBoundingClientRect().top < Math.min(300, window.innerHeight * 0.42)).at(-1);
    const chapter = current?.id.replace('chapter-', '') || chapters[0]?.id;
    for (const button of document.querySelectorAll('.chapter-nav button')) {
      if (button.dataset.id === chapter) button.setAttribute('aria-current', 'location');
      else button.removeAttribute('aria-current');
    }
  }

  function animateMap(camera, onFinish) {
    const previousFrame = placesMap.getFrame();
    render();
    placesMap.moveTo(camera, { previousFrame, onFinish });
  }

  function openPlace(id, personId = '') {
    const place = places.find(item => item.id === id);
    if (!place) return;
    const zoom = Math.max(14, state.mapCamera.zoom);
    closeRecord();
    const animate = state.route === 'places';
    state.place = place.id;
    state.placePerson = personId;
    const camera = { coordinates: place.coordinates.slice(), zoom };
    if (animate) {
      animateMap(camera);
    } else {
      state.mapCamera = camera;
      navigate('places');
    }
    document.getElementById('place-title').focus({ preventScroll: true });
  }

  function openMapRegion(id) {
    const region = regions.find(item => item.id === id);
    state.place = null;
    state.placePerson = '';
    const target = region.towns.length === 1 ? region.towns[0] : region;
    animateMap({ coordinates: target.coordinates.slice(), zoom: region.zoom }, () => {
      if (document.activeElement === document.body) {
        document.querySelector('.map-pin[data-action="place"]:not([hidden])')?.focus({ preventScroll: true });
      }
    });
  }

  function resetMap() {
    closeRecord();
    state.place = null;
    state.placePerson = '';
    animateMap(worldView());
    document.querySelector('[data-action="map-reset"]').focus({ preventScroll: true });
  }

  function closePlace() {
    const place = state.place;
    state.place = null;
    animateMap({ ...state.mapCamera });
    document.querySelector(`[data-map-pin="${place}"]`)?.focus({ preventScroll: true });
  }

  function renderSearch() {
    const query = searchInput.value.trim();
    const results = archive.search(query);
    const status = document.getElementById('search-status');
    status.className = results.length ? 'section-label' : 'empty-message';
    status.textContent = results.length
      ? (query ? `${results.length} ${results.length === 1 ? 'result' : 'results'}` : 'Browse people')
      : 'No matching people. Try a name, year or place.';
    searchMatches.innerHTML = results.map(personRow).join('');
    searchResults.scrollTop = 0;
  }

  function recordCollection() {
    return state.route === 'archive' ? records.filter(matchesArchiveBranch) : records;
  }

  function showRecord(id, frame, trigger) {
    if (state.route === 'tree') {
      if (!matchesArchiveBranch(recordById.get(id))) state.filters.archive = '';
      navigate('archive');
      // Closing the reader should focus the full artefact in the current gallery or list.
      trigger = workspace.querySelector(`.archive-view [data-action="record"][data-id="${id}"]:not([data-frame="detail"])`);
      trigger?.scrollIntoView({ block: 'start' });
    }
    const plates = artefactPlates(recordCollection());
    const index = plates.findIndex(plate => plate.record.id === id && plate.detail === (frame === 'detail'));
    if (index < 0) return;
    reader = { plates, index, trigger };
    renderRecord();
    document.getElementById('record-title').focus({ preventScroll: true });
  }

  function syncRecordContext() {
    const selected = reader?.plates[reader.index];
    workspace.querySelector('.detail-drawer')?.toggleAttribute('inert', Boolean(reader));
    for (const button of workspace.querySelectorAll('.archive-view [data-action="record"]')) {
      const { id, frame } = button.dataset;
      const matches = id === selected?.record.id && (!frame || selected.detail === (frame === 'detail'));
      if (matches) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
    }
  }

  function closeRecord(restoreFocus = false) {
    if (!reader) return;
    const trigger = reader.trigger?.isConnected ? reader.trigger
      : workspace.querySelector('.archive-view [data-action="record"][aria-current="true"]');
    recordZoomDialog.close();
    recordDrawer.hidden = true;
    recordDrawer.replaceChildren();
    reader = null;
    syncRecordContext();
    if (restoreFocus) trigger?.focus({ preventScroll: true });
  }

  function recordImage({ record, detail }, descriptive = true) {
    return `<span class="record-image${detail ? ' record-crop' : ''}" style="--paper-crop:${record.crop || 'center'}">${archiveImage(record, descriptive)}</span>`;
  }

  function renderRecord() {
    const { plates, index } = reader;
    const plate = plates[index];
    const { record, detail } = plate;
    const linkedPeople = `<details class="record-entry"><summary>Linked people (${record.personIds.length}) ${icon('down')}</summary>
      ${record.personIds.map(id => personRow(byId.get(id))).join('')}</details>`;
    const caption = pageLabel(record.page) || record.type;
    const facts = [
      ['Date', record.date],
      ['Place', record.place],
      ['Repository', record.repository],
      ['Reference', record.reference],
      ['On the page', record.registerPosition],
      ['Source', record.sourceUrl && sourceLink('Open source', record.sourceUrl)],
      ['Accessed', record.accessed],
      ['Attribution', record.attribution],
    ];
    const body = `<figure class="record-preview">
        ${recordImage(plate)}
        <figcaption><span>${caption}</span>
          ${(record.registerImage || detail) ? '<button class="record-control" data-action="record-register" aria-haspopup="dialog">Full page</button>' : ''}
          <button class="record-control" data-action="record-zoom" aria-haspopup="dialog">${icon('search')} Zoom in</button>
        </figcaption>
      </figure>
      <dl class="profile-facts">${facts.filter(([, value]) => value).map(([label, value]) =>
        `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>
      <p class="profile-intro">${record.description}</p>
      ${record.excerpt ? `<details class="record-entry"><summary>Transcript ${icon('down')}</summary><ul>${record.excerpt.map(line => `<li>${line}</li>`).join('')}</ul></details>` : ''}
      ${linkedPeople}
      ${plates.length > 1 ? `<div class="record-toolbar" aria-label="Browse artefact images" role="group">
        <button class="icon-button record-control record-prev" data-action="record-prev" aria-label="Previous image" ${index === 0 ? 'disabled' : ''}>${icon('chevron')}</button>
        <span class="record-count" aria-live="polite">${index + 1} of ${plates.length}</span>
        <button class="icon-button record-control" data-action="record-next" aria-label="Next image" ${index === plates.length - 1 ? 'disabled' : ''}>${icon('chevron')}</button>
        <button class="record-control record-thumbnails" data-action="record-plates" aria-controls="record-plates" aria-expanded="false">${icon('archive')} Thumbnails</button>
      </div>
      <div class="record-plates" id="record-plates" aria-label="Artefact thumbnails" role="group" hidden>${plates.map((item, position) =>
        `<button data-action="record-jump" data-id="${position}" aria-current="${position === index}" aria-label="${item.record.title}${item.detail ? ', detail' : ''}">${recordImage(item, false)}</button>`).join('')}</div>` : ''}`;
    recordDrawer.innerHTML = drawerContents({
      titleId: 'record-title', title: record.title, metadata: `${record.type}${detail ? ' · Detail' : ''}`,
      closeAction: 'close-record', closeLabel: 'Close artefact details', body,
    });
    recordDrawer.hidden = false;
    recordDrawer.scrollTop = 0;
    syncRecordContext();
  }

  function selectRecord(index, action) {
    if (index < 0 || index >= reader.plates.length) return;
    reader.index = index;
    renderRecord();
    const control = recordDrawer.querySelector(`[data-action="${action}"]:not(:disabled)`) || document.getElementById('record-title');
    control.focus();
  }

  function moveRecord(direction) {
    selectRecord(reader.index + direction, direction > 0 ? 'record-next' : 'record-prev');
  }

  function toggleRecordPlates() {
    const tray = document.getElementById('record-plates');
    const toggle = recordDrawer.querySelector('[data-action="record-plates"]');
    tray.hidden = !tray.hidden;
    toggle.setAttribute('aria-expanded', String(!tray.hidden));
    const focusTarget = tray.hidden ? toggle : tray.querySelector('[aria-current="true"]');
    focusTarget.focus();
  }

  function showImageZoom(trigger, title, image, label, isDocument = false) {
    recordZoomDialog.innerHTML = `<div class="record-zoom-header">
      <h2 id="record-zoom-title">${title}</h2>
      <button class="record-control" data-action="record-magnify" aria-pressed="false">${icon('search')} <span>Magnify</span></button>
      <button class="icon-button record-control" data-action="close-record-zoom" aria-label="Close zoomed image" autofocus>${icon('close')}</button>
    </div>
    ${isDocument ? `<label class="document-zoom" hidden>Image size
      ${icon('minus')}<input type="range" max="3000" step="10">${icon('plus')}
    </label>` : ''}
    <div class="record-zoom-viewport${isDocument ? ' document-page' : ''}" tabindex="0" aria-label="${label}">${image}</div>`;
    trigger.focus({ preventScroll: true });
    recordZoomDialog.showModal();
    if (isDocument) {
      // Short register entries and full-page scans need different magnification.
      const viewport = recordZoomDialog.querySelector('.document-page');
      const slider = recordZoomDialog.querySelector('.document-zoom input');
      slider.min = Math.floor(viewport.clientWidth / 10) * 10;
      slider.value = Math.max(1020, viewport.clientWidth * 1.65);
      const resize = () => {
        const scale = Number(slider.value) / viewport.scrollWidth;
        const { scrollLeft, scrollTop } = viewport;
        viewport.style.setProperty('--document-width', `${slider.value}px`);
        viewport.scrollTo(scrollLeft * scale, scrollTop * scale);
      };
      slider.addEventListener('input', resize);
      resize();
    }
  }

  function showRecordZoom(_id, _frame, trigger) {
    const plate = reader.plates[reader.index];
    showImageZoom(trigger, plate.record.title + (plate.detail ? ' · Detail' : ''), recordImage(plate), 'Artefact image', true);
  }

  function showRegister(_id, _frame, trigger) {
    const { record } = reader.plates[reader.index];
    const imageAlt = [record.registerPosition, record.imageAlt].filter(Boolean).join('. ');
    const image = recordImage({ record: { image: record.registerImage || record.image, imageAlt } });
    showImageZoom(trigger, record.title + ' · Full page', image, 'Full register page', true);
  }

  function showPortrait(_id, _frame, trigger) {
    const person = byId.get(state.selectedPerson);
    const image = `<span class="record-image portrait-image"><img src="${encodeURI(person.portrait)}" alt="Portrait of ${person.name}"></span>`;
    showImageZoom(trigger, person.name, image, 'Full portrait');
  }

  function toggleRecordZoom() {
    const viewport = recordZoomDialog.querySelector('.record-zoom-viewport');
    const button = recordZoomDialog.querySelector('[data-action="record-magnify"]');
    const magnified = viewport.classList.toggle('is-magnified');
    button.setAttribute('aria-pressed', String(magnified));
    button.lastElementChild.textContent = magnified ? 'Fit image' : 'Magnify';
    // Start documents at the heading and the left-hand column, including on phones.
    const slider = recordZoomDialog.querySelector('.document-zoom');
    if (slider) slider.hidden = !magnified;
    const centre = magnified && !slider;
    viewport.scrollTo(centre ? (viewport.scrollWidth - viewport.clientWidth) / 2 : 0, 0);
  }

  function setBranch(id) {
    state.filters[state.route] = id;
    if (state.route === 'tree' && id && byId.get(state.selectedPerson)?.branch.id !== id) state.selectedPerson = null;
    if (state.route === 'archive' && reader) {
      const current = reader.plates[reader.index];
      const plates = artefactPlates(recordCollection());
      const index = plates.findIndex(({ record, detail }) => record === current.record && detail === current.detail);
      if (index < 0) closeRecord();
      else {
        Object.assign(reader, { plates, index });
        renderRecord();
      }
    }
    render();
  }

  function selectPerson(id) {
    const person = byId.get(id);
    if (!person) return;
    closeSearch();
    closeRecord();
    const outsideFilter = state.filters.tree && person.branch.id !== state.filters.tree;
    if (outsideFilter) state.filters.tree = '';
    const outsideRange = !generationViews[state.range].people.includes(person);
    if (outsideRange) {
      state.range = allGenerations;
      resetChartCameras();
    }
    state.selectedPerson = id;
    state.profileTab = 'overview';
    if (state.route !== 'tree' || outsideFilter || outsideRange) {
      navigate('tree');
    } else {
      renderAside();
    }
    document.getElementById('profile-title').focus({ preventScroll: true });
  }

  function updateTreeView() {
    return Object.assign(activeTreeView(), { branch: activeBranch(), selected: state.selectedPerson });
  }

  function renderAside() {
    const drawer = document.getElementById('tree-aside');
    drawer.innerHTML = treeAside();
    drawer.hidden = !state.selectedPerson;
    drawer.scrollTop = 0;
    updateTreeView();
    treeChart.revealSelection();
  }

  function navigate(route) {
    closeRecord();
    state.route = route;
    render();
    window.scrollTo(0, 0);
  }

  function updateZoomLevel() {
    const output = document.getElementById('zoom-level');
    const label = `${Math.round(activeTreeView().zoom * 100)}%`;
    if (output.textContent !== label) output.textContent = label;
  }

  function setZoom(zoom, anchor) {
    if (state.layout === 'tree') return treeChart.zoomAtCenter(zoom);
    treeChart.zoomAt(zoom, anchor);
    updateZoomLevel();
  }

  function resetChartCameras() {
    for (const [layout, view] of Object.entries(state.treeViews)) Object.assign(view, chartCamera(layout));
  }

  function resetTree() {
    state.range = allGenerations;
    state.filters.tree = '';
    resetChartCameras();
    state.selectedPerson = null;
    state.layout = 'fan';
    navigate('tree');
  }

  function searchOpen() {
    return searchTrigger.getAttribute('aria-expanded') === 'true';
  }

  function showSearch() {
    if (!searchOpen()) {
      searchInput.placeholder = 'Name, place, job, year or “Gen 20”';
      searchInput.setAttribute('aria-label', searchInput.placeholder);
      searchTrigger.setAttribute('aria-expanded', 'true');
      renderSearch();
    }
    searchInput.focus({ preventScroll: true });
  }

  function closeSearch(restoreFocus = false) {
    if (!searchOpen()) return;
    searchTrigger.setAttribute('aria-expanded', 'false');
    searchInput.value = '';
    if (restoreFocus) searchTrigger.focus({ preventScroll: true });
  }

  const actions = {
    home: resetTree,
    route: id => navigate(id),
    branch: id => setBranch(activeBranch() === id ? '' : id),
    'focus-branch': id => setBranch(activeBranch() === id ? '' : id),
    layout: id => {
      if (state.layout === id) return;
      state.layout = id;
      render();
      workspace.querySelector('[data-action="layout"][aria-pressed="true"]').focus({ preventScroll: true });
    },
    person: selectPerson,
    'profile-portrait': showPortrait,
    'close-person': () => {
      const id = state.selectedPerson;
      state.selectedPerson = null;
      renderAside();
      // Restore keyboard focus without undoing a pan made while the profile was open.
      treeChart.restoring = restoringTreeFocus = true;
      workspace.querySelector(`#tree-chart [data-person="${id}"]`)?.focus({ preventScroll: true });
      treeChart.restoring = restoringTreeFocus = false;
    },
    'profile-tab': id => {
      state.profileTab = id;
      renderAside();
      document.getElementById(`profile-tab-${id}`).focus();
    },
    'profile-chapter': id => {
      navigate('stories');
      const chapter = document.getElementById(`chapter-${id}`);
      chapter.tabIndex = -1;
      chapter.focus({ preventScroll: true });
      chapter.scrollIntoView({ block: 'start' });
      highlightChapter();
    },
    'profile-place': id => openPlace(id, state.selectedPerson),
    'all-artefacts': () => {
      state.filters.archive = '';
      navigate('archive');
      document.querySelector('.archive-view [data-action="record"]')?.focus({ preventScroll: true });
    },
    'zoom-in': () => setZoom(activeTreeView().zoom * 1.35),
    'zoom-out': () => setZoom(activeTreeView().zoom / 1.35),
    fit: () => {
      if (state.layout === 'tree') treeChart.fit();
      else {
        Object.assign(activeTreeView(), chartCamera('fan'));
        setZoom(1);
      }
    },
    'timeline-mode': id => {
      state.timelineMode = id;
      render();
      window.scrollTo(0, 0);
      document.querySelector(`[data-action="timeline-mode"][data-id="${id}"]`).focus({ preventScroll: true });
    },
    place: id => openPlace(id),
    'map-cluster': openMapRegion,
    'close-place': closePlace,
    'map-zoom-in': () => placesMap.changeZoom(1.65),
    'map-zoom-out': () => placesMap.changeZoom(1 / 1.65),
    'map-reset': resetMap,
    'summary-chapter': id => document.getElementById(`chapter-${id}`).scrollIntoView({
      block: 'start',
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    }),
    'archive-layout': id => {
      state.archiveLayout = id;
      render();
      document.querySelector(`[data-action="archive-layout"][data-id="${id}"]`).focus({ preventScroll: true });
    },
    record: showRecord,
    'record-prev': () => moveRecord(-1),
    'record-next': () => moveRecord(1),
    'record-zoom': showRecordZoom,
    'record-register': showRegister,
    'record-magnify': toggleRecordZoom,
    'close-record-zoom': () => recordZoomDialog.close(),
    'record-plates': toggleRecordPlates,
    'record-jump': id => selectRecord(Number(id), 'record-plates'),
    'close-record': () => closeRecord(true),
    search: showSearch,
    'close-search': () => closeSearch(true),
  };

  document.addEventListener('click', event => {
    const action = event.target.closest('[data-action]');
    if (action) actions[action.dataset.action](action.dataset.id, action.dataset.frame, action);
  });
  recordDrawer.addEventListener('keydown', event => {
    if (document.getElementById('record-plates')?.hidden !== true || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    moveRecord(event.key === 'ArrowLeft' ? -1 : 1);
  });
  document.addEventListener('change', event => {
    if (event.target.id === 'generation-range') {
      closeRecord();
      state.range = Number(event.target.value);
      const view = generationViews[state.range];
      if (!view.people.includes(byId.get(state.selectedPerson))) state.selectedPerson = null;
      if (!view.branches.some(branch => branch.id === activeBranch())) state.filters.tree = '';
      resetChartCameras();
      render();
      document.getElementById('generation-range').focus({ preventScroll: true });
    }
    if (event.target.id === 'place-picker') {
      closeRecord();
      if (event.target.value) openPlace(event.target.value);
      else resetMap();
    }
    if (event.target.id === 'branch-filter') {
      setBranch(event.target.value);
      window.scrollTo(0, 0);
      document.getElementById('branch-filter').focus({ preventScroll: true });
    }
    if (event.target.id === 'place-person') {
      state.placePerson = event.target.value;
      const place = places.find(item => item.id === state.place);
      document.getElementById('place-events').innerHTML = placeEvents(place);
    }
  });
  document.addEventListener('keydown', event => {
    if (event.target.dataset?.action === 'profile-tab') {
      const tabs = [...event.target.parentElement.children];
      const index = tabs.indexOf(event.target);
      const next = { ArrowLeft: (index + tabs.length - 1) % tabs.length, ArrowRight: (index + 1) % tabs.length,
        Home: 0, End: tabs.length - 1 }[event.key];
      if (next !== undefined) {
        event.preventDefault();
        tabs[next].click();
        return;
      }
    }
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k' && !recordZoomDialog.open) {
      event.preventDefault();
      showSearch();
    } else if (event.key === 'Escape' && !recordZoomDialog.open && !event.isComposing) {
      // Let the open select dismiss its picker without also closing the drawer.
      if (event.target instanceof HTMLOptionElement) return;
      if (searchOpen()) {
        event.preventDefault();
        closeSearch(true);
        return;
      }
      const tray = document.getElementById('record-plates');
      if (tray && !tray.hidden) toggleRecordPlates();
      else if (reader) closeRecord(true);
      else if (state.route === 'tree' && state.selectedPerson) actions['close-person']();
      else if (state.route === 'places' && state.place) closePlace();
    }
  });
  for (const type of ['pointerdown', 'focusin']) {
    document.addEventListener(type, event => {
      if (!search.contains(event.target)) closeSearch();
    });
  }
  searchInput.addEventListener('input', renderSearch);
  search.addEventListener('keydown', event => {
    if (event.isComposing) return;
    const { target, key } = event;
    if (target === searchInput && key === 'Enter') {
      event.preventDefault();
      searchMatches.firstElementChild?.click();
    } else if (key === 'ArrowDown' && (target === searchInput || searchMatches.contains(target))) {
      event.preventDefault();
      (target === searchInput ? searchMatches.firstElementChild : target.nextElementSibling)?.focus();
    } else if (key === 'ArrowUp' && searchMatches.contains(target)) {
      event.preventDefault();
      (target.previousElementSibling || searchInput).focus();
    }
  });
  window.addEventListener('scroll', highlightChapter, { passive: true });
  recordZoomDialog.addEventListener('click', event => {
    if (event.target !== recordZoomDialog) return;
    const rect = recordZoomDialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) recordZoomDialog.close();
  });
  document.getElementById('search-key').textContent = navigator.platform.includes('Mac') ? '⌘ K' : 'Ctrl K';
  render();
}
