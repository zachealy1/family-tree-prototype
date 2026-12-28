class PlacesMap {
  static project([longitude, latitude]) {
    const angle = Math.max(-82, Math.min(82, latitude)) * Math.PI / 180;
    return [longitude, -Math.log(Math.tan(Math.PI / 4 + angle / 2)) * 180 / Math.PI];
  }

  static unproject(x, y) {
    return [x, (Math.PI / 2 - 2 * Math.atan(Math.exp(y * Math.PI / 180))) * 180 / Math.PI];
  }

  static worldBounds = {
    west: -180,
    east: 180,
    north: PlacesMap.project([0, 90])[1],
    south: PlacesMap.project([0, -60])[1], // Leave an ocean margin below Tierra del Fuego.
  };

  static paths(countries) {
    return countries.map(country => {
      const path = new Path2D();
      for (const [first, ...rest] of country.rings) {
        let lastX = first[0];
        path.moveTo(...PlacesMap.project(first));
        for (const point of rest) {
          const [x, y] = PlacesMap.project(point);
          lastX = x + 360 * Math.round((lastX - x) / 360);
          path.lineTo(lastX, y);
        }
        path.closePath();
      }
      return { name: country.name, path };
    });
  }

  static paint(context, frame, zoom) {
    const { width, height, scale, x, y, ratio } = frame;
    if (!PlacesMap.world) {
      PlacesMap.world = PlacesMap.paths(archiveWorld);
      PlacesMap.region = new Map(PlacesMap.paths(archiveMap.countries).map(country => [country.name, country.path]));
    }
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.fillStyle = '#e2eae9';
    context.fillRect(0, 0, width, height);
    context.setTransform(scale * ratio, 0, 0, scale * ratio, x * ratio, y * ratio);
    context.fillStyle = '#f8f7ee';
    context.strokeStyle = '#d4ddd5';
    context.lineWidth = 0.7 / scale;
    const copies = [0];
    if (-x / scale < -178) copies.push(-360);
    if ((width - x) / scale > 178) copies.push(360);
    for (const offset of copies) {
      context.save();
      context.translate(offset, 0);
      for (const country of PlacesMap.world) {
        const detail = zoom >= 8 ? PlacesMap.region.get(country.name) : null;
        const path = detail || country.path;
        context.fill(path, 'evenodd');
        context.stroke(path);
      }
      context.restore();
    }
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  constructor(root, camera, { places, regions }, selected, drawer) {
    this.root = root;
    this.camera = camera;
    this.places = places;
    this.regions = regions;
    this.selected = selected;
    this.drawer = drawer;
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.canvas = root.querySelector('canvas');
    this.context = this.canvas.getContext('2d');
    this.markers = new Map([...root.querySelectorAll('[data-map-pin]')].map(button => [button.dataset.mapPin, button]));
    this.gestures = new ViewGestures(root,
      point => this.gestureCamera(point), next => this.setCamera(next), zoom => this.limitZoom(zoom));
    this.resizeObserver = new ResizeObserver(entries => {
      if (entries.some(entry => entry.target === root)) this.resize();
      else this.updateDrawerBounds();
    });
    this.resizeObserver.observe(root);
    for (const element of drawer.elements) this.resizeObserver.observe(element);
    this.resize();
  }

  resize() {
    this.width = this.root.clientWidth;
    this.height = this.root.clientHeight;
    this.ratio = window.devicePixelRatio || 1;
    this.canvas.width = Math.round(this.width * this.ratio);
    this.canvas.height = Math.round(this.height * this.ratio);
    this.updateDrawerBounds();
  }

  updateDrawerBounds() {
    this.drawerBounds = this.drawer.visibleBounds();
    this.draw();
  }

  get baseScale() {
    return Math.min(this.width / 355, this.height / 182);
  }

  get minZoom() {
    const { baseScale, width, height } = this;
    const { west, east, north, south } = PlacesMap.worldBounds;
    const coverScale = Math.max(width / (east - west), height / (south - north));
    return baseScale ? Math.max(1, coverScale / baseScale) : 1;
  }

  getFrame(camera = this.camera) {
    const { width, height, ratio } = this;
    const { west, east, north, south } = PlacesMap.worldBounds;
    const [cameraX, cameraY] = PlacesMap.project(camera.coordinates);
    const zoom = Math.max(this.minZoom, camera.zoom);
    const scale = this.baseScale * zoom;
    const bounds = this.drawerBounds;
    const centreX = (bounds?.right ?? width) / 2;
    // The place name sits below the pin's anchor.
    const centreY = bounds && bounds.bottom < height ? (bounds.top + bounds.bottom) / 2 - 10 : height / 2;
    // Clamp the rendered viewport, including the centre shift from the place drawer.
    const x = Math.max(width - east * scale, Math.min(-west * scale, centreX - cameraX * scale));
    const y = Math.max(height - south * scale, Math.min(-north * scale, centreY - cameraY * scale));
    return { width, height, ratio, scale, zoom, centreX, centreY, x, y };
  }

  projectedCentre(frame, visibleFrame = frame) {
    return [(frame.centreX - visibleFrame.x) / frame.scale, (frame.centreY - visibleFrame.y) / frame.scale];
  }

  draw() {
    if (!this.width || !this.height) return;
    const { context: ctx, camera } = this;
    const frame = this.getFrame();
    PlacesMap.paint(ctx, frame, camera.zoom);
    const grouped = camera.zoom < 7;
    for (const region of this.regions) {
      this.positionMarker(`group-${region.id}`, region.coordinates, [0, 0], grouped, frame);
    }
    for (const place of this.places) {
      const offset = this.selected === place.id ? [0, 0] : place.offset;
      this.positionMarker(place.id, place.coordinates, offset, !grouped, frame);
    }
  }

  positionMarker(id, coordinates, offset, show, frame) {
    const marker = this.markers.get(id);
    const [x, y] = PlacesMap.project(coordinates);
    const anchorX = frame.x + x * frame.scale;
    const anchorY = frame.y + y * frame.scale;
    const [dx, dy] = this.markerOffset(offset, frame.zoom);
    const left = anchorX + dx;
    const top = anchorY + dy;
    marker.hidden = !show || left < 0 || left > frame.width || top < 0 || top > frame.height;
    marker.style.setProperty('--pin-x', `${left}px`);
    marker.style.setProperty('--pin-y', `${top}px`);
    if (marker.hidden || (left === anchorX && top === anchorY)) return;

    const ctx = this.context;
    ctx.beginPath();
    ctx.moveTo(anchorX, anchorY);
    ctx.lineTo(left, top);
    ctx.strokeStyle = '#a7b4a9';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }

  limitZoom(zoom) {
    return Math.max(this.minZoom, Math.min(24, zoom));
  }

  markerOffset([x, y], zoom) {
    const separation = Math.min(1, 13 / zoom);
    return [x * Math.min(this.width, 1050) / 100 * separation, y * Math.min(this.height, 650) / 100 * separation];
  }

  gestureCamera(point) {
    // Interrupt animations at the visible position. Some pins sit beside their
    // location, so zooming on one must account for its offset at both scales.
    this.stopMotion();
    const { x, y, zoom, centreX, centreY } = this.getFrame();
    let offset = [0, 0];
    if (point && zoom >= 7) {
      const rect = this.root.getBoundingClientRect();
      const target = document.elementFromPoint(rect.left + point.x, rect.top + point.y);
      const id = target?.closest('[data-action="place"]')?.dataset.mapPin;
      if (id && id !== this.selected) offset = this.places.find(place => place.id === id)?.offset ?? offset;
    }
    const [dx, dy] = this.markerOffset(offset, zoom);
    return { x: x + dx, y: y + dy, zoom, centreX, centreY, offset };
  }

  setCamera({ x, y, zoom, centreX, centreY, offset }) {
    const [dx, dy] = this.markerOffset(offset, zoom);
    const scale = this.baseScale * zoom;
    this.camera.coordinates = PlacesMap.unproject((centreX - x + dx) / scale, (centreY - y + dy) / scale);
    // Keep the zoom floor responsive if the viewport changes size later.
    this.camera.zoom = zoom === this.minZoom ? 1 : zoom;
    this.draw();
  }

  changeZoom(factor) {
    const frame = this.getFrame(this.destination || this.camera);
    const zoom = this.limitZoom(frame.zoom * factor);
    if (zoom === frame.zoom) return;
    const coordinates = PlacesMap.unproject(...this.projectedCentre(frame));
    this.moveTo({ coordinates, zoom: zoom === this.minZoom ? 1 : zoom }, { duration: 320 });
  }

  moveTo(destination, { duration = 620, previousFrame, onFinish } = {}) {
    this.stopMotion();
    const start = this.getFrame();
    const target = this.getFrame(destination);
    const startZoom = start.zoom;
    const targetZoom = target.zoom;
    // Preserve the visible map position if the place drawer shifted the viewport centre.
    const [startX, startY] = this.projectedCentre(start, previousFrame);
    const [targetX, targetY] = this.projectedCentre(target);
    const finish = () => {
      this.destination = null;
      Object.assign(this.camera, destination);
      this.draw();
      onFinish?.();
    };
    if (this.reducedMotion.matches || (startZoom === targetZoom && startX === targetX && startY === targetY)) {
      finish();
      return;
    }
    this.destination = destination;
    const startTime = performance.now();
    const step = now => {
      const progress = Math.max(0, Math.min(1, (now - startTime) / duration));
      if (progress === 1 || this.reducedMotion.matches) {
        this.motionFrame = null;
        finish();
        return;
      }
      const eased = progress ** 2 * (3 - 2 * progress);
      this.camera.zoom = startZoom * (targetZoom / startZoom) ** eased;
      this.camera.coordinates = PlacesMap.unproject(startX + (targetX - startX) * eased, startY + (targetY - startY) * eased);
      this.draw();
      this.motionFrame = requestAnimationFrame(step);
    };
    step(startTime);
  }

  stopMotion() {
    cancelAnimationFrame(this.motionFrame);
    this.motionFrame = null;
    this.destination = null;
  }

  destroy() {
    this.gestures.destroy();
    this.stopMotion();
    this.resizeObserver.disconnect();
  }
}
