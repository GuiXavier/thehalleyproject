/**
 * The Halley Project - 3D orbit
 * Halley's Comet and the planets from 1985 to 2062.
 * World units are astronomical units (AU). Ecliptic (x, y, z) maps to scene (x, z, -y).
 */
import { EPOCH_JD, SAMPLES } from './halley-ephemeris.js';
import { FIRST_JD as ORBITS_FIRST_JD, STEP_DAYS, ORBITS } from './planet-ephemeris.js';

// Loaded separately so that dates and distances still work if the 3D library cannot load
const three = await import('./vendor/three.min.js').catch(error => {
    console.error(error);
    return {};
});
const {
    WebGLRenderer, Scene, PerspectiveCamera, Vector3, Color, BufferGeometry, Float32BufferAttribute,
    Points, ShaderMaterial, PointsMaterial, AdditiveBlending, Line, LineBasicMaterial, Mesh,
    SphereGeometry, RingGeometry, MeshStandardMaterial, MeshBasicMaterial, PointLight, AmbientLight,
    Sprite, SpriteMaterial, CanvasTexture, SRGBColorSpace, DoubleSide, OrbitControls, Line2,
    LineGeometry, LineMaterial
} = three;

const LANG = document.documentElement.lang === 'pt-BR' ? 'pt-BR' : 'en';
// In Portuguese only Earth takes the article: "de Vênus", but "da Terra"
const dePlaneta = planet => (planet === 'Terra' ? 'da Terra' : `de ${planet}`);
const TEXT = {
    'en': {
        play: 'Play', pause: 'Pause',
        sun: 'Sun', halley: 'Halley',
        planets: ['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune'],
        au: 'AU', km: s => `${s} km`,
        perihelion: 'At its closest to the Sun.',
        aphelion: 'At its farthest from the Sun, the turning point of its orbit.',
        inbound: where => `Heading toward the Sun, ${where}.`,
        outbound: where => `Heading away from the Sun, ${where}.`,
        inside: planet => `inside the orbit of ${planet}`,
        between: (a, b) => `between the orbits of ${a} and ${b}`,
        beyond: planet => `beyond the orbit of ${planet}`,
        axis: 'Distance from the Sun', farthest: 'Farthest, 2023', today: 'Today'
    },
    'pt-BR': {
        play: 'Reproduzir', pause: 'Pausar',
        sun: 'Sol', halley: 'Halley',
        planets: ['Mercúrio', 'Vênus', 'Terra', 'Marte', 'Júpiter', 'Saturno', 'Urano', 'Netuno'],
        au: 'UA', km: s => `${s} de km`,
        perihelion: 'No ponto mais próximo do Sol.',
        aphelion: 'No ponto mais distante do Sol, onde a órbita dá a volta.',
        inbound: where => `Aproximando-se do Sol, ${where}.`,
        outbound: where => `Afastando-se do Sol, ${where}.`,
        inside: planet => `por dentro da órbita ${dePlaneta(planet)}`,
        between: (a, b) => `entre as órbitas ${dePlaneta(a)} e ${dePlaneta(b)}`,
        beyond: planet => `além da órbita ${dePlaneta(planet)}`,
        axis: 'Distância do Sol', farthest: 'Mais longe, 2023', today: 'Hoje'
    }
}[LANG];

/* ========== Astronomy ========== */

const AU_KM = 149597870.7;
const DEG = Math.PI / 180;
const PERIHELION_1986 = 2446470.95;
const APHELION_2023 = 2460287.5;
const PERIHELION_2061 = 2474034.22;
const FIRST_JD = EPOCH_JD;
const LAST_JD = EPOCH_JD + Math.floor(SAMPLES[SAMPLES.length - 1][0]);

const toJd = ms => ms / 86400000 + 2440587.5;
const toDate = jd => new Date((jd - 2440587.5) * 86400000);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// Position and velocity of Halley in ecliptic coordinates: cubic Hermite between JPL samples
function halleyState(jd) {
    const day = clamp(jd - EPOCH_JD, SAMPLES[0][0], SAMPLES[SAMPLES.length - 1][0]);
    let lo = 0;
    let hi = SAMPLES.length - 1;
    while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (SAMPLES[mid][0] <= day) lo = mid; else hi = mid;
    }
    const a = SAMPLES[lo];
    const b = SAMPLES[hi];
    const h = b[0] - a[0];
    const s = (day - a[0]) / h;
    const s2 = s * s;
    const s3 = s2 * s;
    const p = [];
    const v = [];
    for (let i = 1; i <= 3; i++) {
        p.push((2 * s3 - 3 * s2 + 1) * a[i] + (s3 - 2 * s2 + s) * h * a[i + 3] +
            (3 * s2 - 2 * s3) * b[i] + (s3 - s2) * h * b[i + 3]);
        v.push((6 * s2 - 6 * s) * (a[i] - b[i]) / h + (3 * s2 - 4 * s + 1) * a[i + 3] +
            (3 * s2 - 2 * s) * b[i + 3]);
    }
    return { p, v };
}

