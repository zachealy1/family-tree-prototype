(() => {
  const { branches, people, byId, generations, records, places, regions, chapters } = archiveData;
  const recordById = new Map(records.map(record => [record.id, record]));
  const worldView = () => ({ coordinates: [35, 7], zoom: 1 });
  const ranges = [[1, generations.length], [1, 5], [6, 10], [11, 15], [16, 20]];
  const views = {
    tree: { label: 'Tree', title: 'The family tree', icon: 'tree' },
    archive: { label: 'Artefacts', title: 'Family artefacts', icon: 'archive' },
    timeline: { label: 'Timeline', title: 'Through the years', icon: 'timeline' },
    places: { label: 'Places', title: 'Places we called home', icon: 'map' },
    stories: { label: 'Summary', icon: 'book' },
  };
  const state = {
    route: 'tree', branch: '', range: 0, layout: 'fan', selectedPerson: null, profileTab: 'overview',
    timelineMode: 'stories', archiveLayout: 'gallery',
    place: null, placePerson: '', mapCamera: worldView(),
  };
  let treeChart;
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
  const inBranch = person => !state.branch || person.branch.id === state.branch;
  const inRange = (person, [start, end]) => person.generation >= start && person.generation <= end;

  const icon = name => `<span class="icon icon-${name}" aria-hidden="true"></span>`;
  const dot = branch => `<span class="branch-dot" style="--dot:${branch.accent}" aria-hidden="true"></span>`;
  const initials = person => {
    const names = person.name.trim().split(/\s+/);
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

  const lifeYears = person => person.died ? `${person.born}–${person.died}` : `Born ${person.born}`;
  const personLink = (person, detail) => `<button class="person-row" data-action="person" data-id="${person.id}">
      ${personBadge(person)}
      <span><strong>${person.name}</strong><small>${detail}</small></span>
      ${icon('chevron')}
    </button>`;

  const personRow = person => personLink(person, `${lifeYears(person)} · ${person.place} · Gen ${person.generation}`);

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
        option(place.id, `${place.name} (${place.links.length})`, icon('map'), state.place === place.id)).join('');
      return archiveSelect('place-picker', 'Browse family places',
        option('', `All ${places.length} places`, icon('map')) +
        regions.map(region => `<optgroup label="${region.name}">${towns(region)}</optgroup>`).join(''));
    }
    if (state.route === 'tree') {
      return archiveSelect('generation-range', 'Generations to display', ranges.map(([start, end], index) =>
        option(index, index ? `Generations ${start}–${end}` : `All ${end} generations`, icon('pedigree'), state.range === index)
      ).join(''));
    }
    const archive = state.route === 'archive';
    if (!archive && state.route !== 'timeline') return '';
    const choices = archive ? { gallery: 'Gallery', index: 'List' } : { stories: 'Stories', events: 'All events' };
    const mode = archive ? state.archiveLayout : state.timelineMode;
    const action = archive ? 'archive-layout' : 'timeline-mode';
    const swatch = `<span class="branch-swatch" aria-hidden="true">${branches.map(dot).join('')}</span>`;
    const options = branches.map(branch =>
      option(branch.id, `${branch.name} branch`, dot(branch), state.branch === branch.id)).join('');
    const filter = archiveSelect('branch-filter', 'Filter by family branch', option('', 'All branches', swatch) + options);
    return `${filter}
      <div class="segmented view-switch" role="group" aria-label="${archive ? 'Artefact layout' : 'Timeline view'}">
        ${Object.entries(choices).map(([id, label]) => `<button data-action="${action}" data-id="${id}" aria-pressed="${mode === id}">${label}</button>`).join('')}
      </div>`;
  }

  function archiveImage(record, descriptive = false) {
    return `<img src="${record.image}" alt="${descriptive ? record.imageAlt : ''}" draggable="false">`;
  }

  function drawerContents({ titleId, title, metadata, closeAction, closeLabel, body, tabs, portrait = '' }) {
    const panel = tabs
      ? `role="tabpanel" id="profile-panel" aria-labelledby="profile-tab-${state.profileTab}"`
      : `role="region" aria-labelledby="${titleId}"`;
    return `<header class="detail-drawer-header">
      ${portrait}
      <div><h2 id="${titleId}" tabindex="-1">${title}</h2><p class="detail-drawer-meta">${metadata}</p></div>
      <button class="icon-button detail-drawer-close" data-action="${closeAction}" aria-label="${closeLabel}">${icon('close')}</button>
    </header>
    ${tabs ? profileTabs(tabs) : ''}
    <div class="detail-drawer-body" tabindex="0" ${panel}>${body}</div>`;
  }

  function drawerLayout(stage) {
    const primary = stage.parentElement.querySelector('.detail-drawer');
    return {
      elements: [primary, recordDrawer],
      visibleBounds() {
        const drawer = recordDrawer.hidden ? primary : recordDrawer;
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
    treeChart?.destroy();
    treeChart = null;
    placesMap?.destroy();
    placesMap = null;
    const renderPage = { tree: renderTree, timeline: renderTimeline, places: renderPlaces, archive: renderArchive, stories: renderStories };
    const { title } = views[state.route];
    workspace.innerHTML = (title ? `<h1 class="visually-hidden">${title}</h1>` : '') + renderPage[state.route]();
    syncRecordContext();
    if (state.route === 'tree') {
      treeChart = new FamilyChart(document.getElementById('tree-chart'), treeRows(), state.layout, lifeYears);
      treeChart.select(byId.get(state.selectedPerson));
    }
    if (state.route === 'places') {
      const stage = document.querySelector('.map-stage');
      placesMap = new PlacesMap(stage, state.mapCamera, { places, regions }, state.place, drawerLayout(stage));
    }
  }

  function treeRows() {
    const [start, end] = ranges[state.range];
    return generations.slice(start - 1, end).map(row => row.filter(inBranch)).filter(row => row.length);
  }

  function renderTree() {
    const fan = state.layout === 'fan';
    const shown = treeRows().flat();
    const oldest = Math.min(...shown.map(person => person.born));
    const newest = Math.max(...shown.map(person => person.born));
    return `<section class="tree-scene${fan ? '' : ' family-tree'}" aria-label="${fan ? 'Family tree semicircle' : 'Traditional family tree'}">
        <div id="tree-chart" class="chart-stage"></div>
        <p class="chart-hint" hidden>Zoom in for names or select a person to see their profile.</p>
        <footer class="tree-controls">
          <div class="tree-key"><div class="branch-key" aria-label="Family branches">
            ${branches.map(item => `<button data-action="branch" data-id="${item.id}" aria-pressed="${state.branch === item.id}">${dot(item)} ${item.name}</button>`).join('')}
          </div><p class="tree-meta"><span>${shown.length} people</span><span class="meta-dot"></span><span>Born ${oldest}–${newest}</span><span class="meta-dot"></span><span>Fictional family</span></p>
          ${!fan ? `<p class="tree-meta tree-guide">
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
            <output id="zoom-level" aria-live="polite">100%</output>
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
    const { branch } = person;
    const views = { overview: profileOverview, family: profileFamily, sources: profileSources };
    return drawerContents({
      titleId: 'profile-title', title: person.name, portrait: profilePortrait(person),
      metadata: `<span class="profile-branch">${dot(branch)} ${branch.name} branch · Gen ${person.generation}</span>
        <span class="profile-years">${lifeYears(person)}</span>`,
      closeAction: 'close-person', closeLabel: 'Close profile',
      tabs: { overview: 'Overview', family: 'Family', sources: 'Sources' },
      body: `<div class="profile-content">${views[state.profileTab](person)}</div>`,
    });
  }

  function profilePlace({ place, label = place }) {
    return `<button class="profile-place" data-action="profile-place" data-id="${place}"
      aria-label="View ${label} on the map">${icon('map')}<span>${label}</span></button>`;
  }

  function profileOverview(person) {
    const { biography, occupation, workplace } = person;
    // A year of birth and death gives two possible ages.
    const years = person.died - person.born;
    const age = person.died ? ` · Aged ${years - 1}–${years}` : '';
    return `<p class="profile-biography">${biography}</p>
      <dl class="profile-facts">
        ${person.events.map(event => `<div><dt>${event.type}</dt><dd>${event.year}${event.type === 'Died' ? age : ''}${profilePlace(event)}</dd></div>`).join('')}
        <div><dt>Occupation</dt><dd>${occupation}</dd></div>
        ${workplace ? `<div><dt>Worked in</dt><dd>${profilePlace(workplace)}</dd></div>` : ''}
      </dl>`;
  }

  function profileFamily(person) {
    const { branch, parents, children, partner, relationship } = person;
    const siblings = parents.length ? parents[0].children.filter(child => child !== person) : [];
    const group = (label, relatives) => relatives.length ? `<h3>${label}</h3>${relatives.map(personRow).join('')}` : '';
    return `<div class="family-connections">
      ${relationship ? `<p class="profile-relation"><span>Relationship to ${archiveData.reference.name}</span>${relationship}</p>` : ''}
      ${partner ? group('Partner', [partner]) : ''}
      ${group('Parents', parents)}
      ${group(children.length === 1 ? 'Child' : 'Children', children)}
      ${group(siblings.length === 1 ? 'Sibling' : 'Siblings', siblings)}
      <button class="profile-branch-action" data-action="branch" data-id="${branch.id}">${icon('tree')} ${state.branch ? 'Show all branches' : `Show ${branch.name} branch`}</button>
    </div>`;
  }

  function profileSources(person) {
    const { records, chapter } = person;
    return `<div class="profile-sources">
      <article>
        <div class="source-heading"><h3>Artefacts</h3><button data-action="all-artefacts">View all ${icon('chevron')}</button></div>
        ${records.length ? records.map(recordLink).join('') : `<p>No artefacts are linked directly to ${person.name}.</p>`}
      </article>
      ${chapter ? `<article><h3>Family story</h3>
        <button class="record-link" data-action="profile-chapter" data-id="${chapter.record}">
          ${icon('book')}<span><strong>${chapter.title}</strong><small>Read in Summary</small></span>${icon('chevron')}
        </button></article>` : ''}
      <article><h3>Family records</h3>
        <p>This profile uses the fictional ${person.branch.name} family records. Dates are recorded by year.${person.died ? ' The place of death follows the last recorded home.' : ''}</p>
      </article>
    </div>`;
  }

  function recordLink(record) {
    return `<button class="record-link" data-action="record" data-id="${record.id}" aria-controls="record-drawer">
      ${archiveImage(record)}<span><strong>${record.title}</strong><small>${record.type} · ${record.date}</small></span>${icon('chevron')}
    </button>`;
  }

  function renderTimeline() {
    const stories = state.timelineMode === 'stories';
    const events = chapters.map(chapter => {
      const record = recordById.get(chapter.record);
      return { year: recordYear(record), title: chapter.title, text: chapter.story, person: byId.get(record.person), record };
    }).filter(event => inBranch(event.person));
    if (!stories) {
      for (const person of people) {
        if (!inBranch(person)) continue;
        for (const { type, year, place } of person.events) {
          const title = type === 'Moved' ? `${person.name} moved to ${place}`
            : `${type === 'Born' ? 'Birth' : 'Death'} of ${person.name}`;
          events.push({ year, title, text: `${place} · Generation ${person.generation}`, person });
        }
      }
    }
    events.sort((a, b) => a.year - b.year);
    return `<section class="timeline-view" aria-label="Family timeline">
      <p class="timeline-note">Fictional family</p>
      <div class="chronicle">${events.map(timelineEntry).join('')}</div>
    </section>`;
  }

  function recordYear(record) {
    return Number(record.date.match(/\d{4}/)[0]);
  }

  function timelineEntry({ year, title, text, person, record }) {
    const id = record ? record.id : person.id;
    const action = record ? 'record' : 'person';
    return `<article class="chronicle-entry ${record ? 'chronicle-illustrated' : ''}">
      <time class="chronicle-year" datetime="${year}">${record ? record.date : year}</time><span class="chronicle-dot" aria-hidden="true"></span>
      ${record ? `<button class="chronicle-image" data-action="record" data-id="${id}" aria-label="View ${record.title}">${archiveImage(record)}</button>` : ''}
      <div class="chronicle-copy"><h2><button data-action="${action}" data-id="${id}">${title}</button></h2><p>${text}</p>
      ${record ? `<button class="chronicle-person" data-action="person" data-id="${person.id}"><span class="person-monogram" style="--monogram:${person.branch.colour}">${initials(person)}</span>${person.name}</button>` : ''}</div>
    </article>`;
  }

  function renderPlaces() {
    const current = places.find(place => place.id === state.place);
    return `<section class="places-scene" aria-label="Map of fictional family events">
      <div class="map-stage"><canvas id="places-map" aria-hidden="true"></canvas>
        ${regions.map(region => `<button class="map-pin map-cluster" data-map-pin="group-${region.id}" data-action="map-cluster" data-id="${region.id}"
          aria-label="Explore ${region.name} (${region.count} people)"><b>${region.count}</b><span>${region.name}</span></button>`).join('')}
        ${places.map(place => `<button class="map-pin" data-map-pin="${place.id}" data-action="place" data-id="${place.id}" aria-pressed="${place.id === state.place}">
          <b>${place.links.length}</b><span>${place.name}</span></button>`).join('')}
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
    const events = place.links.flatMap(link => link.events);
    const years = events.map(event => event.year);
    const first = Math.min(...years);
    const last = Math.max(...years);
    const body = `<p class="place-span">${first === last ? first : `${first}–${last}`}</p>
      <p class="place-count">${place.links.length} people · ${events.length} events${place.records.length ? ` · ${place.records.length} ${place.records.length === 1 ? 'artefact' : 'artefacts'}` : ''}</p>
      ${place.records.length ? `<div class="place-artefacts" aria-label="Artefacts associated with ${place.name}">${place.records.map(record => `<button class="place-artefact" data-action="record" data-id="${record.id}" aria-label="View ${record.title}">${archiveImage(record)}</button>`).join('')}</div>` : ''}
      <h3>People &amp; events</h3>
      ${archiveSelect('place-person', `Filter people in ${place.name}`,
        option('', `All people in ${place.name}`, icon('search')) +
        place.links.map(({ person }) => option(person.id, person.name, dot(person.branch), state.placePerson === person.id)).join(''))}
      <div id="place-events">${placeEvents(place)}</div>`;
    return drawerContents({
      titleId: 'place-title', title: place.name, metadata: place.region,
      closeAction: 'close-place', closeLabel: 'Close place', body,
    });
  }

  function placeEvents(place) {
    return place.links.filter(({ person }) => !state.placePerson || person.id === state.placePerson)
      .map(({ person, events, workplace }) => {
        const lines = events.map(({ type, year }) => `${type === 'Moved' ? 'Moved here' : type} ${year}`);
        if (workplace) lines.push(`Workplace · ${workplace.label}`);
        return personLink(person, lines.join(' · '));
      }).join('');
  }

  function visibleArtefacts() {
    const branch = state.branch;
    return records.filter(record => !branch || record.branch === branch);
  }

  function artefactPlates(collection) {
    return [...collection.map(record => ({ record, detail: false })),
      ...collection.filter(record => record.crop).map(record => ({ record, detail: true }))];
  }

  function renderArchive() {
    const filtered = visibleArtefacts();
    const gallery = state.archiveLayout === 'gallery';
    return `<section class="archive-view" aria-label="Family artefacts">
      ${gallery ? archiveGallery(filtered) : archiveIndex(filtered)}
      <p class="archive-count">${filtered.length} fictional ${filtered.length === 1 ? 'artefact' : 'artefacts'}</p>
    </section>`;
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
      <span class="index-record"><strong>${record.title}</strong><small>${record.type} · ${record.place}</small></span>
      ${icon('chevron')}
    </button>`).join('')}</div>`;
  }

  function renderStories() {
    return `<section class="summary-sheet" aria-label="Family summary">
      <nav class="chapter-nav" aria-label="Summary chapters">${chapters.map((chapter, index) =>
      `<button data-action="summary-chapter" data-id="${chapter.record}" aria-label="${chapter.title}" title="${chapter.title}" ${index === 0 ? 'aria-current="location"' : ''}><span></span></button>`).join('')}</nav>
      <article class="family-essay">
        <header class="essay-cover"><h1>A Family History</h1><p>Twenty generations of the fictional Alder family</p></header>
        ${chapters.map((chapter, index) => {
          const record = recordById.get(chapter.record);
          return `<section class="essay-chapter" id="chapter-${record.id}">
            <header><p>${record.place} · Chapter ${index + 1} · ${record.date}</p><h2>${chapter.title}</h2></header>
            <p>${chapter.story}</p>${chapter.paragraphs.map(paragraph => `<p>${paragraph}</p>`).join('')}
            <figure class="essay-figure ${record.crop ? 'essay-document' : ''}"><button data-action="record" data-id="${record.id}" aria-label="View ${record.title}">${archiveImage(record, true)}</button>
              <figcaption>${record.title} · ${record.date} · Fictional artefact</figcaption></figure>
          </section>`;
        }).join('')}
      </article>
    </section>`;
  }

  function highlightChapter() {
    if (state.route !== 'stories') return;
    const current = [...document.querySelectorAll('.essay-chapter')]
      .filter(section => section.getBoundingClientRect().top < Math.min(300, window.innerHeight * 0.42)).at(-1);
    const record = current?.id.replace('chapter-', '') || chapters[0].record;
    for (const button of document.querySelectorAll('.chapter-nav button')) {
      if (button.dataset.id === record) button.setAttribute('aria-current', 'location');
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
    closeRecord();
    state.place = place.id;
    state.placePerson = personId;
    const camera = { coordinates: place.coordinates.slice(), zoom: Math.max(14, state.mapCamera.zoom) };
    if (state.route === 'places') animateMap(camera);
    else {
      state.mapCamera = camera;
      navigate('places');
    }
    document.getElementById('place-title').focus({ preventScroll: true });
  }

  function openMapRegion(id) {
    const region = regions.find(item => item.id === id);
    state.place = null;
    state.placePerson = '';
    animateMap({ coordinates: region.coordinates.slice(), zoom: region.zoom }, () => {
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
    const normalise = value => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
    const query = normalise(searchInput.value.trim());
    const generation = query.match(/^(?:gen|generation) *(\d+)$/);
    const results = people.filter(person => {
      if (generation) return person.generation === Number(generation[1]);
      const events = person.events.map(event => `${event.place} ${event.year}`).join(' ');
      return normalise(`${person.name} ${person.occupation} ${person.branch.name} ${events}`).includes(query);
    });
    const status = document.getElementById('search-status');
    status.className = results.length ? 'section-label' : 'empty-message';
    status.textContent = results.length
      ? (query ? `${results.length} ${results.length === 1 ? 'result' : 'results'}` : 'Browse people')
      : `No matching people. Try a name, year or place.`;
    searchMatches.innerHTML = results.map(personRow).join('');
    searchResults.scrollTop = 0;
  }

  function showRecord(id, frame, trigger) {
    if (state.route === 'tree') {
      if (!visibleArtefacts().includes(recordById.get(id))) state.branch = '';
      navigate('archive');
      // Closing the reader should focus the full artefact in the current gallery or list.
      trigger = workspace.querySelector(`.archive-view [data-action="record"][data-id="${id}"]:not([data-frame="detail"])`);
      trigger?.scrollIntoView({ block: 'start' });
    }
    const plates = artefactPlates(state.route === 'archive' ? visibleArtefacts() : records);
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
    const linkedPeople = record.personIds.map(id => byId.get(id));
    const body = `<figure class="record-preview">
        ${recordImage(plate)}
        <figcaption><span>${detail ? 'Illustrative image · Detail crop' : 'Illustrative image'}</span>
          <button class="record-control" data-action="record-zoom" aria-haspopup="dialog">${icon('search')} Zoom in</button>
        </figcaption>
      </figure>
      <dl class="profile-facts"><div><dt>Date</dt><dd>${record.date}</dd></div><div><dt>Place</dt><dd>${record.place}</dd></div></dl>
      <p class="profile-intro">${record.description}</p>
      ${record.excerpt ? `<details class="record-entry"><summary>Read entry ${icon('down')}</summary><ul>${record.excerpt.map(line => `<li>${line}</li>`).join('')}</ul></details>` : ''}
      <h3>${linkedPeople.length === 1 ? 'Linked person' : 'Linked people'}</h3>${linkedPeople.map(personRow).join('')}
      <p class="record-disclaimer">Fictional artefact</p>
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

  function showImageZoom(trigger, title, image, label) {
    recordZoomDialog.innerHTML = `<div class="record-zoom-header">
      <h2 id="record-zoom-title">${title}</h2>
      <button class="record-control" data-action="record-magnify" aria-pressed="false">${icon('search')} <span>Magnify</span></button>
      <button class="icon-button record-control" data-action="close-record-zoom" aria-label="Close zoomed image" autofocus>${icon('close')}</button>
    </div>
    <div class="record-zoom-viewport" tabindex="0" aria-label="${label}">${image}</div>`;
    trigger.focus({ preventScroll: true });
    recordZoomDialog.showModal();
  }

  function showRecordZoom(_id, _frame, trigger) {
    const plate = reader.plates[reader.index];
    showImageZoom(trigger, plate.record.title + (plate.detail ? ' · Detail' : ''), recordImage(plate), 'Artefact image');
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
    viewport.scrollTo(magnified ? (viewport.scrollWidth - viewport.clientWidth) / 2 : 0, 0);
  }

  function setBranch(id) {
    state.branch = id;
    if (id && byId.get(state.selectedPerson)?.branch.id !== id) state.selectedPerson = null;
    if (state.route === 'archive' && reader) {
      const current = reader.plates[reader.index];
      const plates = artefactPlates(visibleArtefacts());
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
    const changeBranch = !inBranch(person);
    const changeRange = !inRange(person, ranges[state.range]);
    if (changeBranch) state.branch = '';
    if (changeRange) {
      state.range = ranges.findIndex((range, index) => index && inRange(person, range));
    }
    state.selectedPerson = id;
    state.profileTab = 'overview';
    if (state.route !== 'tree' || changeBranch || changeRange) navigate('tree');
    else renderAside();
    document.getElementById('profile-title').focus({ preventScroll: true });
  }

  function renderAside() {
    const drawer = document.getElementById('tree-aside');
    drawer.innerHTML = treeAside();
    drawer.hidden = !state.selectedPerson;
    drawer.scrollTop = 0;
    treeChart.select(byId.get(state.selectedPerson));
  }

  function navigate(route) {
    closeRecord();
    state.route = route;
    render();
    window.scrollTo(0, 0);
  }

  function resetTree() {
    state.branch = '';
    state.range = 0;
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
    route: navigate,
    branch: id => setBranch(state.branch === id ? '' : id),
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
      treeChart.restoreFocus(id);
    },
    'zoom-in': () => treeChart.zoomBy(1.35),
    'zoom-out': () => treeChart.zoomBy(1 / 1.35),
    fit: () => treeChart.fit(),
    'timeline-mode': id => {
      state.timelineMode = id;
      render();
      window.scrollTo(0, 0);
      document.querySelector(`[data-action="timeline-mode"][data-id="${id}"]`).focus({ preventScroll: true });
    },
    place: id => openPlace(id),
    'profile-place': id => openPlace(id, state.selectedPerson),
    'profile-tab': id => {
      state.profileTab = id;
      renderAside();
      document.getElementById(`profile-tab-${id}`).focus();
    },
    'all-artefacts': () => {
      state.branch = '';
      navigate('archive');
      document.querySelector('.archive-view [data-action="record"]')?.focus({ preventScroll: true });
    },
    'profile-chapter': id => {
      navigate('stories');
      const chapter = document.getElementById(`chapter-${id}`);
      chapter.tabIndex = -1;
      chapter.focus({ preventScroll: true });
      chapter.scrollIntoView({ block: 'start' });
      highlightChapter();
    },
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
      state.range = Number(event.target.value);
      const person = byId.get(state.selectedPerson);
      if (person && !inRange(person, ranges[state.range])) state.selectedPerson = null;
      render();
      document.getElementById('generation-range').focus({ preventScroll: true });
    }
    if (event.target.id === 'branch-filter') {
      setBranch(event.target.value);
      window.scrollTo(0, 0);
      document.getElementById('branch-filter').focus({ preventScroll: true });
    }
    if (event.target.id === 'place-picker') {
      if (event.target.value) openPlace(event.target.value);
      else resetMap();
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
})();
