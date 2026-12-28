class FamilyFan {
  constructor(root, data, view, onSelect, onHome, drawer, onZoom) {
    this.root = root;
    this.fanRings = data.fanRings;
    this.relativesOf = data.relativesOf;
    this.onZoom = onZoom;
    this.people = new Map(data.people.map(person => [person.id, person]));
    this.view = view;
    this.onSelect = onSelect;
    this.onHome = onHome;
    this.drawer = drawer;
    this.canvas = root.querySelector('canvas');
    this.targets = root.querySelector('.fan-targets');
    this.context = this.canvas.getContext('2d');
    this.buttons = new Map();
    this.slots = [];
    this.tooltip = document.createElement('div');
    this.tooltip.className = 'fan-tooltip';
    this.tooltip.hidden = true;
    this.tooltip.setAttribute('aria-hidden', 'true');
    root.append(this.tooltip);
    this.hint = document.createElement('p');
    this.hint.className = 'fan-hint';
    this.hint.textContent = 'Zoom in for names or tap a segment to open a profile.';
    root.append(this.hint);
    this.bindEvents();
    this.resizeObserver = new ResizeObserver(entries => {
      if (entries.some(entry => entry.target === root)) this.resize();
      else this.revealSelection();
    });
    this.resizeObserver.observe(root);
    this.resize();
    document.fonts.ready.then(() => { if (root.isConnected) this.draw(); });
  }

  resize() {
    const { clientWidth: width, clientHeight: height } = this.root;
    if (!width || !height) return;
    this.width = width;
    this.height = height;
    const ratio = window.devicePixelRatio || 1;
    this.canvas.width = Math.ceil(width * ratio);
    this.canvas.height = Math.ceil(height * ratio);
    this.slots = SoftFamilyFan.makeSlots(this.fanRings, this.people);
    const extents = SoftFamilyFan.extents(this.slots);
    const fanWidth = 2 * Math.max(-extents.left, extents.right);
    const fanHeight = extents.bottom - extents.top;
    const compact = width <= 700;
    this.extents = extents;
    const top = Math.min(this.drawer.header.offsetHeight, height * 0.3);
    // Leave the outermost segments clear of the branch controls in landscape.
    const key = this.root.parentElement.querySelector('.tree-key').getBoundingClientRect();
    const bottom = Math.min(height * 0.5, this.root.getBoundingClientRect().bottom - key.top + 8);
    this.scale = Math.min((width - (compact ? 22 : 52)) / fanWidth, (height - top - bottom) / fanHeight, 1.7);
    // Keep the hub centred even when the known branches extend farther on one side.
    const minY = top - extents.top * this.scale;
    const maxY = height - bottom - extents.bottom * this.scale;
    const idealY = compact ? minY + (maxY - minY) * 0.33 : height * 0.72;
    this.center = { x: width / 2, y: Math.max(minY, Math.min(idealY, maxY)) };
    this.hasHintSpace = compact && maxY - this.center.y > 64 && this.fanRings.length >= 10;
    this.root.parentElement.style.setProperty('--fan-bottom', `${this.center.y + extents.bottom * this.scale}px`);
    // Small screens need more magnification to reveal the narrowest names.
    const narrowest = Math.min(...this.slots.map(slot => slot.label?.height ?? Infinity));
    const shortest = Math.min(...this.slots.map(slot => slot.label.width));
    this.maxZoom = Math.max(6, 26 / (narrowest * this.scale), 136 / (shortest * this.scale));
    if (!this.buttons.size) this.makeButtons();
    this.revealSelection();
  }

  makeButtons() {
    for (const { person } of this.slots) {
      if (!person) continue;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'fan-person-target';
      button.setAttribute('aria-label', person.name);
      if (SoftFamilyFan.lifeYears(person)) {
        button.setAttribute('aria-description', SoftFamilyFan.lifeYears(person));
      }
      button.dataset.person = person.id;
      button.addEventListener('focus', () => {
        if (!button.matches(':focus-visible')) return;
        if (!this.restoring) {
          const box = button.getBoundingClientRect();
          const stage = this.root.getBoundingClientRect();
          if (box.right < stage.left || box.left > stage.right || box.bottom < stage.top || box.top > stage.bottom) {
            this.pan((stage.left + stage.right - box.left - box.right) / 2,
              (stage.top + stage.bottom - box.top - box.bottom) / 2);
          }
        }
        const rect = button.getBoundingClientRect();
        this.preview(person, rect.left + rect.width / 2, rect.top);
      });
      button.addEventListener('blur', () => this.preview(null));
      this.targets.append(button);
      this.buttons.set(person.id, button);
    }
    this.home = document.createElement('button');
    this.home.type = 'button';
    this.home.className = 'fan-home';
    this.home.setAttribute('aria-label', 'Show all families');
    this.targets.append(this.home);
  }

  draw() {
    const { context: ctx, canvas, width, height, view } = this;
    if (!this.slots.length) return;
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const { x, y } = this.origin();
    const zoom = this.scale * view.zoom;
    this.hint.hidden = !this.hasHintSpace || Boolean(view.selected || view.x || view.y || view.zoom !== 1);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(zoom, zoom);

    this.drawFamily(x, y, zoom);
    ctx.restore();
  }

  drawFamily(x, y, zoom) {
    const { context: ctx, view } = this;
    const showDates = view.zoom >= 0.85;
    for (const slot of this.slots) {
      const { person, label } = slot;
      const style = this.styles.get(person.id);
      SoftFamilyFan.drawBlock(ctx, slot, style, zoom, person.id === this.hovered);
      SoftFamilyFan.drawName(ctx, slot, zoom, style, showDates);
      const button = this.buttons.get(person.id);
      button.style.left = `${x + label.x * zoom}px`;
      button.style.top = `${y + label.y * zoom}px`;
      button.style.width = `${label.width * zoom}px`;
      button.style.height = `${Math.max(1, Math.min(32, label.height * zoom - 2))}px`;
      button.style.setProperty('--label-angle', `${label.angle}rad`);
      button.tabIndex = view.branch && view.branch !== slot.branch.id && !this.relatives.has(person.id) ? -1 : 0;
      button.setAttribute('aria-pressed', String(person.id === view.selected));
    }
    SoftFamilyFan.drawHub(ctx, zoom);
    this.positionHub(x, y, SoftFamilyFan.hubRadius * 2 * zoom);
  }

  highlightFamily() {
    const { selected, branch } = this.view;
    const person = this.people.get(selected);
    const members = person ? Object.values(this.relativesOf(person)).flat() : [];
    this.relatives = new Set(members.map(member => member.id));
    const next = new Map(this.slots.map(slot => {
      const style = SoftFamilyFan.appearance(slot, selected, this.relatives, branch);
      return [slot.person.id, style];
    }));
    const previous = this.styles;
    cancelAnimationFrame(this.fade);
    if (!previous || selected === this.lastSelected || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.styles = next;
      this.draw();
    } else {
      const start = performance.now();
      const animate = now => {
        const t = Math.min(1, Math.max(0, (now - start) / 160));
        const lerp = (a, b) => a + (b - a) * t;
        const mix = (a, b) => a === b ? b : `color-mix(in srgb, ${a}, ${b} ${t * 100}%)`;
        this.styles = t === 1 ? next : new Map([...next].map(([id, to]) => {
          const from = previous.get(id);
          return [id, {
            fill: mix(from.fill, to.fill), ink: mix(from.ink, to.ink),
            opacity: lerp(from.opacity, to.opacity),
            labelOpacity: lerp(from.labelOpacity, to.labelOpacity),
          }];
        }));
        this.draw();
        if (t < 1) this.fade = requestAnimationFrame(animate);
      };
      this.fade = requestAnimationFrame(animate);
    }
    this.lastSelected = selected;
    // Place the overlay opposite the selection without moving the camera.
    const label = this.slots.find(slot => slot.person === person)?.label;
    const drawer = this.drawer.elements[0];
    const labelX = label && this.origin().x + label.x * this.scale * this.view.zoom;
    const covered = label && labelX > this.width / 2 && labelX + 30 > this.width - drawer.offsetWidth - 24;
    drawer.classList.toggle('profile-left', Boolean(covered));
    const labelY = label && this.origin().y + label.y * this.scale * this.view.zoom;
    drawer.classList.toggle('profile-above', Boolean(label && this.width <= 700 && labelY > this.height * .55));
  }

  positionHub(x, y, size) {
    this.home.style.cssText = `left:${x}px;top:${y}px;width:${size}px;height:${size}px`;
  }

  revealSelection() {
    this.preview(null);
    this.highlightFamily();
  }

  origin() {
    return {
      x: this.center.x + this.view.x,
      y: this.center.y + this.view.y,
    };
  }

  point(event) {
    const bounds = this.root.getBoundingClientRect();
    return {
      x: (event.clientX - bounds.left) * this.width / bounds.width,
      y: (event.clientY - bounds.top) * this.height / bounds.height,
    };
  }

  personAt(point) {
    const zoom = this.scale * this.view.zoom;
    const origin = this.origin();
    const x = (point.x - origin.x) / zoom;
    const y = (point.y - origin.y) / zoom;
    const distance = Math.hypot(x, y);
    let angle = (Math.atan2(y, x) + Math.PI * 2) % (Math.PI * 2);
    if (angle < Math.PI / 2) angle += Math.PI * 2;
    return this.slots.find(slot => {
      const { inner, outer, start, end } = slot.block;
      return distance >= inner && distance <= outer && angle >= start && angle <= end;
    })?.person;
  }

  preview(person, x, y) {
    this.tooltip.hidden = !person;
    if (person) {
      const bounds = this.root.getBoundingClientRect();
      this.tooltip.textContent = [person.name, SoftFamilyFan.lifeYears(person), 'Gen ' + person.generation].filter(Boolean).join(' · ');
      const margin = this.tooltip.offsetWidth / 2 + 6;
      this.tooltip.style.left = `${Math.max(margin, Math.min(this.width - margin, x - bounds.left))}px`;
      this.tooltip.style.top = `${Math.max(this.tooltip.offsetHeight + 6, y - bounds.top - 12)}px`;
    }
    if (this.hovered !== person?.id) {
      this.hovered = person?.id;
      this.draw();
    }
  }

  pan(dx, dy) {
    const { view, width, height, center, extents } = this;
    const scale = this.scale * view.zoom;
    const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
    view.x = clamp(view.x + dx, 48 - center.x - extents.right * scale, width - 48 - center.x - extents.left * scale);
    view.y = clamp(view.y + dy, 90 - center.y - extents.bottom * scale, height - 90 - center.y - extents.top * scale);
    this.draw();
  }

  zoomAt(zoom, anchor = { x: this.width / 2, y: this.height / 2 }) {
    zoom = Math.max(0.65, Math.min(this.maxZoom, zoom));
    const origin = this.origin();
    const delta = 1 - zoom / this.view.zoom;
    this.view.zoom = zoom;
    this.pan((anchor.x - origin.x) * delta + (anchor.dx || 0), (anchor.y - origin.y) * delta + (anchor.dy || 0));
  }

  bindEvents() {
    const pointers = new Map();
    let releasePoint;
    const pinch = () => {
      const [a, b] = pointers.values();
      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.hypot(a.x - b.x, a.y - b.y) };
    };
    this.root.addEventListener('wheel', event => {
      event.preventDefault();
      this.preview(null);
      const units = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? this.height : 1;
      const delta = -event.deltaY * units * (event.ctrlKey ? 0.01 : 0.0015);
      const factor = Math.exp(Math.max(-0.25, Math.min(0.25, delta)));
      this.onZoom(this.view.zoom * factor, this.point(event));
    }, { passive: false });
    this.root.addEventListener('pointerdown', event => {
      if (event.button !== 0 || pointers.size >= 2) return;
      if (!pointers.size) this.wasDragged = false;
      releasePoint = null;
      pointers.set(event.pointerId, this.point(event));
      if (pointers.size > 1) this.wasDragged = true;
    });
    this.root.addEventListener('pointermove', event => {
      const previous = pointers.get(event.pointerId);
      if (previous) {
        const current = this.point(event);
        const dx = current.x - previous.x;
        const dy = current.y - previous.y;
        if (!this.wasDragged && Math.hypot(dx, dy) < 4) return;
        this.wasDragged = true;
        this.root.setPointerCapture(event.pointerId);
        this.root.classList.add('dragging');
        this.preview(null);
        const before = pointers.size === 2 && pinch();
        pointers.set(event.pointerId, current);
        if (before) {
          const after = pinch();
          if (before.distance > 0) this.onZoom(this.view.zoom * after.distance / before.distance, {
            x: before.x, y: before.y, dx: after.x - before.x, dy: after.y - before.y,
          });
        } else if (pointers.size === 1) this.pan(dx, dy);
        return;
      }
      if (event.pointerType === 'touch') return;
      const person = this.personAt(this.point(event));
      this.root.classList.toggle('pointing', Boolean(person));
      this.preview(person, event.clientX, event.clientY);
    });
    const end = event => {
      // Click coordinates can be rounded to whole pixels on high-density screens.
      if (event.type === 'pointerup') releasePoint = this.point(event);
      pointers.delete(event.pointerId);
      if (!pointers.size) this.root.classList.remove('dragging');
    };
    this.root.addEventListener('pointerup', end);
    this.root.addEventListener('pointercancel', end);
    this.root.addEventListener('pointerleave', event => {
      if (!this.root.hasPointerCapture(event.pointerId)) end(event);
      this.preview(null);
    });
    this.root.addEventListener('click', event => {
      if (this.wasDragged && event.detail) return;
      this.preview(null);
      if (event.target === this.home) {
        this.onHome();
        return;
      }
      const id = event.detail === 0 ? event.target.dataset.person : this.personAt(releasePoint || this.point(event))?.id;
      if (id) this.onSelect(id);
    });
  }

  destroy() {
    cancelAnimationFrame(this.fade);
    this.resizeObserver.disconnect();
  }
}