// a: average distance from the Sun (AU), used only for the status text and to hide crowded planets.
// Positions come from planet-ephemeris.js, in the same order.
const PLANETS = [
    { color: 0xa9a29a, px: 2.5, size: 0.012, a: 0.387 },
    { color: 0xe6c98f, px: 3.5, size: 0.02, a: 0.723 },
    { color: 0x5b9bea, px: 4, size: 0.022, a: 1 },
    { color: 0xd6714a, px: 3, size: 0.016, a: 1.524 },
    { color: 0xd9b48c, px: 6.5, size: 0.09, bands: ['#b98a62', '#e8d3b4', '#a8734d', '#f0dfc6', '#c79a72', '#e3c8a4', '#9c6c4a'], a: 5.203 },
    { color: 0xe3cf9f, px: 5.5, size: 0.075, ring: true, bands: ['#cdb685', '#ecdcb2', '#d8c08c', '#f1e4c2', '#c9ae78'], a: 9.54 },
    { color: 0x9fdbe0, px: 4.5, size: 0.05, a: 19.19 },
    { color: 0x5f7fe8, px: 4.5, size: 0.05, a: 30.07 }
];

// The orbit a planet follows on a date: cubic interpolation between the four nearest rows
function planetOrbit(index, jd) {
    const rows = ORBITS[index];
    const t = (jd - ORBITS_FIRST_JD) / STEP_DAYS;
    const i = clamp(Math.floor(t) - 1, 0, rows.length - 4);
    const u = t - i;
    const w0 = -(u - 1) * (u - 2) * (u - 3) / 6;
    const w1 = u * (u - 2) * (u - 3) / 2;
    const w2 = -u * (u - 1) * (u - 3) / 2;
    const w3 = u * (u - 1) * (u - 2) / 6;
    return rows[i].map((v, k) => w0 * v + w1 * rows[i + 1][k] + w2 * rows[i + 2][k] + w3 * rows[i + 3][k]);
}

// Angle that places the planet on its orbit (Kepler's equation, solved by Newton's method)
function orbitAngle([, h, k, , , L]) {
    let F = L;
    for (let i = 0; i < 6; i++) {
        F -= (F + h * Math.cos(F) - k * Math.sin(F) - L) / (1 - h * Math.sin(F) - k * Math.cos(F));
    }
    return F;
}

function orbitPoint([a, h, k, p, q], F) {
    const b = 1 / (1 + Math.sqrt(1 - h * h - k * k));
    const cos = Math.cos(F), sin = Math.sin(F);
    const x = a * ((1 - h * h * b) * cos + h * k * b * sin - k);
    const y = a * ((1 - k * k * b) * sin + h * k * b * cos - h);
    const tilt = 1 + p * p + q * q;
    return [
        ((1 - p * p + q * q) * x + 2 * p * q * y) / tilt,
        (2 * p * q * x + (1 + p * p - q * q) * y) / tilt,
        2 * (q * y - p * x) / tilt
    ];
}

// The average orbit, used to draw a line that stays still. Orbits are measured from the Sun, which
// Jupiter itself moves, so the outer planets' orbits sway on a cycle of about 12 years.
const MEAN_ORBITS = ORBITS.map(rows => rows[0].map((_, k) => rows.reduce((sum, row) => sum + row[k], 0) / rows.length));

// Angle at which an orbit passes the same longitude as point p
function angleTowards(orbit, p) {
    let F = Math.atan2(p[1], p[0]);
    for (let i = 0; i < 8; i++) {
        const o = orbitPoint(orbit, F);
        F += Math.atan2(o[0] * p[1] - o[1] * p[0], o[0] * p[0] + o[1] * p[1]);
    }
    return F;
}

// Points behind a planet: they start exactly at it and settle onto its average orbit
function trailPoints(index, position, angle, steps) {
    const orbit = MEAN_ORBITS[index];
    const F = angleTowards(orbit, position);
    const start = orbitPoint(orbit, F);
    return Array.from({ length: steps + 1 }, (_, i) =>
        orbitPoint(orbit, F - angle * i / steps).map((v, k) => v + (position[k] - start[k]) * (1 - i / steps)));
}

function planetPosition(index, jd) {
    const orbit = planetOrbit(index, jd);
    return orbitPoint(orbit, orbitAngle(orbit));
}

const length = p => Math.hypot(p[0], p[1], p[2]);
const toScene = (p, target = new Vector3()) => target.set(p[0], p[2], -p[1]);

/* ========== Page elements ========== */

