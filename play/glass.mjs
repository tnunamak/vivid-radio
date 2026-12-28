// For the tests: a page of a new game without a browser. Its elements, its brush and its graphics
// card are stand-ins. Every order is taken and nothing is drawn, and a question gets the answer a
// good phone would give. So the real page runs, and a touch goes the way it goes on a phone.
import { registerHooks } from "node:module";

const nothing = () => {}, seconds = 1000 / 60;
// Only a server knows this address. A picture drawn with three.js asks for it there.
registerHooks({ resolve: (name, context, next) => name === "/vendor/three-160.module.js" ? next("three", { ...context, parentURL: import.meta.url }) : next(name, context) });

// Whatever is asked for the first time is made up once and kept, so that it costs nothing after that.
const madeUp = (known, make) => Object.setPrototypeOf(known, new Proxy(Object.getPrototypeOf(known), { get(_, name, it) { if (typeof name === "symbol" || name === "then") return undefined; const value = make(name); Object.defineProperty(it, name, { value, writable: true, configurable: true }); return value; } }));

function brushFor(canvas) {
  const gradient = { addColorStop: nothing };
  return madeUp({ canvas, createLinearGradient: () => gradient, createRadialGradient: () => gradient, createConicGradient: () => gradient, createPattern: () => ({ setTransform: nothing }), measureText: () => ({ width: 10, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 }), getImageData: (x, y, width, height) => image(width, height), createImageData: image, getLineDash: () => [], isPointInPath: () => false }, () => nothing);
}
const image = (width, height) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) });

// The numbers of WebGL. They only have to differ, with room after each for TEXTURE0 + 7.
const numbers = new Map(), names = new Map(), number = name => { if (!numbers.has(name)) { const n = 4096 + numbers.size * 64; numbers.set(name, n); names.set(n, name); } return numbers.get(name); };
for (const [name, n] of Object.entries({ ZERO: 0, NONE: 0, NO_ERROR: 0, POINTS: 0, FALSE: 0, ONE: 1, TRUE: 1, TRIANGLES: 4, INVALID_INDEX: 4294967295, DEPTH_BUFFER_BIT: 256, STENCIL_BUFFER_BIT: 1024, COLOR_BUFFER_BIT: 16384, BYTE: 5120, UNSIGNED_BYTE: 5121, SHORT: 5122, UNSIGNED_SHORT: 5123, INT: 5124, UNSIGNED_INT: 5125, FLOAT: 5126, HALF_FLOAT: 5131 })) numbers.set(name, n);
const LIMITS = { VERSION: "WebGL 2.0", SHADING_LANGUAGE_VERSION: "WebGL GLSL ES 3.00", VENDOR: "Nobody", RENDERER: "Nothing", MAX_VIEWPORT_DIMS: new Int32Array([4096, 4096]), ALIASED_LINE_WIDTH_RANGE: new Float32Array([1, 1]), ALIASED_POINT_SIZE_RANGE: new Float32Array([1, 512]), MAX_SAMPLES: 4, SAMPLES: 4, MAX_VARYING_VECTORS: 15, MAX_DRAW_BUFFERS: 8, MAX_COLOR_ATTACHMENTS: 8, MAX_TEXTURE_IMAGE_UNITS: 16, MAX_VERTEX_TEXTURE_IMAGE_UNITS: 16, MAX_COMBINED_TEXTURE_IMAGE_UNITS: 32, MAX_VERTEX_ATTRIBS: 16, MAX_VERTEX_UNIFORM_VECTORS: 256, MAX_FRAGMENT_UNIFORM_VECTORS: 224 };
const EXTENSIONS = /^(EXT_color_buffer_(half_)?float|OES_texture_(half_)?float_linear|EXT_float_blend)$/;
class WebGL2RenderingContext {
  constructor(canvas, wishes) {
    const box = () => new Int32Array([0, 0, canvas.width, canvas.height]), object = name => () => ({ name }), wants = { alpha: true, depth: true, stencil: false, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: false, ...wishes };
    Object.assign(this, {
      canvas, drawingBufferColorSpace: "srgb", isContextLost: () => false, getError: () => 0, getContextAttributes: () => wants,
      getParameter: n => { const name = names.get(n) ?? ""; return name in LIMITS ? LIMITS[name] : /VIEWPORT|SCISSOR_BOX/.test(name) ? box() : name.startsWith("MAX_") ? 4096 : name.endsWith("_BINDING") || name === "CURRENT_PROGRAM" ? null : 0; },
      getShaderPrecisionFormat: () => ({ rangeMin: 127, rangeMax: 127, precision: 23 }), getSupportedExtensions: () => [], getExtension: name => EXTENSIONS.test(name) ? {} : null,
      getShaderParameter: () => true, getProgramParameter: (_, n) => /^ACTIVE_|^ATTACHED_|^TRANSFORM_FEEDBACK_V/.test(names.get(n)) ? 0 : true, getShaderInfoLog: () => "", getProgramInfoLog: () => "", getShaderSource: () => "",
      getUniformLocation: (_, name) => ({ name }), getAttribLocation: () => 0, getUniformBlockIndex: () => 0, getActiveUniform: () => null, getActiveAttrib: () => null, getUniformIndices: (_, all) => all.map(() => 0),
      checkFramebufferStatus: () => number("FRAMEBUFFER_COMPLETE"), fenceSync: object("sync"), clientWaitSync: () => number("ALREADY_SIGNALED"), getSyncParameter: () => number("SIGNALED"), getQueryParameter: () => 1, getBufferParameter: () => 0, getTexParameter: () => 0, getFramebufferAttachmentParameter: () => 0,
    });
    Object.defineProperties(this, { drawingBufferWidth: { get: () => canvas.width }, drawingBufferHeight: { get: () => canvas.height } });
  }
}
madeUp(WebGL2RenderingContext.prototype, name => /^[A-Z][A-Z0-9_]*$/.test(name) ? number(name) : /^create[A-Z]/.test(name) ? () => ({ name }) : /^is[A-Z]/.test(name) ? () => true : nothing);

