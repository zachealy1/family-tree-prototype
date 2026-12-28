// Optional end-to-end walkthrough. Uses a fresh browser profile and an ephemeral loopback port.
const { strict: assert } = require('node:assert');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { join } = require('node:path');
const { pathToFileURL } = require('node:url');
const { createInterface } = require('node:readline');
const { chromium } = require('playwright-core');

const root = join(__dirname, '..');
async function walkthrough(browser, url, width, height) {
  const mobile = width < 700;
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: mobile, reducedMotion: 'reduce' });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('requestfailed', request => errors.push(request.url()));
  const action = (name, id) => page.locator(`[data-action="${name}"]${id ? '[data-id="' + id + '"]' : ''}`).first();
  const click = (name, id) => action(name, id).click();
  const get = selector => page.locator(selector).first();
  const select = value => get('#generation-range').selectOption(String(value));
  await page.goto(url);
  await page.waitForSelector('.fan-person-target');
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await page.locator('.fan-person-target').count(), 386);
  assert.equal(await page.locator('#generation-range option').count(), 38);
  assert.equal(await get('#generation-range').inputValue(), '0');
  const person = id => get(`#tree-chart [data-person="${id}"]`);
  const title = () => get('#profile-title').innerText();
  const clickSegment = async id => {
    const box = await person(id).boundingBox();
    const point = [box.x + box.width / 2, box.y + box.height / 2];
    if (mobile) await page.touchscreen.tap(...point);
    else await page.mouse.click(...point);
  };
  const find = async (query, name) => {
    await page.keyboard.press('Control+k');
    await get('#person-search').fill(query);
    assert.ok(await page.locator('#search-matches button').count() > 0);
    await page.keyboard.press('Enter');
    assert.equal(await title(), name);
  };
  await clickSegment('mira-alder');
  assert.equal(await title(), 'Mira Alder');
  await page.keyboard.press('Escape');
  await click('zoom-in');
  const position = await person('mira-alder').boundingBox();
  await clickSegment('mira-alder');
  assert.deepEqual(await person('mira-alder').boundingBox(), position);
  await click('profile-tab', 'family');
  await get('#profile-tab-family').press('ArrowRight');
  assert.equal(await get('#profile-tab-sources').getAttribute('aria-selected'), 'true');
  await page.keyboard.press('Escape');
  await click('fit');
  await click('branch', 'alder');
  assert.equal(await page.locator('.fan-person-target').count(), 386);
  await click('layout', 'tree');
  await click('fit');
  assert.equal(await page.locator('.flow-person').count(), 386);
  assert.ok(await page.locator('.flow-person.is-dimmed').count() > 0);
  assert.ok(await get('.flow-stage').evaluate(stage => {
    const bounds = stage.getBoundingClientRect();
    return [...stage.querySelectorAll('.flow-person')].every(card => {
      const rect = card.getBoundingClientRect();
      return rect.left >= bounds.left - 1 && rect.right <= bounds.right + 1 &&
        rect.top >= bounds.top - 1 && rect.bottom <= bounds.bottom + 1;
    });
  }), 'Fit should keep every tree card within the stage');
  if (!mobile && url.startsWith('http')) {
    // Check the actual rendered paths and card membership for every household.
    const [profiles, layout] = await Promise.all(['people', 'layout'].map(async key =>
      (await fetch(url + 'data/' + key + '.json')).json()));
    for (let i = 0; i < 38; i++) {
      await select(i);
      const tree = await get('.flow-stage').evaluate(stage => ({
        ids: [...stage.querySelectorAll('[data-person]')].map(node => node.dataset.person),
        parents: stage.querySelectorAll('.flow-parent').length,
        partners: stage.querySelectorAll('.flow-partner').length,
        paths: [...stage.querySelectorAll('path')].map(node => node.getAttribute('d')),
      }));
      const ids = new Set(tree.ids);
      assert.equal(ids.size, tree.ids.length);
      if (i >= 6) for (const id of layout.familyGroups[i - 6].path) assert.ok(ids.has(id));
      const households = new Set(profiles.people.filter(p => ids.has(p.id))
        .map(p => p.parents.filter(id => ids.has(id)).sort().join(' ')).filter(Boolean));
      assert.equal(tree.parents, households.size);
      assert.equal(tree.partners, profiles.partnerLinks.filter(pair => pair.every(id => ids.has(id))).length);
      assert.ok(tree.paths.every(path => path && !/NaN|Infinity/.test(path)));
      await click('layout', 'fan');
      const fanIds = await page.locator('.fan-person-target').evaluateAll(buttons => buttons.map(b => b.dataset.person));
      assert.deepEqual(fanIds.sort(), tree.ids.sort());
      await click('layout', 'tree');
    }
    await select(0);
  }
  await click('zoom-in');
  const before = await get('.flow-world').getAttribute('style');
  await find('Mira Alder', 'Mira Alder');
  assert.equal(await get('.flow-world').getAttribute('style'), before);
  await page.keyboard.press('Escape');
  await select(5);
  assert.equal(await page.locator('.flow-person').count(), 16);
  await select(37);
  assert.ok(await page.locator('.flow-person').count() < 386);
  await select(1);
  await find('Roland Mercer', 'Roland Mercer');
  assert.equal(await get('#generation-range').inputValue(), '0');
  await page.keyboard.press('Escape');
  await click('layout', 'fan');
  await page.keyboard.press('Control+k');
  for (const [query, total] of [['Gen 20',12], ['Montréal',3], ['montreal',3], ['1429',1]]) {
    await get('#person-search').fill(query);
    assert.equal(await page.locator('#search-matches button').count(), total, query);
  }
  await get('#person-search').fill('Shipwright');
  assert.match(await get('#search-matches').innerText(), /Alfred Mercer/);
  await page.keyboard.press('Escape');
  await find('Alfred Mercer', 'Alfred Mercer');
  await click('profile-tab', 'sources');
  await click('record', 'workshop');
  assert.equal(await get('body').getAttribute('data-view'), 'archive');
  assert.equal(await get('#record-title').innerText(), 'The dockyard roll');
  await get('summary:text("Linked people")').click();
  assert.ok(await get('#record-drawer [data-id="alfred-mercer"]').isVisible());
  await click('close-record');
  await get('[data-frame="detail"][data-id="workshop"]').click();
  await click('record-register');
  await click('record-magnify');
  const slider = get('.document-zoom input');
  assert.ok(await slider.isVisible());
  await slider.press('End');
  assert.equal(await slider.inputValue(), '3000');
  await page.keyboard.press('Escape');
  await click('close-record');
  await click('archive-layout', 'index');
  assert.equal(await page.locator('.artefact-index-row').count(), 4);
  await click('route', 'tree');
  assert.equal(await title(), 'Alfred Mercer');
  await click('profile-tab', 'overview');
  await get('[data-action="profile-place"][data-id="swansea"]').click();
  assert.equal(await get('#place-title').innerText(), 'Swansea');
  assert.match(await get('#place-events').innerText(), /Swansea dockyard/);
  await get('#place-picker').selectOption('toronto');
  assert.match(await get('#place-events').innerText(), /1927/);
  await click('map-reset');
  await click('route', 'timeline');
  assert.equal(await page.locator('.chronicle-entry').count(), 4);
  await click('timeline-mode', 'events');
  assert.equal(await page.locator('.chronicle-entry').count(), 832);
  await click('route', 'stories');
  assert.equal(await page.locator('.essay-person').count(), 386);
  assert.equal(await page.locator('.essay-map canvas').count(), 4);
  await get('.essay-members summary').click();
  await get('.essay-person').click();
  assert.equal(await title(), 'Mira Alder');
  await find('Mary Keane', 'Mary Keane');
  await click('profile-tab', 'sources');
  await click('profile-chapter', 'vale');
  assert.match(await get('#chapter-vale').innerText(), /Across the Irish Sea/);
  await get('#chapter-vale .essay-map button').click();
  assert.equal(await get('#place-title').innerText(), 'Dublin');
  assert.deepEqual(errors, []);
  await page.close();
  console.log(`Passed all five views at ${width}×${height} (${url.startsWith('file:') ? 'preview' : 'app'}).`);
}

