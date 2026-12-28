// A camera is the screen position of the view's origin (in CSS pixels) and its zoom.
// Each view converts that position to its own coordinates and enforces its pan limits.
class ViewGestures {
  constructor(root, readCamera, applyCamera, limitZoom, verticalZoom = zoom => zoom) {
    this.root = root;
    this.readCamera = readCamera;
    this.applyCamera = applyCamera;
    this.limitZoom = limitZoom;
    this.verticalZoom = verticalZoom;
    this.pointers = new Map();
    this.listeners = new AbortController();
    const listen = (type, handler, options) => root.addEventListener(type, handler, {
      signal: this.listeners.signal, ...options,
    });

    listen('pointerdown', event => this.startPointer(event));
    listen('pointermove', event => this.movePointer(event));
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      listen(type, event => this.endPointer(event));
    }
    // A drag can start over a name or pin. Leave taps and keyboard activation alone.
    listen('click', event => {
      if (this.suppressClick && event.detail) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    }, { capture: true });
    listen('wheel', event => this.wheel(event), { passive: false });

    // Safari delivers trackpad pinches as cumulative gesture scales. On touchscreens
    // the two pointers already give us both scale and movement.
    listen('gesturestart', event => {
      event.preventDefault();
      if (!this.pointers.size) this.gestureScale = 1;
    }, { passive: false });
    listen('gesturechange', event => {
      event.preventDefault();
      if (this.pointers.size || !this.gestureScale || !(event.scale > 0)) return;
      const point = this.point(event);
      this.transform(point, point, event.scale / this.gestureScale);
      this.gestureScale = event.scale;
    }, { passive: false });
    listen('gestureend', event => {
      event.preventDefault();
      this.gestureScale = null;
    }, { passive: false });
  }

  point(event) {
    const bounds = this.root.getBoundingClientRect();
    if (!Number.isFinite(event.clientX) || !Number.isFinite(event.clientY)) {
      return { x: bounds.width / 2, y: bounds.height / 2 };
    }
    return { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
  }

  wheel(event) {
    event.preventDefault();
    if (this.pointers.size) return;
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? this.root.clientHeight : 1;
    if (event.ctrlKey) {
      if (this.gestureScale) return;
      const point = this.point(event);
      const pixels = Math.max(-40, Math.min(40, event.deltaY * unit));
      this.transform(point, point, Math.exp(-pixels / 100));
    } else {
      this.transform({ x: 0, y: 0 }, { x: -event.deltaX * unit, y: -event.deltaY * unit }, 1);
    }
  }

  startPointer(event) {
    if (event.button !== 0 || this.pointers.size === 2) return;
    if (!this.pointers.size) this.suppressClick = false;
    this.gestureScale = null;
    this.collectMovement();
    this.pointers.set(event.pointerId, this.point(event));
    // Capture on the original target so an unmoved press still clicks its button.
    event.target.setPointerCapture(event.pointerId);
    this.previous = this.sample();
    if (this.pointers.size === 2) this.startDrag();
  }

  startDrag() {
    this.suppressClick = true;
    this.root.classList.add('dragging');
  }

  movePointer(event) {
    if (!this.pointers.has(event.pointerId)) return;
    const point = this.point(event);
    this.pointers.set(event.pointerId, point);
    if (!this.suppressClick) {
      if (Math.hypot(point.x - this.previous.x, point.y - this.previous.y) < 4) return;
      this.startDrag();
    }
    this.schedule();
  }

  endPointer(event) {
    if (!this.pointers.has(event.pointerId)) return;
    if (event.type === 'pointerup') this.movePointer(event);
    // Commit the last two-finger movement before rebasing on the remaining finger.
    this.collectMovement();
    this.pointers.delete(event.pointerId);
    if (this.pointers.size) this.previous = this.sample();
    else this.root.classList.remove('dragging');
  }

  sample() {
    const [a, b] = this.pointers.values();
    if (!b) return a;
    return {
      x: (a.x + b.x) / 2, y: (a.y + b.y) / 2,
      distance: Math.hypot(a.x - b.x, a.y - b.y),
    };
  }

  collectMovement() {
    if (!this.pointers.size || !this.suppressClick) return;
    const from = this.previous;
    const to = this.sample();
    const factor = from.distance && to.distance ? to.distance / from.distance : 1;
    this.transform(from, to, factor);
    this.previous = to;
  }

  transform(from, to, factor) {
    if (from.x === to.x && from.y === to.y && factor === 1) return;
    const camera = this.pending || this.readCamera(factor === 1 ? null : from);
    const zoom = this.limitZoom(camera.zoom * factor);
    const scale = zoom / camera.zoom;
    // Use the actual scale after clamping so reversing at a zoom limit doesn't drift.
    this.pending = {
      ...camera,
      x: to.x + (camera.x - from.x) * scale,
      y: to.y + (camera.y - from.y) * this.verticalZoom(zoom) / this.verticalZoom(camera.zoom),
      zoom,
    };
    this.schedule();
  }

  schedule() {
    if (this.frame) return;
    this.frame = requestAnimationFrame(() => {
      // Sample both pointers together, even when their move events arrive separately.
      this.collectMovement();
      if (this.pending) this.applyCamera(this.pending);
      this.pending = null;
      this.frame = null;
    });
  }

  destroy() {
    this.listeners.abort();
    cancelAnimationFrame(this.frame);
  }
}

// Tab navigation needs to bring clipped buttons into view without scrolling the page.
function keepChartButtonVisible(chart, button) {
  if (!button) return;
  const bounds = chart.root.getBoundingClientRect();
  const card = button.getBoundingClientRect();
  const dx = Math.max(0, bounds.left + 4 - card.left) + Math.min(0, bounds.right - 4 - card.right);
  const dy = Math.max(0, bounds.top + 4 - card.top) + Math.min(0, bounds.bottom - 4 - card.bottom);
  if (!dx && !dy) return;
  const { x, y } = chart.origin();
  chart.setCamera({ x: x + dx, y: y + dy, zoom: chart.view.zoom });
}
