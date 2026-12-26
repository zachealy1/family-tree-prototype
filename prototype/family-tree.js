// Both charts use the same people, selection rules and camera. The layouts
// return coordinates in diagram units, independent of the viewport.
class FamilyChart {
  static fan(rows) {
    const hub = 90;
    const sweep = 208 * Math.PI / 180;
    const nodes = [];
    let radius = hub + 6;
    rows.forEach((row, index) => {
      const inner = radius;
      radius += index < 4 ? 104 : 64;
      // Keep the branch boundaries aligned as the number of known parents changes.
      const sectors = new Set(row.map(person => person.branch)).size;
      let start = -sweep / 2;
      for (const person of row) {
        const count = row.filter(member => member.branch === person.branch).length;
        const arc = sweep / (sectors * count);
        const end = start + arc;
        const angle = (start + end) / 2;
        const middle = (inner + radius) / 2;
        const point = (r, a) => [r * Math.sin(a), -r * Math.cos(a)];
        const [x, y] = point(middle, angle);
        const large = arc > Math.PI ? 1 : 0;
        const path = `M${point(inner, start)} L${point(radius, start)} A${radius},${radius} 0 ${large},1 ${point(radius, end)}
          L${point(inner, end)} A${inner},${inner} 0 ${large},0 ${point(inner, start)} Z`;
        nodes.push({
          person, x, y, angle: angle * 180 / Math.PI + (angle < 0 ? 90 : -90),
          width: radius - inner, height: inner * arc,
          shape: `<path d="${path}"/>`,
        });
        start = end;
      }
    });
    const bottom = Math.max(hub, -radius * Math.cos(sweep / 2));
    const centre = `<g class="chart-hub" data-action="home" role="button" tabindex="0" aria-label="Show the whole family">
      <circle r="${hub}"/><text y="9">All families</text></g>`;
    return { nodes, width: radius * 2, height: radius + bottom, top: -radius, centre, links: [] };
  }

  static tree(rows) {
    const pitch = 156;
    const gap = 114;
    const width = 136;
    const height = 72;
    const nodes = [];
    const links = [];
    const positions = new Map();
    // Centre each row of a branch under its widest generation. Couples stay
    // adjacent even where the records stop on one side of a family.
    const bands = new Map();
    for (const row of rows) {
      const counts = new Map();
      for (const { branch, generation } of row) {
        if (generation < 3) continue;
        const count = (counts.get(branch) || 0) + 1;
        counts.set(branch, count);
        bands.set(branch, Math.max(bands.get(branch) || 0, count));
      }
    }
    const columns = [...bands.values()].reduce((total, count) => total + count, 0);
    const centres = new Map();
    let left = -columns / 2;
    for (const [branch, count] of bands) {
      centres.set(branch, left + count / 2);
      left += count;
    }
    rows.forEach((row, level) => {
      for (const person of row) {
        const shared = person.generation < 3;
        const group = shared ? row : row.filter(member => member.branch === person.branch);
        const centre = shared ? 0 : centres.get(person.branch);
        const x = (centre + group.indexOf(person) - (group.length - 1) / 2) * pitch;
        const y = -level * gap;
        nodes.push({ person, x, y, angle: 0, width, height,
          shape: `<rect x="${x - width / 2}" y="${y - height / 2}" width="${width}" height="${height}" rx="9"/>` });
        positions.set(person, { x, y });
      }
    });
    for (const { person, x, y } of nodes) {
      const partner = positions.get(person.partner);
      if (partner && partner.x < x) continue;
      const children = person.children.filter(child => positions.has(child));
      if (!partner && !children.length) continue;
      const mid = partner ? (x + partner.x) / 2 : x;
      const members = [person, person.partner, ...children];
      const paths = children.map(child => {
        const target = positions.get(child);
        const rail = y + gap / 2;
        return `M${mid},${y} V${y + height / 2} C${mid},${rail + 8} ${target.x},${rail - 8} ${target.x},${target.y - height / 2}`;
      });
      const union = partner ? `<path class="partners" d="M${x},${y} H${partner.x}"/>
        <circle cx="${mid}" cy="${y}" r="4"/>` : '';
      links.push({ members, markup: `<g class="chart-link"><path d="${paths.join(' ')}"/>${union}</g>` });
    }
    const extent = Math.max(...nodes.map(node => Math.abs(node.x))) + width / 2;
    const totalHeight = (rows.length - 1) * gap + height;
    return { nodes, links, width: extent * 2, height: totalHeight, top: height / 2 - totalHeight, centre: '' };
  }