// An element, with whatever a page may do to one.
function element(tag = "div") {
  const classes = new Set(), told = {}, inner = new Map(), kinds = {}, box = () => ({ left: 0, top: 0, right: 400, bottom: 760, x: 0, y: 0, width: 400, height: 760 });
  const it = {
    tagName: String(tag).toUpperCase(), children: [], childNodes: [], dataset: {}, hidden: false, textContent: "", innerHTML: "", title: "", width: 400, height: 760, clientWidth: 400, clientHeight: 760, offsetWidth: 400, offsetHeight: 760, isConnected: true, ownerDocument: null, parentNode: null, told, facts: {},
    style: madeUp({ setProperty: nothing, removeProperty: nothing, getPropertyValue: () => "" }, () => ""),
    get className() { return [...classes].join(" "); }, set className(text) { classes.clear(); for (const q of String(text).split(/\s+/)) if (q) classes.add(q); },
    classList: { add: (...all) => all.forEach(q => classes.add(q)), remove: (...all) => all.forEach(q => classes.delete(q)), contains: q => classes.has(q), toggle(q, on = !classes.has(q)) { on ? classes.add(q) : classes.delete(q); return on; } },
    addEventListener: (type, f) => (told[type] ??= []).push(f), removeEventListener: (type, f) => { told[type] = (told[type] ?? []).filter(q => q !== f); }, dispatchEvent: () => true,
    setAttribute(name, value) { it.facts[name] = value; }, removeAttribute: nothing, getAttribute: () => null, hasAttribute: () => false, append: nothing, prepend: nothing, appendChild: q => q, removeChild: q => q, insertBefore: q => q, remove: nothing, replaceChildren: nothing, contains: () => false, focus: nothing, blur: nothing, click: nothing, animate: () => ({ cancel: nothing, finished: Promise.resolve() }),
    getBoundingClientRect: box, setPointerCapture: nothing, releasePointerCapture: nothing, hasPointerCapture: () => false, closest: () => null, getRootNode: () => it,
    querySelector(q) { if (!inner.has(q)) inner.set(q, element(q)); return inner.get(q); }, querySelectorAll: () => [],
    getContext(kind, wishes) { return kinds[kind] ??= kind === "2d" ? brushFor(it) : kind === "webgl2" ? new WebGL2RenderingContext(it, wishes) : null; },
    toDataURL: () => "data:,", toBlob: done => done(null), convertToBlob: async () => new Blob([]), transferToImageBitmap: () => ({ width: it.width, height: it.height, close: nothing }),
  };
  return it;
}
class OffscreenCanvas { constructor(width, height) { return Object.assign(element("canvas"), { width, height }); } }
class Watcher { observe() {} unobserve() {} disconnect() {} }
// As in a browser that blocks workers for modules: the page is told, and does the work itself.
class Worker { #heard = []; addEventListener(type, f) { if (type === "error") this.#heard.push(f); } removeEventListener() {} terminate() { this.gone = true; } postMessage() { queueMicrotask(() => { if (this.gone) return; const e = { message: "no workers here", preventDefault: nothing }; this.onerror?.(e); for (const f of this.#heard) f(e); }); } }

// A phone that has learnt every game, so its match begins with the first touch (kit/lesson.mjs).
const learnt = shelf => new Proxy(shelf, { apply(open, _, stamp) { const mine = open(...stamp); return { get: (name, other) => name.startsWith("learnt:") ? 1 : mine.get(name, other), set: (...it) => mine.set(...it) }; } });

// The page that was looked at last has the floor. What it began goes on in its own world.
let floor = null; const REAL = new Map();
export async function openPage(address, { search = "?seed=5&quiet", newcomer = false, blind = false, ...more } = {}) {
  const told = {}, listen = (type, f) => (told[type] ??= []).push(f), found = new Map(), waits = new Map(), made = []; let now = 0, pointer = 0, asked = 0;
  const find = q => { if (!found.has(q)) found.set(q, element(q)); return found.get(q); }, canvas = find("canvas"), body = element("body"), root = element("html");
  const document = Object.assign(element("document"), { body, documentElement: root, head: element("head"), hidden: false, visibilityState: "visible", fonts: { ready: Promise.resolve(), load: async () => [], add: nothing }, querySelector: q => q === "body" ? body : find(q), getElementById: id => find("#" + id), createElement(tag) { const it = element(tag); made.push(it); return it; }, createElementNS(_, tag) { const it = element(tag); made.push(it); return it; }, createTextNode: () => element("text"), addEventListener: listen, removeEventListener: nothing });
  const world = {
    window: globalThis, self: globalThis, document, location: { search, href: "http://127.0.0.1/" + search, pathname: "/", hash: "", origin: "http://127.0.0.1" }, matchMedia: () => ({ matches: false, addEventListener: nothing, removeEventListener: nothing, addListener: nothing }), addEventListener: listen, removeEventListener: nothing,
    requestAnimationFrame: f => { waits.set(++asked, f); return asked; }, cancelAnimationFrame: id => waits.delete(id), requestIdleCallback: f => { waits.set(++asked, () => f({ didTimeout: false, timeRemaining: () => 8 })); return asked; },
    innerWidth: 400, innerHeight: 760, devicePixelRatio: 1, localStorage: { getItem: () => null, setItem: nothing, removeItem: nothing }, playing: null,
    WebGL2RenderingContext, OffscreenCanvas, Worker, ResizeObserver: Watcher, IntersectionObserver: Watcher, HTMLElement: class {}, HTMLButtonElement: class {}, HTMLCanvasElement: class {}, createImageBitmap: async () => ({ width: 1, height: 1, close: nothing }), Image: class { constructor() { return element("img"); } }, getComputedStyle: () => ({ getPropertyValue: () => "", backgroundColor: "rgb(0, 0, 0)" }), ...more,
  };
  if (!newcomer) { const { localStorage: disk, parent: around } = world; world.localStorage = Object.create(disk, { getItem: { value: name => name.startsWith("lab:learnt:") ? "1" : disk.getItem(name) } }); if (around?.shelf) world.parent = { ...around, shelf: learnt(around.shelf) }; }
  // The floor is taken from whoever had it, and what this page has put there itself is kept for it.
  const take = () => { if (floor === world) return; if (floor) for (const k of ["playing"]) floor[k] = globalThis[k]; for (const k of Object.keys(world)) { if (!REAL.has(k)) REAL.set(k, Object.getOwnPropertyDescriptor(globalThis, k)); Object.defineProperty(globalThis, k, { value: world[k], configurable: true, writable: true }); } floor = world; };
  const picture = (ms = seconds) => { now += ms; const due = [...waits.values()]; waits.clear(); for (const f of due) f(now); };
  take();
  // A phone without WebGL: only what the page says of itself then.
  if (blind) { globalThis.playing = undefined; const { getContext } = canvas; canvas.getContext = (kind, ...a) => kind === "2d" ? getContext.call(canvas, kind, ...a) : null; await import(address).catch(nothing); for (let i = 0; i < 20; i++) { take(); picture(); await new Promise(r => setImmediate(r)); } return { playing: globalThis.playing }; }
  await import(address);
  // These two build their world over several pictures before the first match can be seen. In the others the match is
  // there at once, and their tests want its first moments.
  const builds = /\/(hitch|second-splash)\//.test(address);
  for (let i = 0; i < 3000 && (!globalThis.playing?.s || builds && globalThis.playing.ready === false); i++) { picture(); await new Promise(r => setImmediate(r)); }
  world.playing = globalThis.playing; if (!world.playing?.s) throw new Error("The page did not start: " + address);
  const button = ["#restart", "#again", "button"].find(q => found.get(q)?.onclick); if (!button) throw new Error("The page has no button to start over: " + address);
  const fire = (type, x, y, more) => { take(); const e = { type, pointerId: pointer, isPrimary: true, button: 0, buttons: type === "pointerup" ? 0 : 1, pointerType: "touch", pressure: .5, clientX: x, clientY: y, offsetX: x, offsetY: y, timeStamp: now, target: canvas, currentTarget: canvas, getCoalescedEvents: () => [], preventDefault: nothing, stopPropagation: nothing, ...more }; canvas["on" + type]?.(e); for (const f of [...canvas.told[type] ?? [], ...told[type] ?? [], ...document.told[type] ?? []]) f(e); };
  return {
    get playing() { return world.playing; }, find: q => found.get(q), made, // Every element that the page made itself.
    down(x, y = 400) { pointer++; fire("pointerdown", x, y); }, move(x, y = 400) { fire("pointermove", x, y); }, up(x, y = 400) { fire("pointerup", x, y); },
    fire, // Any other thing that happens to the glass, such as a mouse on it.
    frame() { take(); picture(); }, stands() { take(); picture(0); }, // stands: a stopped game is drawn again (kit/still.mjs).
    again() { take(); found.get(button).onclick({ preventDefault: nothing }); },
  };
}
