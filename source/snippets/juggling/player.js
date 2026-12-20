import init, { Player } from './juggling_snippet.js';

const template = document.createElement('template');
template.innerHTML = `<style>
  :host { margin-block:auto; width:100%; max-width:540px; display:flex; flex-direction:column;
    font:14px system-ui; background:#101827; color:white; accent-color:#52cbb7 }
  canvas { display:block; width:100%; flex:1; min-height:0; cursor:grab; touch-action:none }
  canvas:active { cursor:grabbing }
  footer { display:flex; align-items:center; justify-content:center; gap:10px; padding:5px }
  [hidden] { display:none }
  button { background:transparent; color:inherit; border:0; cursor:pointer; font-size:18px; width:34px; height:34px }
  input { min-width:0; width:40%; max-width:150px }
  output { width:4em; font-variant-numeric:tabular-nums }
  p { margin:auto; padding:1em; overflow-wrap:anywhere }
</style>
<p role="status">Loading JugglingLab...</p>
<canvas hidden aria-label="Juggling animation"></canvas>
<footer hidden>
  <button id="play"></button>
  <input aria-label="Speed" type="range" min="0.1" max="3" step="0.05">
  <output></output>
  <button id="reset" title="Reset view and time" aria-label="Reset view and time">&#8634;</button>
</footer>`;

// ES modules run once even when Stellar inserts the script for every instance.
let ready;
class JugglingPlayer extends HTMLElement {
    constructor() {
        super();
        this.attachShadow({mode: 'open'});
    }

    connectedCallback() {
        this.controller = new AbortController();
        this.shadowRoot.replaceChildren(template.content.cloneNode(true));
        const {signal} = this.controller;
        mount(this, signal).catch(error => {
            if (signal.aborted) return;
            this.shadowRoot.querySelector('p').textContent = 'JugglingLab: ' + error;
        });
    }

    disconnectedCallback() {
        this.controller?.abort();
        this.shadowRoot.replaceChildren();
    }
}

async function mount(element, signal) {
    // Read the raw attribute, not an HTML or script interpolation. Siteswap uses + and =.
    const host = element.closest('stellar-snippet');
    const raw = host?.getAttribute('params') ?? '';
    const params = new Map();
    for (const field of raw.split('&')) {
        const eq = field.indexOf('=');
        if (eq > 0) params.set(field.slice(0, eq).trim(), field.slice(eq + 1).trim());
    }
    const flag = (key, fallback = false) =>
        params.has(key) ? ['true', '1'].includes(params.get(key)) : fallback;
    function number(key, fallback, min, max) {
        const value = Number(params.get(key));
        return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
    }

    const status = element.shadowRoot.querySelector('p');
    const canvas = element.shadowRoot.querySelector('canvas');
    const controls = element.shadowRoot.querySelector('footer');
    const play = element.shadowRoot.querySelector('#play');
    const speed = element.shadowRoot.querySelector('input');
    const output = element.shadowRoot.querySelector('output');

    async function loadPattern() {
        const file = params.get('jml');
        if (!file) return undefined;
        const path = file.startsWith('/snippet/') ? (window.stellarBasePath || '') + file : file;
        const url = new URL(path, import.meta.url);
        if (url.origin !== location.origin) throw Error('Expected a local JML file');
        const response = await fetch(url, {signal});
        if (!response.ok) throw Error('JML: HTTP ' + response.status);
        return response.text();
    }

    element.style.marginInline = flag('center', true) ? 'auto' : '0 auto';
    element.style.height = number('height', 400, 300, 1200) + 'px';
    let visible = false;
    let update;
    // Defer layout and JML downloads until this player enters the viewport.
    await new Promise(resolve => {
        const observer = new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting;
            if (visible) resolve();
            update?.();
        });
        signal.addEventListener('abort', () => {
            observer.disconnect();
            resolve();
        }, {once: true});
        observer.observe(element);
    });
    if (signal.aborted) return;
    ready ??= init().catch(error => {
        ready = undefined;
        throw error;
    });
    const [, xml] = await Promise.all([ready, loadPattern()]);
    if (signal.aborted) return;
    const config = params.get('config') || 'pattern=' + (params.get('pattern') || '9');
    const dark = ['theme-dark', 'theme-violet'].includes(localStorage.getItem('theme'));
    const theme = params.get('theme') || (dark ? 'midnight' : 'light');
    const player = new Player(canvas, config, xml, number('index', 0, 0, 100000), theme);
    signal.addEventListener('abort', () => player.free(), {once: true});
    player.display(flag('trails', true), flag('grid'), flag('title'), flag('axes'));
    status.hidden = true;
    canvas.hidden = false;
    controls.hidden = !flag('controls');

    let paused = flag('paused');
    let dragging = false;
    let time, yaw, pitch, zoom, previous, request;
    function reset() {
        time = 0;
        yaw = number('yaw', 0, -360, 360);
        pitch = number('pitch', 90, 1, 179);
        zoom = number('zoom', 1, 0.35, 4);
        redraw();
    }
    function redraw() {
        if (signal.aborted || !visible) return;
        player.frame(time, yaw, pitch, zoom);
    }
    function tick(now) {
        if (signal.aborted) return;
        if (previous != null) time += Math.min(0.1, (now - previous) / 1000) * speed.valueAsNumber;
        previous = now;
        redraw();
        request = requestAnimationFrame(tick);
    }
    function sync() {
        cancelAnimationFrame(request);
        previous = null;
        play.textContent = paused ? '\u25b6' : '\u23f8';
        play.title = paused ? 'Play' : 'Pause';
        play.setAttribute('aria-label', play.title);
        if (visible && !paused && !dragging && !document.hidden && !signal.aborted) request = requestAnimationFrame(tick);
    }
    speed.value = number('speed', 1, 0.1, 3);
    speed.oninput = () => output.value = speed.value + '\u00d7';
    speed.oninput();
    play.onclick = () => { paused = !paused; sync(); };
    element.shadowRoot.querySelector('#reset').onclick = reset;
    if (flag('wheelZoom', true)) {
        canvas.addEventListener('wheel', event => {
            event.preventDefault();
            zoom = Math.min(4, Math.max(0.35, zoom * Math.exp(-event.deltaY * 0.0012)));
            redraw();
        }, {passive: false, signal});
    }
    // The web app uses radians, whereas the snippet accepts degrees.
    const degreesPerPixel = 0.008 * 180 / Math.PI;
    let x, y;
    canvas.onpointerdown = event => {
        if (!event.isPrimary) return;
        canvas.setPointerCapture(event.pointerId);
        dragging = true;
        sync();
        x = event.clientX;
        y = event.clientY;
    };
    canvas.onlostpointercapture = () => {
        dragging = false;
        sync();
    };
    canvas.onpointermove = event => {
        if (!event.isPrimary || !canvas.hasPointerCapture(event.pointerId)) return;
        yaw += (event.clientX - x) * degreesPerPixel;
        pitch = Math.min(179.9999, Math.max(0.0001, pitch - (event.clientY - y) * degreesPerPixel));
        x = event.clientX;
        y = event.clientY;
        redraw();
    };
    reset();
    update = () => { redraw(); sync(); };
    sync();
    const resize = new ResizeObserver(redraw);
    resize.observe(canvas);
    document.addEventListener('visibilitychange', sync, {signal});
    signal.addEventListener('abort', () => {
        resize.disconnect();
        cancelAnimationFrame(request);
    }, {once: true});
}

customElements.define('juggling-player', JugglingPlayer);