const $ = id => document.getElementById(id);
const stage = $('orbit-stage');
const labelsEl = $('orbit-labels');
const range = $('orbit-range');
const curve = $('orbit-curve');
const playButton = $('orbit-play');
const viewButtons = [...document.querySelectorAll('[data-view]')];
const rateInputs = [...document.querySelectorAll('input[name="orbit-rate"]')];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

// Noon of the visitor's own calendar date, because dates are displayed in UTC
function todayJd() {
    const now = new Date();
    return clamp(toJd(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate(), 12)), FIRST_JD, LAST_JD);
}
const state = {
    jd: todayJd(),
    playing: false,
    rate: Number(rateInputs.find(i => i.checked).value),
    stopAt: LAST_JD,
    view: 'whole',
    intro: null
};

/* ========== Readout ========== */

const dateFormat = new Intl.DateTimeFormat(LANG, { dateStyle: 'long', timeZone: 'UTC' });
const auFormat = new Intl.NumberFormat(LANG, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const speedFormat = new Intl.NumberFormat(LANG, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const kmFormat = new Intl.NumberFormat(LANG, { notation: 'compact', compactDisplay: 'long', maximumSignificantDigits: 3 });

const distanceText = au => `${auFormat.format(au)} ${TEXT.au}`;
const kmText = au => TEXT.km(kmFormat.format(au * AU_KM));

function statusText(jd, r, radialVelocity) {
    if (Math.min(Math.abs(jd - PERIHELION_1986), Math.abs(jd - PERIHELION_2061)) < 2) return TEXT.perihelion;
    if (Math.abs(jd - APHELION_2023) < 60) return TEXT.aphelion;
    const inner = PLANETS.findIndex(planet => r < planet.a);
    const names = TEXT.planets;
    const where = inner === 0 ? TEXT.inside(names[0])
        : inner < 0 ? TEXT.beyond(names[names.length - 1])
            : TEXT.between(names[inner - 1], names[inner]);
    return radialVelocity < 0 ? TEXT.inbound(where) : TEXT.outbound(where);
}

// Screen readers: the slider's text changes at most once a second while time runs,
// and a jump or the end of playback is announced once
let spokenAt = 0;
let announceNext = false;
function updateSpeech(jd, date, r, running) {
    const now = performance.now();
    if (!running || now - spokenAt > 1000) {
        range.setAttribute('aria-valuetext', `${date}, ${distanceText(r)}`);
        spokenAt = now;
    }
    if (announceNext && !running) {
        $('orbit-live').textContent = `${date}. ${$('orbit-status').textContent}`;
        announceNext = false;
    }
}

function updateReadout(jd, comet, earth) {
    const r = length(comet.p);
    const toEarth = length(comet.p.map((v, i) => v - earth[i]));
    const speed = length(comet.v) * AU_KM / 86400;
    const radial = comet.p.reduce((sum, v, i) => sum + v * comet.v[i], 0);
    const date = dateFormat.format(toDate(jd));
    $('orbit-date').textContent = date;
    $('orbit-status').textContent = statusText(jd, r, radial);
    $('orbit-sun').textContent = distanceText(r);
    $('orbit-sun-km').textContent = kmText(r);
    $('orbit-earth').textContent = distanceText(toEarth);
    $('orbit-earth-km').textContent = kmText(toEarth);
    $('orbit-speed').textContent = `${speedFormat.format(speed)} km/s`;
    range.value = Math.round(jd - FIRST_JD);
    updateSpeech(jd, date, r, state.playing || state.intro !== null);
}

/* ========== Timeline: the comet's distance from the Sun is the track ========== */

let curvePoints = [];
const PAD_X = 22; // half the slider thumb's width in orbit.css, so the dot sits on the thumb

function layoutCurve() {
    const width = curve.clientWidth;
    const height = curve.clientHeight;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    curve.width = Math.round(width * ratio);
    curve.height = Math.round(height * ratio);
    curve.getContext('2d').setTransform(ratio, 0, 0, ratio, 0, 0);
    curvePoints = [];
    const steps = Math.max(200, Math.round(width - 2 * PAD_X));
    for (let i = 0; i <= steps; i++) curvePoints.push(curvePoint(FIRST_JD + (LAST_JD - FIRST_JD) * i / steps));
}

function curvePoint(jd) {
    const width = curve.clientWidth - 2 * PAD_X;
    const top = 12;
    const bottom = curve.clientHeight - 22;
    const x = PAD_X + width * (jd - FIRST_JD) / (LAST_JD - FIRST_JD);
    return [x, bottom - (bottom - top) * length(halleyState(jd).p) / 36];
}

function drawCurve() {
    const ctx = curve.getContext('2d');
    const width = curve.clientWidth;
    const height = curve.clientHeight;
    const now = curvePoint(state.jd);
    const trace = points => {
        ctx.beginPath();
        points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    };
    ctx.clearRect(0, 0, width, height);
    ctx.lineJoin = 'round';

    trace(curvePoints);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.4)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const past = curvePoints.filter(p => p[0] <= now[0]).concat([now]);
    trace(past);
    ctx.strokeStyle = '#67e8f9';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.font = '12px Inter, sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.textBaseline = 'alphabetic';
    const base = height - 5;
    const years = width < 520 ? [1986, 2023, 2061] : [1986, 2000, 2010, 2023, 2035, 2050, 2061];
    for (const year of years) {
        const jd = { 1986: PERIHELION_1986, 2023: APHELION_2023, 2061: PERIHELION_2061 }[year] || toJd(Date.UTC(year, 0, 1));
        const x = curvePoint(jd)[0];
        const textWidth = ctx.measureText(year).width;
        ctx.fillText(year, clamp(x - textWidth / 2, 0, width - textWidth), base);
    }

    const today = curvePoint(todayJd());
    ctx.beginPath();
    ctx.arc(today[0], today[1], 3.5, 0, Math.PI * 2);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(now[0], now[1], 7, 0, Math.PI * 2);
    ctx.fillStyle = '#f8fafc';
    ctx.fill();
    if (range.matches(':focus-visible')) {
        ctx.beginPath();
        ctx.arc(now[0], now[1], 11, 0, Math.PI * 2);
        ctx.strokeStyle = '#67e8f9';
        ctx.lineWidth = 2;
        ctx.stroke();
    }
}

/* ========== 3D scene ========== */

function glowTexture(stops) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    stops.forEach(([at, color]) => gradient.addColorStop(at, color));
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    return texture;
}