// Exercise optional fields without adding claims or photos to the example family.
async function checkOptionalFields(browser, url) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(5000);
  await page.route('**/data/*.json', async route => {
    const response = await route.fetch();
    const json = await response.json();
    if (json.people) {
      const subject = json.people.find(person => person.id === 'alfred-mercer');
      Object.assign(subject, {
        aliases: ['Test Alias'], birthName: 'Alfred Test', birthday: 'May', employer: 'Test Workshop',
        awards: [{ title: 'Test award', year: 1921 }], researchNote: 'A sample research note.',
        question: 'Which volume?', portrait: 'assets/portraits/sample.png',
        citations: ['First finding', 'Second finding'].map(detail => ({ title: 'Example', detail, url: 'https://example.org/' })),
      });
    } else if (json.places) {
      json.places.find(place => place.id === 'swansea').approximate = true;
    } else if (Array.isArray(json)) {
      Object.assign(json.find(record => record.id === 'workshop'), {
        registerImage: 'assets/artefacts/page.jpg', registerPosition: 'First row', reference: 'Sample reference',
      });
    }
    await route.fulfill({ response, json });
  });
  await page.route('**/assets/artefacts/page.jpg', route => route.fulfill({ path: join(root, 'app/assets/dockyard-roll.jpg') }));
  await page.route('**/assets/portraits/sample.png', route => route.fulfill({ path: join(root, 'app/assets/favicon.png') }));
  await page.goto(url);
  await page.locator('[data-action="search"]').click();
  await page.locator('#person-search').fill('Test Alias');
  await page.keyboard.press('Enter');
  const drawer = page.locator('#tree-aside');
  assert.match(await drawer.innerText(), /May 1894/);
  assert.match(await drawer.innerText(), /Test Workshop/);
  assert.match(await drawer.innerText(), /1921 · Test award/);
  await drawer.locator('.portrait-open').click();
  await page.locator('.portrait-image img').waitFor();
  await page.keyboard.press('Escape');
  await drawer.locator('#profile-tab-sources').click();
  assert.equal(await drawer.locator('a[href="https://example.org/"]').count(), 1);
  for (const text of ['First finding', 'Second finding', 'A sample research note.', 'Which volume?']) {
    assert.ok((await drawer.innerText()).includes(text));
  }
  await drawer.locator('[data-action="record"]').click();
  assert.match(await page.locator('#record-drawer').innerText(), /First row/);
  await page.locator('[data-action="record-register"]').click();
  assert.equal(await page.locator('dialog img').getAttribute('src'), 'assets/artefacts/page.jpg');
  await page.keyboard.press('Escape');
  await page.locator('[data-action="close-record"]').click();
  await page.locator('[data-action="route"][data-id="places"]').click();
  await page.locator('#place-picker').selectOption('swansea');
  assert.match(await page.locator('.place-card').innerText(), /Approximate location/);
  await page.close();
  console.log('Passed optional profile, citation, portrait, register and place checks.');
}

async function run() {
  const server = spawn('python3', ['-u', 'serve.py', '--port', '0'], { cwd: root, stdio: ['ignore','pipe','ignore'] });
  let browser;
  try {
    const lines = createInterface({ input: server.stdout });
    const [message] = await Promise.race([once(lines, 'line'), once(server, 'exit').then(() => { throw Error('Server exited'); })]);
    const url = message.match(/http:\/\/127\.0\.0\.1:\d+\//)[0];
    for (const path of ['README.md','RESEARCH_PROMPT.md','prototype/family-data.js','data/','assets/','checks/']) {
      assert.equal((await fetch(url + path)).status, 404, path);
    }
    browser = await chromium.launch({ channel: 'chrome' });
    for (const [width, height] of [[1366, 900], [390, 844]]) await walkthrough(browser, url, width, height);
    await checkOptionalFields(browser, url);
    await walkthrough(browser, pathToFileURL(join(root, 'prototype/index.html')).href, 1280, 800);
  } finally {
    server.kill();
    await browser?.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
