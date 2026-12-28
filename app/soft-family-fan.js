const SoftFamilyFan = (() => {
  const hubRadius = 58;
  const fanAxis = 1.5 * Math.PI;
  const polar = (angle, distance) => [Math.cos(angle) * distance, Math.sin(angle) * distance];

  function makeSlots(rings, people) {
    if (!rings.length) return [];
    // The two inner generations are twice as deep as the outer generations.
    const unit = (438 - 66) / (rings.length + Math.min(2, rings.length));
    let radius = 66;
    return rings.flatMap(({ boundaries, names }, generation) => {
      const inner = radius;
      radius += unit * (generation < 2 ? 2 : 1);
      const outer = radius;
      const cuts = boundaries?.length === names.length + 1 ? boundaries :
        Array.from({ length: names.length + 1 }, (_, i) => -104 + 208 * i / names.length);
      return names.map(([id], index) => {
        const person = people.get(id);
        const start = fanAxis + cuts[index] * Math.PI / 180;
        const end = fanAxis + cuts[index + 1] * Math.PI / 180;
        const angle = (start + end) / 2;
        const distance = (inner + outer) / 2;
        const [x, y] = polar(angle, distance);
        const rotation = angle < fanAxis ? angle - Math.PI : angle - 2 * Math.PI;
        // The radial edges are closest together at the inside of the ring.
        const height = 2 * inner * Math.tan(Math.min((end - start) / 2, Math.PI / 2));
        return {
          person, branch: person.branch, generation,
          block: { start, end, inner, outer },
          label: { x, y, angle: rotation, width: outer - inner - 4, height },
        };
      });
    });
  }

  function extents(slots) {
    const limits = { left: -hubRadius, right: hubRadius, top: -hubRadius, bottom: hubRadius };
    const axes = [Math.PI, fanAxis, 2 * Math.PI];
    for (const { block: { start, end, outer } } of slots) {
      const angles = [start, ...axes.filter(axis => axis > start && axis < end), end];
      for (const angle of angles) {
        const [x, y] = polar(angle, outer);
        limits.left = Math.min(limits.left, x);
        limits.right = Math.max(limits.right, x);
        limits.top = Math.min(limits.top, y);
        limits.bottom = Math.max(limits.bottom, y);
      }
    }
    return limits;
  }

  function nameLines(person) {
    const names = person.chartName.split(' ');
    if (names.length === 1) return [person.chartName, ''];
    const surname = names.pop();
    return [names.join(' '), surname];
  }

  function lifeYears(person) {
    if (person.born && person.died) return `${person.born} – ${person.died}`;
    if (person.born) return `Born ${person.born}`;
    return person.died ? `Died ${person.died}` : '';
  }

  // Both the fan and the traditional tree use the person's row within their branch.
  function appearance({ person }, selected, relatives, branch) {
    const tint = Math.min(32, person.row * 1.35);
    const colour = `color-mix(in srgb, ${person.branch.colour}, white ${tint}%)`;
    const active = person.id === selected;
    const muted = selected ? !active && !relatives.has(person.id) : branch && branch !== person.branch.id;
    return {
      fill: active ? person.branch.deep : colour,
      ink: active ? '#ffffff' : '#23342c',
      opacity: muted ? 0.24 : 1,
      labelOpacity: muted ? 0.64 : 1,
    };
  }

  function drawBlock(ctx, { block }, style, scale, hovered) {
    ctx.globalAlpha = style.opacity;
    ctx.fillStyle = style.fill;
    band(ctx, block.start, block.end, block.inner, block.outer);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#fafaf5';
    ctx.lineWidth = 1 / scale;
    ctx.stroke();
    if (hovered) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.05)';
      ctx.fill();
    }
  }

  function measureLine(ctx, value, font, maxSize, minSize, available) {
    if (!value) return null;
    ctx.font = font(maxSize);
    const naturalWidth = ctx.measureText(value).width;
    const size = Math.min(maxSize, maxSize * available / naturalWidth);
    if (size < minSize) return null;
    ctx.font = font(size);
    const metrics = ctx.measureText(value);
    const { actualBoundingBoxAscent: ascent, actualBoundingBoxDescent: descent } = metrics;
    return { value, font: ctx.font, ascent, height: ascent + descent };
  }

  function drawName(ctx, slot, scale, style, showDates) {
    const { person, label, block, generation } = slot;
    // Measure in screen pixels so zoom can reveal a surname or date without stretching the text.
    const depth = (block.outer - block.inner) * scale;
    const room = Math.min(40, label.height * scale - 4, Math.max(12, depth));
    if (room < 10) return;
    // Inset the outer corners of the text box to clear the curved edge.
    const outer = block.outer * scale;
    const inset = outer - Math.sqrt(outer ** 2 - (room / 2) ** 2);
    const available = depth - Math.max(2, Math.min(12, depth * 0.1)) - 2 * inset;
    const serif = size => `${size}px "Instrument Serif", Georgia, serif`;
    const sans = size => `${size}px "DM Sans", system-ui, sans-serif`;
    const maxSize = Math.min(20, room, Math.max(12, (generation < 2 ? 15.2 : 13.3) * Math.sqrt(scale)));
    const given = person.chartName.split(' ')[0];
    const full = measureLine(ctx, person.chartName, serif, maxSize, 12, available);
    const initials = person.chartName.split(' ').map(part => part[0]).join('');
    const name = full || measureLine(ctx, given, serif, maxSize, 10, available)
      || measureLine(ctx, initials, serif, maxSize, 10, available);
    if (!name || name.height > room) return;
    // A readable name takes priority over a second line.
    const dateSize = Math.min(12, maxSize * 0.71);
    const gap = Math.min(4, maxSize * 0.19);
    const date = showDates && depth >= 32 && name.value !== initials && (
      measureLine(ctx, lifeYears(person), sans, dateSize, 9, available)
      || (person.born && measureLine(ctx, String(person.born), sans, dateSize, 9, available))
    );
    const years = date && name.height + gap + date.height <= room ? date : null;
    const height = name.height + (years ? gap + years.height : 0);

    ctx.save();
    ctx.translate(label.x, label.y);
    ctx.rotate(label.angle);
    ctx.scale(1 / scale, 1 / scale);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.globalAlpha = style.labelOpacity;
    ctx.fillStyle = style.ink;
    ctx.font = name.font;
    ctx.fillText(name.value, 0, name.ascent - height / 2);
    if (years) {
      ctx.globalAlpha *= 0.92;
      ctx.font = years.font;
      ctx.fillText(years.value, 0, name.height + gap + years.ascent - height / 2);
    }
    ctx.restore();
  }

  function band(ctx, start, end, inner, outer) {
    ctx.beginPath();
    ctx.arc(0, 0, outer, start, end);
    ctx.arc(0, 0, inner, end, start, true);
    ctx.closePath();
    ctx.fill();
  }

  function drawHub(ctx, scale) {
    ctx.beginPath();
    ctx.arc(0, 0, hubRadius, 0, Math.PI * 2);
    ctx.fillStyle = '#fffffc';
    ctx.fill();
    ctx.strokeStyle = '#d3dacf';
    ctx.lineWidth = 0.7;
    ctx.stroke();
    ctx.fillStyle = '#2f493b';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `${Math.min(25, Math.max(17.6, 11 / scale))}px "Instrument Serif", Georgia, serif`;
    ctx.fillText('All families', 0, 0, hubRadius * 1.8);
  }

  return { hubRadius, makeSlots, extents, nameLines, lifeYears, appearance, drawName, drawBlock, drawHub };
})();
