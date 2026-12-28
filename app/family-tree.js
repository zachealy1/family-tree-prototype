class FamilyTree {
  constructor(root, data, view, drawer, onZoom) {
    this.root = root;
    this.view = view;
    this.onZoom = onZoom;
    this.drawer = drawer.elements[0];
    this.people = new Map(data.people.map(person => [person.id, person]));
    this.relativesOf = data.relativesOf;
    this.buttons = new Map();
    this.connections = [];
    this.world = document.createElement('div');
    this.world.className = 'flow-world';
    root.append(this.world);
    this.tooltip = document.createElement('div');
    this.tooltip.className = 'fan-tooltip';
    this.tooltip.hidden = true;
    this.tooltip.setAttribute('aria-hidden', 'true');
    root.append(this.tooltip);
    const rows = [...data.fanRings].reverse().map(({ names, flowBefore = [] }) => names
      .map(([id, column, narrow = column]) => ({
        person: this.people.get(id), column, narrow, before: flowBefore.includes(id),
      }))
      .sort((a, b) => Number(b.before) - Number(a.before) || a.column - b.column));
    this.diagram = this.makeDiagram(rows, data.partnerLinks);
    document.fonts.ready.then(() => { if (root.isConnected) this.resize(); });
    this.draw();
    this.resize();
    this.resizeObserver = new ResizeObserver(() => {
      cancelAnimationFrame(this.resizeFrame);
      this.resizeFrame = requestAnimationFrame(() => this.resize());
    });
    this.resizeObserver.observe(root, { box: 'border-box' });
  }

  makeDiagram(rows, partnerLinks) {
    const diagram = document.createElement('div');
    diagram.className = 'flow-diagram';
    const links = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    links.setAttribute('class', 'flow-links');
    links.setAttribute('aria-hidden', 'true');
    diagram.append(links);

    const nodes = new Map(rows.flat().map(node => [node.person.id, node]));
    const key = ids => [...ids].sort().join(' ');
    const partners = new Map(partnerLinks.map(ids => [key(ids), ids.map(id => nodes.get(id))]));
    const households = new Map();
    for (const node of nodes.values()) {
      node.button = this.makePersonButton(node.person);
      diagram.append(node.button);
      this.buttons.set(node.person.id, node.button);
      const parents = node.person.parents.filter(id => nodes.has(id));
      if (!parents.length) continue;
      const household = key(parents);
      if (!households.has(household)) households.set(household, { parents, children: [] });
      households.get(household).children.push(node.person.id);
    }

    for (const [household, { parents, children }] of households) {
      this.addConnection(links, 'parent', [...parents, ...children], {
        parents: parents.map(id => nodes.get(id)),
        children: children.map(id => nodes.get(id)),
        pair: partners.get(household),
      });
    }
    for (const ids of partnerLinks) {
      this.addConnection(links, 'partner', ids, { pair: partners.get(key(ids)) });
    }

    this.world.append(diagram);
    return { diagram, rows };
  }

  makePersonButton(person) {
    const button = document.createElement('button');
    button.className = 'flow-person';
    button.type = 'button';
    button.dataset.action = 'person';
    button.dataset.id = person.id;
    button.dataset.person = person.id;
    button.setAttribute('aria-label', person.name);
    const [given, surname] = SoftFamilyFan.nameLines(person);
    button.dataset.initials = given[0] + (surname[0] || '');
    const label = document.createElement('span');
    const last = document.createElement('span');
    last.className = 'flow-surname';
    last.textContent = surname;
    label.append(given, ' ', last);
    button.append(label);
    const years = SoftFamilyFan.lifeYears(person);
    if (years) {
      const date = document.createElement('small');
      date.textContent = years;
      if (person.born && person.died) date.className = 'flow-lifespan';
      button.append(date);
    }
    button.setAttribute('aria-description', [person.branch.name + ' branch', years].filter(Boolean).join(', '));
    button.addEventListener('pointerenter', event => {
      if (event.pointerType !== 'touch' && !event.buttons) this.showName(button);
    });
    button.addEventListener('focus', () => {
      if (button.matches(':focus-visible')) this.showName(button);
    });
    const hide = () => { this.tooltip.hidden = true; };
    button.addEventListener('pointerleave', hide);
    button.addEventListener('blur', hide);
    button.addEventListener('keydown', event => { if (event.key === 'Escape') hide(); });
    return button;
  }

  showName(button) {
    const { root, tooltip } = this;
    const stage = root.getBoundingClientRect();
    const rect = button.getBoundingClientRect();
    tooltip.textContent = [button.getAttribute('aria-label'), button.querySelector('small')?.textContent].filter(Boolean).join(' · ');
    tooltip.hidden = false;
    const margin = tooltip.offsetWidth / 2;
    const x = rect.left + rect.width / 2 - stage.left;
    const above = rect.top - stage.top - 8;
    const below = rect.bottom - stage.top + 8 + tooltip.offsetHeight;
    tooltip.style.left = `${Math.max(margin, Math.min(stage.width - margin, x))}px`;
    tooltip.style.top = `${above >= tooltip.offsetHeight ? above : Math.min(stage.height, below)}px`;
  }

  addConnection(svg, kind, ids, members) {
    const group = document.createElementNS(svg.namespaceURI, 'g');
    group.setAttribute('class', `flow-${kind}`);
    const path = document.createElementNS(svg.namespaceURI, 'path');
    group.append(path);
    let marker;
    if (kind === 'partner' || members.children.length > 1) {
      marker = document.createElementNS(svg.namespaceURI, 'circle');
      group.append(marker);
    }
    svg.append(group);
    this.connections.push({ ids, group, path, marker, ...members });
  }

  // Join partners at the centre of the visible gap, even when their names differ in width.
  static partnerCentre([a, b]) {
    const [left, right] = a.x < b.x ? [a, b] : [b, a];
    return (left.x + left.width / 2 + right.x - right.width / 2) / 2;
  }

  positionLinks(height, compact) {
    for (const { path, marker, pair, parents, children } of this.connections) {
      const centre = pair && FamilyTree.partnerCentre(pair);
      if (!children) {
        const [a, b] = pair;
        path.setAttribute('d', `M${a.x} ${a.y}H${b.x}`);
        marker.setAttribute('cx', centre);
        marker.setAttribute('cy', a.y);
        marker.setAttribute('r', compact ? 2.4 : 3.5);
        continue;
      }
      const starts = pair ? [{ x: centre, y: parents[0].y }] : parents;
      const rail = (starts[0].y + children[0].y) / 2;
      // Extend a household's rail without moving the original bends.
      const first = children.findIndex(node => !node.before);
      const main = first > 0 ? children.slice(first) : children;
      const columns = [...starts, ...main].map(node => node.x);
      const left = Math.min(...columns);
      const right = Math.max(...columns);
      const radius = Math.min(compact ? 6 : 10, (right - left) / 2, children[0].y - height / 2 - rail);
      const stem = ({ x, y }) => {
        const turn = x === left ? radius : x === right ? -radius : 0;
        if (!turn) return `M${x} ${y}V${rail}`;
        return `M${x} ${y}V${rail + Math.sign(y - rail) * radius}Q${x} ${rail} ${x + turn} ${rail}`;
      };
      const bar = `M${left + radius} ${rail}H${right - radius}`;
      let route = [...starts, ...main].map(stem).join('') + bar;
      if (first > 0) {
        route += children.slice(0, first).map(stem).join('');
        route += `M${children[0].x} ${rail}H${left + radius}`;
      }
      path.setAttribute('d', route);
      if (marker) {
        marker.setAttribute('cx', starts[0].x);
        marker.setAttribute('cy', rail);
        marker.setAttribute('r', compact ? 1.8 : 2.3);
      }
    }
  }

  draw() {
    const { selected, branch } = this.view;
    const person = this.people.get(selected);
    const relatives = person ? Object.values(this.relativesOf(person)).flat() : [];
    const nearby = new Set(relatives.map(relative => relative.id));
    for (const { ids, group, children } of this.connections) {
      const active = ids.includes(selected) || (!children && ids.every(id => person?.parents.includes(id)));
      const inBranch = !branch || ids.some(id => this.people.get(id).branch.id === branch);
      group.classList.toggle('is-highlighted', active);
      group.classList.toggle('is-dimmed', selected ? !active : !inBranch);
    }
    for (const [id, button] of this.buttons) {
      const member = this.people.get(id);
      const inBranch = !branch || member.branch.id === branch;
      const style = SoftFamilyFan.appearance({ person: member }, selected, nearby, branch);
      button.style.setProperty('--person-fill', style.fill);
      button.style.setProperty('--person-ink', style.ink);
      button.classList.toggle('is-dimmed', style.opacity < 1);
      button.setAttribute('aria-pressed', String(id === selected));
      button.tabIndex = inBranch || nearby.has(id) ? 0 : -1;
    }
  }

  // Keep the saved columns wherever possible. Make room for wider labels in both
  // directions so the last name in a row can never be pushed off the right edge.
  static placeRow(row, width, compact, gap) {
    let edge = 0;
    for (const node of row) {
      if (node.before) continue;
      const column = compact ? node.narrow : node.column;
      node.x = Math.max(column * width / 1000, edge + node.width / 2);
      edge = node.x + node.width / 2 + gap;
    }
    edge = width;
    for (let i = row.length - 1; i >= 0; i--) {
      const node = row[i];
      const last = edge - node.width / 2;
      node.x = node.before ? last : Math.min(node.x, last);
      edge = node.x - node.width / 2 - gap;
    }
  }

  resize() {
    const { root, view, world } = this;
    const available = root.clientHeight;
    const width = Math.min(root.clientWidth - 4, 1020);
    const compact = width < 700;
    const small = (width < 335 || available < 404);
    const height = small ? 44 : 56;
    const font = compact ? Math.min(16, Math.max(12.7, width / 25)) : Math.min(20, width / 50);
    world.classList.toggle('is-compact', compact);
    world.classList.toggle('is-small', small);
    world.classList.remove('is-condensed');
    this.compression = null;
    world.style.setProperty('--flow-font', `${font}px`);
    world.style.setProperty('--person-height', `${height}px`);
    world.style.setProperty('--flow-width', `${width}px`);
    const gap = compact ? 8 : 16;
    this.width = width;
    this.leftOverflow = 0;
    const { diagram, rows } = this.diagram;
    world.style.setProperty('--person-width', `${width * (compact ? 0.16 : 0.145)}px`);
    // Read all intrinsic widths together, before writing new positions.
    for (const row of rows) {
      for (const node of row) node.width = node.button.offsetWidth;
      // Leading cards use the space left of the saved chart, keeping its centre fixed.
      const required = row.reduce((sum, node) => node.before ? sum : sum + node.width + gap, -gap);
      this.width = Math.max(this.width, required);
    }
    world.style.setProperty('--flow-width', `${this.width}px`);
    const intervals = Math.max(1, rows.length - 1);
    const minPitch = height + (small ? 8 : 12);
    const padding = Math.min(56, Math.max(8, available - height - intervals * minPitch));
    const pitch = Math.max(minPitch, Math.min(compact ? 94 : 98, (available - height - padding) / intervals));
    const diagramHeight = (rows.length - 1) * pitch + height + 12;
    diagram.style.height = `${diagramHeight}px`;
    const links = diagram.querySelector('svg');
    links.setAttribute('viewBox', `0 0 ${this.width} ${diagramHeight}`);
    links.setAttribute('preserveAspectRatio', 'none');
    for (const [index, row] of rows.entries()) {
      FamilyTree.placeRow(row, this.width, compact, gap);
      for (const node of row) {
        if (node.before) this.leftOverflow = Math.max(this.leftOverflow, node.width / 2 - node.x);
        node.y = height / 2 + 6 + index * pitch;
        node.button.style.setProperty('--person-x', `${node.x / this.width * 100}%`);
        node.button.style.setProperty('--person-y', `${node.y}px`);
      }
    }
    this.positionLinks(height, compact);
    this.height = world.offsetHeight;
    this.center = { x: root.clientWidth / 2, y: available / 2 };
    view.y ??= 0;
    // The leading cards extend to the left of the world's transform origin.
    const fitHeight = Math.max(1, available - 16) / this.height;
    this.fitZoom = Math.min(1, fitHeight, Math.max(1, root.clientWidth - 16) / (this.width + this.leftOverflow));
    this.minRowZoom = Math.min(0.75, fitHeight);
    this.minZoom = Math.min(0.65, this.fitZoom);
    if (view.fitted || view.zoom < this.minZoom) this.fit();
    else this.setCamera({ ...this.origin(), zoom: view.zoom });
    this.positionDrawer();
  }

  origin() {
    return { x: this.center.x + this.view.x, y: this.center.y + this.view.y };
  }

  limitZoom(zoom) {
    return Math.max(this.minZoom, Math.min(2, zoom));
  }

  rowZoom(zoom) {
    return Math.max(this.minRowZoom, zoom);
  }

  // At overview scale, keep the generations apart and shrink only crowded cards.
  // The SVG and the card centres both use fractions of the same diagram width.
  compressRows(factor) {
    if (this.compression === factor) return;
    this.compression = factor;
    this.world.style.setProperty('--flow-width', `${this.width * factor}px`);
    this.world.classList.toggle('is-condensed', factor < 1);
    if (factor === 1) return;
    for (const row of this.diagram.rows) {
      for (const [i, node] of row.entries()) {
        const left = i ? FamilyTree.partnerCentre([row[i - 1], node]) : -this.leftOverflow;
        const right = row[i + 1] ? FamilyTree.partnerCentre([node, row[i + 1]]) : this.width;
        const room = 2 * Math.min(node.x - left, right - node.x) * factor;
        const marker = room < node.width + 2;
        node.button.classList.toggle('is-marker', marker);
        if (marker) {
          const width = node.width * factor;
          node.button.style.setProperty('--marker-width', `${width}px`);
          node.button.classList.toggle('has-initials', width >= 36);
        }
      }
    }
  }

  fit() {
    this.setCamera({ ...this.center, zoom: this.fitZoom }, true);
  }

  zoomAtCenter(value) {
    if (value <= this.fitZoom + Number.EPSILON && this.fitZoom === this.minZoom) return this.fit();
    const zoom = this.limitZoom(value);
    const factor = zoom / this.view.zoom;
    this.setCamera({
      x: this.center.x + this.view.x * factor,
      y: this.center.y + this.view.y * this.rowZoom(zoom) / this.rowZoom(this.view.zoom),
      zoom,
    });
  }

  setCamera({ x, y, zoom }, fit = false) {
    if (this.tooltip) this.tooltip.hidden = true;
    const { center, view, width, height } = this;
    // Zooming all the way out also brings back branches lost during a pan.
    if (fit || (zoom <= this.fitZoom && zoom < view.zoom)) {
      x = center.x + this.leftOverflow * zoom / 2;
      y = center.y;
    }
    view.fitted = zoom === this.fitZoom && x === center.x + this.leftOverflow * zoom / 2 && y === center.y;
    // Keep at least half of the smaller of the diagram and viewport on each axis.
    const limitX = Math.max(center.x, width * zoom / 2);
    const rowZoom = this.rowZoom(zoom);
    const limitY = Math.max(center.y, height * rowZoom / 2);
    view.x = Math.max(-limitX, Math.min(limitX + this.leftOverflow * zoom, x - center.x));
    view.y = Math.max(-limitY, Math.min(limitY, y - center.y));
    view.zoom = zoom;
    const origin = this.origin();
    this.compressRows(zoom / rowZoom);
    this.world.style.transform = `translate(${origin.x - width * this.compression / 2}px, ${origin.y - height / 2}px) scale(${rowZoom})`;
    this.onZoom();
  }

  // The profile is an overlay. Only its placement depends on the selection.
  positionDrawer() {
    const { drawer, root, view } = this;
    const button = this.buttons.get(view.selected);
    if (drawer.hidden || !button) return;
    const stage = root.getBoundingClientRect();
    const card = button.getBoundingClientRect();
    drawer.classList.remove('profile-above');
    const sheet = getComputedStyle(drawer).getPropertyValue('--drawer-placement').trim() === 'bottom';
    if (sheet) {
      const below = drawer.getBoundingClientRect().bottom - card.bottom - 8;
      const above = card.top - stage.top - 8;
      const useTop = below < 220 && above > below;
      drawer.classList.toggle('profile-above', useTop);
      drawer.style.setProperty('--profile-space', `${useTop ? above : below}px`);
    } else {
      const onRight = card.left + card.width / 2 > stage.left + stage.width / 2;
      drawer.classList.toggle('profile-left', onRight && card.right + 12 > stage.right - drawer.offsetWidth);
    }
  }

  revealSelection() {
    if (this.tooltip) this.tooltip.hidden = true;
    this.draw();
    this.positionDrawer();
  }

  destroy() {
    this.resizeObserver.disconnect();
    cancelAnimationFrame(this.resizeFrame);
  }
}