  constructor(root, rows, layout, lifeYears) {
    this.root = root;
    this.diagram = layout === 'fan' ? FamilyChart.fan(rows) : FamilyChart.tree(rows);
    this.output = document.getElementById('zoom-level');
    this.drawer = document.getElementById('tree-aside');
    this.measure = document.createElement('canvas').getContext('2d');
    this.index = new Map();
    const { nodes, links, centre } = this.diagram;
    const shapes = nodes.map(node => {
      const { person, x, y, angle } = node;
      this.index.set(person.id, node);
      node.years = lifeYears(person);
      const tint = Math.round((person.generation - 1) * 1.35);
      return `<g class="chart-person" tabindex="0" role="button" data-person="${person.id}" data-action="person" data-id="${person.id}"
          aria-label="${person.name}" aria-description="${node.years}, generation ${person.generation}" aria-pressed="false"
          style="--fill:color-mix(in srgb, ${person.branch.colour}, white ${tint}%);--deep:${person.branch.deep}">
        ${node.shape}<text transform="translate(${x} ${y}) rotate(${angle})"></text></g>`;
    });
    root.innerHTML = `<svg role="group" aria-label="People in the tree">
      <g class="chart-world">${links.map(link => link.markup).join('')}${shapes.join('')}${centre}</g>
      </svg><div class="chart-tooltip" aria-hidden="true" hidden></div>`;
    this.world = root.querySelector('.chart-world');
    this.hub = root.querySelector('.chart-hub text');
    this.hint = root.parentElement.querySelector('.chart-hint');
    this.tooltip = root.querySelector('.chart-tooltip');
    root.querySelectorAll('.chart-person').forEach((element, i) => {
      nodes[i].element = element;
      nodes[i].text = element.querySelector('text');
    });
    root.querySelectorAll('.chart-link').forEach((element, i) => { links[i].element = element; });
    this.gestures = new ViewGestures(root, () => this.camera, next => this.move(next), zoom => this.limit(zoom));
    this.bindEvents();
    this.resize();
    this.observer = new ResizeObserver(() => {
      if (root.clientWidth !== this.width || root.clientHeight !== this.height) this.resize();
    });
    this.observer.observe(root);
    document.fonts.ready.then(() => { if (root.isConnected) this.labels(); });
  }

  resize() {
    const width = this.width = this.root.clientWidth;
    const height = this.height = this.root.clientHeight;
    if (!width || !height) return;
    const d = this.diagram;
    const zoom = Math.min((width - 12) / d.width, (height - 12) / d.height, 1.55);
    this.start = { x: width / 2, y: height / 2 - (d.top + d.height / 2) * zoom, zoom };
    this.fit();
    if (this.selected) this.reveal(this.selected);
  }

  limit(zoom) {
    return Math.max(this.start.zoom * .75, Math.min(2.5, zoom));
  }

  fit() {
    this.move(this.start);
  }

  zoomBy(factor) {
    const { x, y, zoom } = this.camera;
    const next = this.limit(zoom * factor);
    const anchor = this.selected;
    const cx = anchor ? x + anchor.x * zoom : this.root.clientWidth / 2;
    const cy = anchor ? y + anchor.y * zoom : this.root.clientHeight / 2;
    this.move({ x: cx + (x - cx) * next / zoom, y: cy + (y - cy) * next / zoom, zoom: next });
  }

  move({ x, y, zoom }) {
    const { width, height, top } = this.diagram;
    const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
    x = clamp(x, 36 - width * zoom / 2, this.root.clientWidth - 36 + width * zoom / 2);
    y = clamp(y, 36 - (top + height) * zoom, this.root.clientHeight - 36 - top * zoom);
    this.camera = { x, y, zoom };
    this.world.setAttribute('transform', `translate(${x} ${y}) scale(${zoom})`);
    this.tooltip.hidden = true;
    const percent = Math.round(100 * zoom / this.start.zoom);
    if (this.output.value !== percent + '%') this.output.value = percent + '%';
    // Keep text decisions stable while panning and during small pinch movements.
    if (!this.labelZoom || Math.abs(Math.log(zoom / this.labelZoom)) > .08) this.labels();
  }