function bandTexture(colors) {
    const canvas = document.createElement('canvas');
    canvas.width = 4;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createLinearGradient(0, 0, 0, 128);
    colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color));
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 4, 128);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    return texture;
}

const TAIL_VERTEX = `
    attribute vec4 seed; // position along tail, angle, spread, 0 = gas / 1 = dust
    uniform vec3 away, side, up, behind;
    uniform float size, activity, pixelRatio, focal; // focal: pixels per unit at distance 1
    varying vec4 tint;
    void main() {
        float u = seed.x;
        float spread = seed.z * (seed.w > 0.5 ? 0.012 + 0.16 * u : 0.008 + 0.035 * u);
        float reach = seed.w > 0.5 ? 0.72 : 1.0;
        vec3 p = away * u * reach + (side * cos(seed.y) + up * sin(seed.y)) * spread;
        if (seed.w > 0.5) p += behind * u * u * 0.34;
        float fade = pow(1.0 - u, 1.6) * activity;
        tint = seed.w > 0.5 ? vec4(1.0, 0.9, 0.72, 0.17 * fade) : vec4(0.45, 0.78, 1.0, 0.26 * fade);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p * size, 1.0);
        // Soft overlapping puffs: they widen along the tail and with zoom
        float puff = (seed.w > 0.5 ? 0.02 + 0.075 * u : 0.014 + 0.03 * u) * size * focal / gl_Position.w;
        float shown = max(puff, 2.5);
        tint.a *= clamp(puff / shown, 0.35, 1.0) * mix(1.0, 0.3, smoothstep(4.0, 28.0, puff));
        gl_PointSize = min(shown, 64.0) * pixelRatio;
    }`;
const TAIL_FRAGMENT = `
    varying vec4 tint;
    void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float soft = 1.0 - 2.0 * d;
        gl_FragColor = vec4(tint.rgb, tint.a * soft * soft);
    }`;

// Small repeatable random generator, so the stars and tail look the same on every visit
function randomizer(seed) {
    return () => {
        seed = (seed * 16807) % 2147483647;
        return seed / 2147483647;
    };
}

