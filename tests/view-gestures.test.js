// Run with node --test. Simulate the browser's input and animation frame boundaries.
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');

const source = readFileSync(require.resolve('../prototype/view-gestures.js'), 'utf8');

function stage() {
  const frames = new Set();
  const ViewGestures = vm.runInNewContext(source + '\nViewGestures', {
    AbortController,
    requestAnimationFrame(callback) { frames.add(callback); return callback; },
    cancelAnimationFrame(callback) { frames.delete(callback); },
  });
  const root = Object.assign(new EventTarget(), {
    classList: { add() {}, remove() {} },
    setPointerCapture() {},
    getBoundingClientRect: () => ({ left: 20, top: 70, width: 600, height: 400 }),
  });
  const draws = [];
  const gestures = new ViewGestures(root,
    () => draws.at(-1) ?? { x: 300, y: 200, zoom: 1 },
    camera => draws.push({ ...camera }),
    zoom => Math.max(0.65, Math.min(2, zoom)));
  const emit = (type, props) => root.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), props));
  return {
    gestures, draws, emit,
    pointer(type, pointerId, x, y) {
      emit('pointer' + type, { pointerId, button: 0, clientX: x + 20, clientY: y + 70 });
    },
    frame() {
      const pending = [...frames];
      frames.clear();
      for (const callback of pending) callback();
      return draws.at(-1);
    },
  };
}

test('pan and pinch compose around a local point with one draw per frame', () => {
  const { emit, frame, draws } = stage();
  assert.equal(emit('wheel', { deltaX: 20, deltaY: -10 }), false);
  const pinch = { clientX: 200, clientY: 180, deltaY: -100 * Math.log(1.25), ctrlKey: true };
  emit('wheel', pinch);
  emit('wheel', pinch);
  assert.equal(draws.length, 0);
  assert.deepEqual(frame(), { x: 336.25, y: 266.25, zoom: 1.5625 });
  assert.equal(draws.length, 1);
});

test('lifting one finger mid-frame keeps the pinch and continues the pan without a jump', () => {
  const { pointer, frame, emit, draws } = stage();
  pointer('down', 1, 100, 100);
  pointer('down', 2, 200, 100);
  pointer('move', 1, 110, 120);
  pointer('move', 2, 260, 120);
  pointer('up', 2, 260, 120);
  pointer('move', 1, 120, 125);
  assert.deepEqual(frame(), { x: 420, y: 275, zoom: 1.5 });
  pointer('cancel', 1, 0, 0);
  pointer('move', 1, 300, 400);
  frame();
  assert.equal(draws.length, 1);
  assert.equal(emit('click', { detail: 1 }), false);
  assert.equal(emit('click', { detail: 0 }), true);
  pointer('down', 3, 200, 200);
  pointer('up', 3, 201, 200);
  assert.equal(emit('click', { detail: 1 }), true);
});

test('a two-finger slide at the zoom limit does not shrink the chart', () => {
  const { pointer, frame } = stage();
  pointer('down', 1, 250, 200);
  pointer('down', 2, 350, 200);
  pointer('move', 1, 150, 200);
  pointer('move', 2, 450, 200);
  assert.deepEqual(frame(), { x: 300, y: 200, zoom: 2 });
  pointer('move', 2, 480, 200);
  pointer('move', 1, 180, 200);
  assert.deepEqual(frame(), { x: 330, y: 200, zoom: 2 });
  pointer('move', 2, 450, 200);
  assert.equal(frame().zoom, 1.8);
});

test('Safari scales are cumulative and destroying a view cancels queued input', () => {
  const { emit, frame, gestures, draws } = stage();
  const at = { clientX: 220, clientY: 170 };
  emit('gesturestart', at);
  emit('gesturechange', { ...at, scale: 1.25 });
  emit('gesturechange', { ...at, scale: 1.5 });
  emit('gestureend', at);
  assert.deepEqual(frame(), { x: 350, y: 250, zoom: 1.5 });
  emit('wheel', { deltaX: 2, deltaY: 3 });
  gestures.destroy();
  assert.equal(emit('wheel', { deltaX: 3, deltaY: 4 }), true);
  frame();
  assert.equal(draws.length, 1);
});