  labels() {
    const scale = this.labelZoom = this.camera.zoom;
    if (this.hub) {
      this.hub.textContent = scale < .29 ? 'All' : 'All families';
      this.hub.setAttribute('font-size', scale < .29 ? 68 : 31);
    }
    this.hint.hidden = scale >= .28;
    for (const { person, width, height, years, text } of this.diagram.nodes) {
      const available = (width - 8) * scale;
      const room = height * scale;
      if (available < 11 || room < 9.5) {
        text.replaceChildren();
        continue;
      }
      const [given, surname] = person.name.split(' ');
      const size = Math.min(20, Math.max(10.5, Math.sqrt(scale) * 18), room * .68, available * .57);
      this.measure.font = size + 'px "Instrument Serif", Georgia, serif';
      const fits = line => this.measure.measureText(line).width <= available;
      let lines;
      if (available < 25) lines = [given[0] + surname[0]];
      else if (available >= 50 && fits(person.name)) lines = [person.name];
      else if (fits(given) && fits(surname) && room > size * 2.7) lines = [given, surname];
      else if (fits(given)) lines = [given];
      else lines = [given[0] + surname[0]];
      const small = size * .68;
      this.measure.font = small + 'px "DM Sans", sans-serif';
      const date = small >= 8 && room >= size * (lines.length + 1.6) && fits(years);
      const start = .3 - (lines.length - 1) * .55 - (date ? .48 : 0);
      const spans = lines.map((line, i) => `<tspan x="0" y="${(start + i * 1.1) * size / scale}">${line}</tspan>`);
      if (date) spans.push(`<tspan class="chart-years" x="0" y="${(start + lines.length * 1.1) * size / scale}" font-size="${small / scale}">${years}</tspan>`);
      text.setAttribute('font-size', size / scale);
      text.innerHTML = spans.join('');
    }
  }

  select(person) {
    this.selected = person && this.index.get(person.id);
    this.tooltip.hidden = true;
    const close = new Set();
    if (person) {
      close.add(person);
      for (const relative of [...person.parents, ...person.children, person.partner]) close.add(relative);
      for (const parent of person.parents) for (const sibling of parent.children) close.add(sibling);
    }
    for (const node of this.diagram.nodes) {
      node.element.classList.toggle('is-dimmed', !!person && !close.has(node.person));
      node.element.setAttribute('aria-pressed', String(node.person === person));
    }
    for (const { element, members } of this.diagram.links) {
      element.classList.toggle('is-dimmed', !!person && !members.includes(person));
    }
    if (this.selected) this.reveal(this.selected);
  }

  reveal(node) {
    const { root, drawer, camera } = this;
    const { x, y, zoom } = camera;
    const stage = root.getBoundingClientRect();
    const left = x + node.x * zoom;
    const top = y + node.y * zoom;
    let cx = stage.width / 2;
    let cy = stage.height / 2;
    let halfWidth = cx;
    let halfHeight = cy;
    if (!drawer.hidden) {
      const side = getComputedStyle(drawer).getPropertyValue('--drawer-placement').trim() === 'side';
      drawer.classList.toggle('profile-left', side && left > cx);
      const box = drawer.getBoundingClientRect();
      if (!side) {
        cy = halfHeight = Math.min(stage.height, box.top - stage.top) / 2;
      } else if (left > cx) {
        halfWidth = (stage.right - box.right) / 2;
        cx = stage.width - halfWidth;
      } else {
        cx = halfWidth = (box.left - stage.left) / 2;
      }
    }
    // A search result may be far outside the panned area. Keep the camera
    // fixed whenever the selected label already fits in the unobscured space.
    const inside = Math.abs(left - cx) < halfWidth - 18 && Math.abs(top - cy) < halfHeight - 18;
    if (inside && (node.width * zoom >= 30 && node.height * zoom >= 14 || drawer.hidden)) return;
    const next = drawer.hidden ? zoom : Math.max(zoom, 62 / node.width, 18 / node.height);
    this.move({ x: cx - node.x * next, y: cy - node.y * next, zoom: next });
  }

  bindEvents() {
    const { root, tooltip } = this;
    const hide = () => { tooltip.hidden = true; };
    const preview = node => {
      if (!node || root.classList.contains('dragging')) return hide();
      const { x, y, zoom } = this.camera;
      tooltip.textContent = `${node.person.name} · ${node.years} · Gen ${node.person.generation}`;
      tooltip.hidden = false;
      const margin = tooltip.offsetWidth / 2 + 4;
      tooltip.style.left = Math.max(margin, Math.min(root.clientWidth - margin, x + node.x * zoom)) + 'px';
      tooltip.style.top = Math.max(tooltip.offsetHeight + 4, y + node.y * zoom - 18) + 'px';
    };
    root.addEventListener('pointerover', event => {
      if (event.pointerType === 'touch' || event.buttons) return;
      preview(this.index.get(event.target.closest('[data-person]')?.dataset.person));
    });
    root.addEventListener('pointerleave', hide);
    root.addEventListener('focusout', hide);
    root.addEventListener('focusin', event => {
      const node = this.index.get(event.target.dataset.person);
      if (!node || !event.target.matches(':focus-visible') || this.restoring) return;
      this.reveal(node);
      preview(node);
    });
    root.addEventListener('keydown', event => {
      if (event.key === 'Escape') hide();
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      event.target.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
  }

  restoreFocus(id) {
    this.restoring = true;
    this.index.get(id)?.element.focus({ preventScroll: true });
    this.restoring = false;
  }

  destroy() {
    this.observer.disconnect();
    this.gestures.destroy();
  }
}