function createScene() {
    const renderer = new WebGLRenderer({ antialias: true, alpha: true });
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.setAttribute('aria-hidden', 'true');
    stage.prepend(renderer.domElement);
    renderer.domElement.addEventListener('webglcontextrestored', () => { redraw = true; });

    const scene = new Scene();
    const camera = new PerspectiveCamera(42, 1, 0.01, 2000);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !reducedMotion.matches;
    controls.minDistance = 0.4;
    controls.maxDistance = 170;

    const random = randomizer(76);
    const between = (a, b) => a + (b - a) * random();

    // Background stars
    const stars = [];
    const shades = [];
    for (let i = 0; i < 1800; i++) {
        const z = between(-1, 1);
        const angle = between(0, Math.PI * 2);
        const flat = Math.sqrt(1 - z * z);
        stars.push(900 * flat * Math.cos(angle), 900 * z, 900 * flat * Math.sin(angle));
        const shade = 0.25 + 0.75 * random() ** 4;
        shades.push(shade * 0.92, shade * 0.96, shade);
    }
    const starGeometry = new BufferGeometry();
    starGeometry.setAttribute('position', new Float32BufferAttribute(stars, 3));
    starGeometry.setAttribute('color', new Float32BufferAttribute(shades, 3));
    scene.add(new Points(starGeometry, new PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false })));

    // Sun
    scene.add(new AmbientLight(0xffffff, 0.9));
    scene.add(new PointLight(0xfff2dd, 3, 0, 0));
    const sun = new Mesh(new SphereGeometry(1, 32, 16), new MeshBasicMaterial({ color: 0xfff1cf }));
    const sunGlow = new Sprite(new SpriteMaterial({
        map: glowTexture([[0, 'rgba(255,240,205,1)'], [0.18, 'rgba(255,205,120,0.65)'], [0.45, 'rgba(255,160,70,0.16)'], [1, 'rgba(255,140,50,0)']]),
        blending: AdditiveBlending, depthWrite: false
    }));
    scene.add(sun, sunGlow);

    // Glow behind each planet, fading out, that shows which way it is moving
    const BACKGROUND = 0x0a0e27;
    const TRAIL_STEPS = 40;
    const TRAIL_ANGLE = 75 * DEG;
    function makeTrail(hex) {
        // Opaque, so overlapping segments leave no beads: fades into the faint orbit line
        const bright = new Color(hex);
        const faint = new Color(BACKGROUND).lerp(bright, 0.12);
        const colors = [];
        for (let i = 0; i <= TRAIL_STEPS; i++) {
            faint.clone().lerp(bright, (1 - i / TRAIL_STEPS) ** 1.4).toArray(colors, i * 3);
        }
        const geometry = new LineGeometry();
        geometry.setPositions(new Float32Array((TRAIL_STEPS + 1) * 3));
        geometry.setColors(colors);
        const line = new Line2(geometry, new LineMaterial({
            linewidth: 2.2, vertexColors: true, depthWrite: false
        }));
        line.frustumCulled = false;
        return line;
    }
    const trailPoint = new Vector3();
    function placeTrail(trail, index, position) {
        // Each segment stores its start and end point, six numbers in a row
        const buffer = trail.geometry.attributes.instanceStart.data;
        trailPoints(index, position, TRAIL_ANGLE, TRAIL_STEPS).forEach((point, i) => {
            toScene(point, trailPoint);
            if (i < TRAIL_STEPS) trailPoint.toArray(buffer.array, i * 6);
            if (i > 0) trailPoint.toArray(buffer.array, i * 6 - 3);
        });
        buffer.needsUpdate = true;
    }

    // Planets
    const sphere = new SphereGeometry(1, 32, 16);
    const planets = PLANETS.map((data, index) => {
        const mesh = new Mesh(sphere, new MeshStandardMaterial(
            data.bands ? { map: bandTexture(data.bands), roughness: 1 } : { color: data.color, roughness: 1 }));
        if (data.ring) {
            const ring = new Mesh(new RingGeometry(1.35, 2.25, 64), new MeshBasicMaterial({ color: 0xd9c79c, side: DoubleSide, transparent: true, opacity: 0.6 }));
            ring.rotation.x = -Math.PI / 2 + 0.45;
            mesh.add(ring);
        }
        const points = [];
        for (let i = 0; i <= 512; i++) points.push(toScene(orbitPoint(MEAN_ORBITS[index], i / 512 * Math.PI * 2)));
        const orbit = new Line(new BufferGeometry().setFromPoints(points), new LineBasicMaterial({ color: data.color, transparent: true, opacity: 0.28, depthWrite: false }));
        const trail = makeTrail(data.color);
        scene.add(mesh, orbit, trail);
        return { data, mesh, orbit, trail };
    });

    // Halley's path: the whole orbit faint, the part already travelled bright
    const pathDays = [];
    for (let i = 0; i < SAMPLES.length - 1; i++) {
        for (let k = 0; k < 16; k++) pathDays.push(SAMPLES[i][0] + (SAMPLES[i + 1][0] - SAMPLES[i][0]) * k / 16);
    }
    pathDays.push(SAMPLES[SAMPLES.length - 1][0]);
    const pathPositions = pathDays.flatMap(day => {
        const p = halleyState(EPOCH_JD + day).p;
        return [p[0], p[2], -p[1]];
    });
    const makePath = (width, opacity) => {
        const geometry = new LineGeometry();
        geometry.setPositions(pathPositions);
        const line = new Line2(geometry, new LineMaterial({ color: 0x67e8f9, linewidth: width, transparent: true, opacity, depthWrite: false }));
        scene.add(line);
        return line;
    };
    makePath(1.2, 0.3);
    const travelled = makePath(2.4, 0.95);

    // Vertical line from the comet to the plane of Earth's orbit
    const dropGeometry = new BufferGeometry();
    dropGeometry.setAttribute('position', new Float32BufferAttribute(new Float32Array(6), 3));
    const drop = new Line(dropGeometry, new LineBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.55 }));
    drop.frustumCulled = false;
    scene.add(drop);

    // Comet
    const core = new Sprite(new SpriteMaterial({
        map: glowTexture([[0, 'rgba(255,255,255,1)'], [0.16, 'rgba(235,252,255,0.95)'], [0.34, 'rgba(125,225,245,0.4)'], [1, 'rgba(80,190,230,0)']]),
        blending: AdditiveBlending, depthWrite: false
    }));
    const seeds = [];
    for (let i = 0; i < 5200; i++) {
        seeds.push(random() ** 1.35, between(0, Math.PI * 2), Math.sqrt(random()), i % 5 < 2 ? 0 : 1);
    }
    const tailGeometry = new BufferGeometry();
    tailGeometry.setAttribute('position', new Float32BufferAttribute(new Float32Array(5200 * 3), 3));
    tailGeometry.setAttribute('seed', new Float32BufferAttribute(seeds, 4));
    const uniforms = {
        away: { value: new Vector3() }, side: { value: new Vector3() }, up: { value: new Vector3() },
        behind: { value: new Vector3() }, size: { value: 1 }, activity: { value: 0 }, pixelRatio: { value: 1 }, focal: { value: 1 }
    };
    const tail = new Points(tailGeometry, new ShaderMaterial({
        uniforms, vertexShader: TAIL_VERTEX, fragmentShader: TAIL_FRAGMENT,
        transparent: true, depthWrite: false, blending: AdditiveBlending
    }));
    tail.frustumCulled = false;
    scene.add(tail, core);

    // Labels are HTML, so they stay sharp and readable
    const makeLabel = (text, className) => {
        const el = document.createElement('span');
        el.textContent = text;
        el.className = className;
        labelsEl.append(el);
        return el;
    };
    const cometPosition = new Vector3();
    const labels = [
        { el: makeLabel(TEXT.halley, 'is-comet'), position: cometPosition, offset: 14, shown: () => true },
        { el: makeLabel(TEXT.sun, 'is-sun'), position: sun.position, offset: 18, shown: () => true },
        ...[2, 4, 5, 6, 7, 3, 1, 0].map(i => ({
            el: makeLabel(TEXT.planets[i], ''), position: planets[i].mesh.position, offset: 11, shown: () => planets[i].mesh.userData.labelled
        }))
    ];
    const measureLabels = () => {
        labels.forEach(label => { label.width = label.el.offsetWidth; });
        redraw = true;
    };
    measureLabels();
    document.fonts.ready.then(measureLabels);

    let width = 1;
    let height = 1;
    let headingBox = null;
    const unitsPerPixel = position =>
        2 * Math.tan(camera.fov * DEG / 2) * camera.position.distanceTo(position) / height;

    function placeBodies(jd, comet) {
        planets.forEach(({ mesh, trail }, index) => {
            const position = planetPosition(index, jd);
            toScene(position, mesh.position);
            placeTrail(trail, index, position);
        });
        toScene(comet.p, cometPosition);
        core.position.copy(cometPosition);
        tail.position.copy(cometPosition);

        const passed = pathDays.findIndex(day => day > jd - EPOCH_JD);
        travelled.geometry.instanceCount = Math.max(0, (passed < 0 ? pathDays.length : passed) - 1);

        const line = dropGeometry.attributes.position;
        line.setXYZ(0, cometPosition.x, cometPosition.y, cometPosition.z);
        line.setXYZ(1, cometPosition.x, 0, cometPosition.z);
        line.needsUpdate = true;

        // Ice only starts to vaporise near the Sun: no tail beyond about 6 AU
        const r = length(comet.p);
        const activity = clamp((6 - r) / 5, 0, 1) ** 2;
        const away = uniforms.away.value.copy(cometPosition).normalize();
        const behind = toScene(comet.v, uniforms.behind.value).negate();
        behind.addScaledVector(away, -behind.dot(away)).normalize();
        uniforms.side.value.copy(behind);
        uniforms.up.value.crossVectors(away, behind);
        uniforms.activity.value = activity;
        uniforms.size.value = 0.15 + 0.75 * activity;
        tail.visible = activity > 0;
        core.userData.activity = activity;
    }

    function sizeBodies() {
        const center = scene.position;
        const sunPixel = unitsPerPixel(center);
        sun.scale.setScalar(Math.max(0.03, 5 * sunPixel));
        sunGlow.scale.setScalar(Math.max(0.3, 64 * sunPixel));
        planets.forEach(({ data, mesh, orbit, trail }) => {
            mesh.scale.setScalar(Math.max(data.size, data.px * unitsPerPixel(mesh.position)));
            // An orbit only a few pixels wide would just clutter the Sun
            const visible = data.a / sunPixel > 22;
            mesh.visible = visible;
            mesh.userData.labelled = data.a / sunPixel > 48;
            orbit.visible = visible;
            trail.visible = visible;
        });
        core.scale.setScalar((24 + 34 * core.userData.activity) * unitsPerPixel(cometPosition));
    }

    const projected = new Vector3();
    function placeLabels() {
        const taken = headingBox ? [headingBox] : [];
        for (const label of labels) {
            projected.copy(label.position).project(camera);
            const x = (projected.x + 1) / 2 * width + label.offset;
            // Keep Halley's name above its tail
            const lift = label.position === cometPosition && tail.visible ? 20 : 0;
            const y = (1 - projected.y) / 2 * height - lift;
            const box = [x, y - 10, x + label.width, y + 10];
            const visible = label.shown() && projected.z < 1 && x > 0 && box[2] < width && y > 10 && y < height - 10 &&
                !taken.some(b => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1]);
            label.el.style.visibility = visible ? 'visible' : 'hidden';
            if (visible) {
                taken.push(box);
                label.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translateY(-50%)`;
            }
        }
    }

    // Camera placements
    const farPoint = toScene(halleyState(APHELION_2023).p);
    const axis = farPoint.clone().setY(0).normalize();
    const upward = new Vector3(0, 1, 0);
    const sideways = new Vector3().crossVectors(axis, upward);
    function viewFor(name) {
        const portrait = width / height < 0.9;
        const halfHeight = Math.tan(camera.fov * DEG / 2);
        const halfWidth = halfHeight * camera.aspect;
        if (name === 'inner') {
            const distance = 2.3 / Math.min(halfHeight, halfWidth);
            const direction = axis.clone().multiplyScalar(0.45).addScaledVector(sideways, 0.75).addScaledVector(upward, 0.7).normalize();
            return { target: new Vector3(), position: direction.multiplyScalar(distance) };
        }
        if (name === 'comet') {
            const away = cometPosition.clone().normalize();
            const across = new Vector3().crossVectors(away, upward).normalize();
            const distance = clamp(cometPosition.length() * 0.35, 2, 7);
            return {
                target: cometPosition.clone(),
                position: cometPosition.clone().addScaledVector(away, distance * 0.75)
                    .addScaledVector(across, distance * 0.55).addScaledVector(upward, distance * 0.4)
            };
        }
        const target = farPoint.clone().multiplyScalar(0.48);
        const direction = portrait
            ? axis.clone().multiplyScalar(-0.75).addScaledVector(sideways, 0.35).addScaledVector(upward, 1)
            : sideways.clone().addScaledVector(axis, -0.35).addScaledVector(upward, 0.62);
        const distance = portrait ? Math.max(15 / halfWidth, 21 / halfHeight) : Math.max(23 / halfWidth, 13 / halfHeight);
        return { target, position: target.clone().addScaledVector(direction.normalize(), distance) };
    }

    let flight = null;
    function flyTo(name, instant) {
        const goal = viewFor(name);
        if (instant || reducedMotion.matches) {
            flight = null;
            camera.position.copy(goal.position);
            controls.target.copy(goal.target);
        } else {
            flight = { name, start: performance.now(), position: camera.position.clone(), target: controls.target.clone() };
        }
    }
    function stepFlight(now) {
        if (!flight) return false;
        const t = clamp((now - flight.start) / 1300, 0, 1);
        const eased = t * t * (3 - 2 * t);
        const goal = viewFor(flight.name);
        camera.position.lerpVectors(flight.position, goal.position, eased);
        controls.target.lerpVectors(flight.target, goal.target, eased);
        if (t === 1) flight = null;
        return true;
    }
    controls.addEventListener('start', () => { flight = null; });

    const previous = new Vector3();
    return {
        flyTo,
        resize() {
            width = stage.clientWidth || 1;
            height = stage.clientHeight || 1;
            const ratio = Math.min(devicePixelRatio || 1, 2);
            renderer.setPixelRatio(ratio);
            renderer.setSize(width, height);
            uniforms.pixelRatio.value = ratio;
            uniforms.focal.value = height / 2 / Math.tan(camera.fov * DEG / 2);
            camera.aspect = width / height;
            // On wide screens the text sits over the scene: shift the view and keep labels clear of it
            const heading = document.querySelector('.orbit-heading');
            const overlaid = getComputedStyle(heading).position === 'absolute';
            headingBox = overlaid ? [0, 0, heading.offsetLeft + heading.offsetWidth, heading.offsetTop + heading.offsetHeight] : null;
            if (overlaid) camera.setViewOffset(width, height, -width * 0.1, 0, width, height);
            else camera.clearViewOffset();
            camera.updateProjectionMatrix();
        },
        setTime(jd, comet, following) {
            previous.copy(cometPosition);
            placeBodies(jd, comet);
            if (following && !flight) {
                const moved = cometPosition.clone().sub(previous);
                camera.position.add(moved);
                controls.target.add(moved);
            }
        },
        // Returns true while the camera is still moving
        step(now) {
            const flying = stepFlight(now);
            return controls.update() || flying;
        },
        render() {
            sizeBodies();
            renderer.render(scene, camera);
            placeLabels();
        }
    };
}

let timeChanged = true;
let redraw = true;
let view3d = null;
try {
    view3d = createScene();
    document.querySelector('.orbit-views').hidden = false;
} catch (error) {
    console.error(error);
    $('orbit-error').hidden = false;
    document.querySelector('.orbit').classList.add('is-flat');
}

/* ========== Time control ========== */

function setTime(jd) {
    state.jd = clamp(jd, FIRST_JD, LAST_JD);
    timeChanged = true;
}

function showPlayState() {
    $('orbit-play-text').textContent = state.playing || state.intro ? TEXT.pause : TEXT.play;
}

function setPlaying(playing, stopAt = LAST_JD) {
    const wasRunning = state.playing || state.intro;
    state.intro = null;
    state.playing = playing;
    state.stopAt = stopAt;
    showPlayState();
    if (wasRunning && !playing) {
        announceNext = true;
        timeChanged = true;
    }
}

function setView(name, instant) {
    state.view = name;
    viewButtons.forEach(button => button.setAttribute('aria-pressed', button.dataset.view === name));
    if (view3d) view3d.flyTo(name, instant);
    redraw = true;
}

function setRate(rate) {
    state.rate = rate;
    rateInputs.forEach(input => { input.checked = Number(input.value) === rate; });
}

playButton.addEventListener('click', () => {
    const running = state.playing || state.intro !== null;
    if (!running && state.jd >= LAST_JD) setTime(FIRST_JD);
    setPlaying(!running);
});
range.min = 0;
range.max = LAST_JD - FIRST_JD;
range.addEventListener('input', () => {
    const jd = FIRST_JD + Number(range.value);
    setPlaying(false);
    announceNext = false; // the slider itself already speaks its value
    setTime(jd);
});
range.addEventListener('focus', () => { redraw = true; });
range.addEventListener('blur', () => { redraw = true; });
rateInputs.forEach(input => input.addEventListener('change', () => setRate(Number(input.value))));
viewButtons.forEach(button => button.addEventListener('click', () => setView(button.dataset.view)));
$('orbit-today').addEventListener('click', () => {
    setPlaying(false);
    setTime(todayJd());
    announceNext = true;
});
$('orbit-2061').addEventListener('click', () => {
    setTime(toJd(Date.UTC(2061, 3, 20)));
    setRate(7);
    setView('inner');
    setPlaying(true, toJd(Date.UTC(2061, 10, 1)));
});

function resize() {
    if (view3d) view3d.resize();
    layoutCurve();
    // Resizing clears both canvases, so draw again before the browser paints
    drawCurve();
    if (view3d) view3d.render();
}

/* ========== Main loop: draws only when something changed ========== */

let lastFrame = 0;
function frame(now) {
    const elapsed = Math.min(0.1, (now - lastFrame) / 1000);
    lastFrame = now;

    if (state.intro) {
        const t = clamp((now - state.intro.start) / 4500, 0, 1);
        const eased = t * t * (3 - 2 * t);
        setTime(state.intro.from + (state.intro.to - state.intro.from) * eased);
        if (t === 1) setPlaying(false);
    } else if (state.playing) {
        const next = state.jd + state.rate * elapsed;
        setTime(Math.min(next, state.stopAt));
        if (next >= state.stopAt) setPlaying(false);
    }

    if (timeChanged) {
        const comet = halleyState(state.jd);
        if (view3d) view3d.setTime(state.jd, comet, state.view === 'comet');
        updateReadout(state.jd, comet, planetPosition(2, state.jd));
    }
    const moving = view3d ? view3d.step(now) : false;
    if (timeChanged || redraw) drawCurve();
    if (view3d && (timeChanged || redraw || moving)) view3d.render();
    timeChanged = false;
    redraw = false;
    requestAnimationFrame(frame);
}

$('orbit-panel').hidden = false;
$('orbit-readout').hidden = false;
if (view3d) view3d.setTime(state.jd, halleyState(state.jd), false);
resize();
setView('whole', true);
new ResizeObserver(resize).observe(stage);

// Opening: the comet travels from its last visit to where it is today
if (!reducedMotion.matches) {
    state.intro = { start: performance.now() + 400, from: PERIHELION_1986, to: state.jd };
    showPlayState();
}
requestAnimationFrame(now => {
    lastFrame = now;
    frame(now);
});
