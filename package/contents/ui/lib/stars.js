.pragma library
// Bright stars (J2000 right ascension in hours, declination in degrees, visual magnitude)
// planets and meteor showers, for the real night sky over the configured location.

const RAD = Math.PI / 180;
const J2000 = Date.UTC(2000, 0, 1, 12);

const BRIGHT = [
    // Orion
    [5.919, 7.41, 0.5], [5.242, -8.20, 0.1], [5.418, 6.35, 1.6], [5.796, -9.67, 2.1],
    [5.679, -1.94, 1.8], [5.604, -1.20, 1.7], [5.533, -0.30, 2.2], [5.585, 9.93, 3.4],
    // Canis Major, Canis Minor, Gemini
    [6.752, -16.72, -1.5], [6.977, -28.97, 1.5], [7.140, -26.39, 1.8], [6.378, -17.96, 2.0], [7.402, -29.30, 2.4],
    [7.655, 5.22, 0.4], [7.453, 8.29, 2.9],
    [7.577, 31.89, 1.6], [7.755, 28.03, 1.1], [6.629, 16.40, 1.9], [6.383, 22.51, 2.9], [7.335, 21.98, 3.5],
    // Taurus, Pleiades, Auriga, Perseus
    [4.599, 16.51, 0.9], [5.438, 28.61, 1.7], [4.477, 15.87, 3.5], [4.330, 15.63, 3.7],
    [3.791, 24.11, 2.9], [3.819, 24.05, 3.6], [3.763, 24.37, 3.7], [3.747, 24.11, 3.9], [3.773, 23.95, 4.2],
    [5.278, 46.00, 0.1], [5.992, 44.95, 1.9], [5.995, 37.21, 2.6],
    [3.405, 49.86, 1.8], [3.136, 40.96, 2.1],
    // Andromeda, Pegasus, Aries, Cassiopeia, Polaris
    [0.140, 29.09, 2.1], [1.162, 35.62, 2.1], [2.065, 42.33, 2.1],
    [23.079, 15.21, 2.5], [23.063, 28.08, 2.4], [0.221, 15.18, 2.8], [21.736, 9.88, 2.4],
    [2.120, 23.46, 2.0], [1.911, 20.81, 2.6],
    [0.675, 56.54, 2.2], [0.153, 59.15, 2.3], [0.945, 60.72, 2.2], [1.430, 60.24, 2.7], [1.907, 63.67, 3.4],
    [2.530, 89.26, 2.0],
    // Ursa Major, Ursa Minor, Draco
    [11.062, 61.75, 1.8], [11.031, 56.38, 2.4], [11.897, 53.69, 2.4], [12.257, 57.03, 3.3],
    [12.900, 55.96, 1.8], [13.399, 54.93, 2.2], [13.792, 49.31, 1.9],
    [14.845, 74.16, 2.1], [15.345, 71.83, 3.0], [17.943, 51.49, 2.2], [17.507, 52.30, 2.8],
    // Leo, Virgo, Bootes, Corona Borealis
    [10.139, 11.97, 1.4], [11.818, 14.57, 2.1], [10.333, 19.84, 2.0], [11.235, 20.52, 2.6],
    [13.420, -11.16, 1.0], [14.261, 19.18, -0.1], [14.750, 27.07, 2.4], [15.578, 26.71, 2.2],
    // Scorpius, Sagittarius, Ophiuchus
    [16.490, -26.43, 1.0], [17.560, -37.10, 1.6], [16.006, -22.62, 2.3], [16.091, -19.81, 2.6],
    [18.403, -34.38, 1.8], [18.921, -26.30, 2.0], [17.582, 12.56, 2.1],
    // Summer triangle, Cygnus, Aquila, Lyra
    [18.616, 38.78, 0.0], [20.690, 45.28, 1.3], [19.846, 8.87, 0.8], [19.771, 10.61, 2.7],
    [20.370, 40.26, 2.2], [20.770, 33.97, 2.5], [19.750, 45.13, 2.9], [19.512, 27.96, 3.1],
    // southern autumn sky
    [22.961, -29.62, 1.2], [0.726, -17.99, 2.0]
];

// peak month (1-12), peak day, zenithal rate, radiant RA (h), radiant dec (deg)
const SHOWERS = [
    ["Quadrantidi", 1, 3, 110, 15.3, 49], ["Liridi", 4, 22, 18, 18.1, 34], ["Eta Aquaridi", 5, 6, 50, 22.5, -1],
    ["Perseidi", 8, 12, 100, 3.2, 58], ["Orionidi", 10, 21, 20, 6.3, 16], ["Leonidi", 11, 17, 15, 10.2, 22],
    ["Geminidi", 12, 14, 150, 7.5, 33]
];

function lst(date, lon) {
    const d = (date.getTime() - J2000) / 86400000;
    return (((18.697374558 + 24.06570982441908 * d) % 24 + 24) % 24) * 15 + lon;
}

// [alt, az] in degrees of a point at (ra hours, dec degrees)
function altAz(ra, dec, lstDeg, lat) {
    const H = (lstDeg - ra * 15) * RAD, d = dec * RAD, p = lat * RAD;
    const alt = Math.asin(Math.sin(p) * Math.sin(d) + Math.cos(p) * Math.cos(d) * Math.cos(H));
    const az = Math.atan2(-Math.sin(H), Math.tan(d) * Math.cos(p) - Math.sin(p) * Math.cos(H));
    return [alt / RAD, ((az / RAD) % 360 + 360) % 360];
}

// bright catalogue plus a fixed field of faint background stars, all on the celestial sphere
let field = null;
function catalogue() {
    if (field) return field;
    field = BRIGHT.slice();
    let seed = 11;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 700; i++)
        field.push([rnd() * 24, Math.asin(2 * rnd() - 1) / RAD, 4.2 + rnd() * 1.8]);
    return field;
}

// ---- planets: mean elements and their change in a century (E. M. Standish, JPL; good for 1800-2050) ----
// a in AU, e, inclination, mean longitude, longitude of the perihelion, of the node; brightness at 1 AU from Sun and Earth, and how it falls with the phase
const EARTH = [[1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0], [0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0]];
const PLANETS = [
    ["mercury", "#E8DCC8", [0.38709927, 0.20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593], [0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081], [-0.42, 0.038, -0.000273, 0.000002]],
    ["venus", "#FFF8E6", [0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255], [0.0000039, -0.00004107, -0.0007889, 58517.81538729, 0.00268329, -0.27769418], [-4.4, 0.0009, 0.000239, -0.00000065]],
    ["mars", "#F2A070", [1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891], [0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343], [-1.52, 0.016, 0, 0]],
    ["jupiter", "#F8E8C8", [5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909], [-0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106], [-9.4, 0.005, 0, 0]],
    ["saturn", "#EED9A4", [9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448], [-0.0012506, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794], [-9.3, 0.044, 0, 0]]
];
function around(el, rate, T) {      // place round the Sun, on the ecliptic of 2000
    const [a, e, i, L, w, n] = el.map((v, k) => v + rate[k] * T), M = ((L - w) % 360) * RAD; let E = M;
    for (let k = 0; k < 8; k++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    const x = a * (Math.cos(E) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E), p = (w - n) * RAD, N = n * RAD, I = i * RAD, u = x * Math.cos(p) - y * Math.sin(p), v = x * Math.sin(p) + y * Math.cos(p);
    return [u * Math.cos(N) - v * Math.cos(I) * Math.sin(N), u * Math.sin(N) + v * Math.cos(I) * Math.cos(N), v * Math.sin(I)];
}
// [{ name, colour, ra hours, dec degrees, mag }], as the stars above
function planets(date) {
    const T = (date.getTime() - J2000) / 86400000 / 36525, H = around(EARTH[0], EARTH[1], T), len = v => Math.hypot(v[0], v[1], v[2]), e = 23.43928 * RAD;
    return PLANETS.map(([name, colour, el, rate, m]) => {
        const p = around(el, rate, T), g = p.map((v, i) => v - H[i]), r = len(p), d = len(g), R = len(H), i = Math.acos(Math.max(-1, Math.min(1, (r * r + d * d - R * R) / (2 * r * d)))) / RAD;
        const y = g[1] * Math.cos(e) - g[2] * Math.sin(e), z = g[1] * Math.sin(e) + g[2] * Math.cos(e);
        return { name: name, colour: colour, ra: ((Math.atan2(y, g[0]) / RAD / 15) + 24) % 24, dec: Math.asin(z / d) / RAD, mag: 5 * Math.log10(r * d) + m[0] + i * (m[1] + i * (m[2] + i * m[3])) };
    });
}

// active shower near its peak: {name, rate 0..1, ra, dec} or null
function shower(date) {
    let best = null;
    for (const [name, m, day, zhr, ra, dec] of SHOWERS) {
        for (const y of [date.getFullYear() - 1, date.getFullYear(), date.getFullYear() + 1]) {
            const dd = Math.abs(date.getTime() - new Date(y, m - 1, day).getTime()) / 86400000;
            if (dd > 3) continue;
            const rate = (zhr / 150) * Math.exp(-dd * dd / 2);
            if (!best || rate > best.rate) best = { name: name, rate: rate, ra: ra, dec: dec };
        }
    }
    return best;
}

// a comet now and then: eight nights out of forty, brightest in the middle. "asked": one for tonight. { ra hours, dec degrees, big 0.35-1 } or null
function comet(date, lon, asked) {
    const EVERY = 40, NIGHTS = 8, days = (date.getTime() - J2000) / 86400000 + lon / 360, n = Math.floor(days / EVERY), r = s => { const v = Math.sin(n * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v) };      // days begin at local noon
    const first = Math.floor(r(1) * (EVERY - NIGHTS)), night = Math.floor(days - n * EVERY) - first; if (!asked && (night < 0 || night >= NIGHTS)) return null
    const q = asked ? 0.5 : (night + 0.5) / NIGHTS, mid = new Date(J2000 + (Math.floor(days) + 0.5 - lon / 360) * 86400000);      // the coming local midnight
    return { ra: ((lst(mid, lon) / 15 + (r(2) - 0.5) * 4 + (r(3) - 0.5) * q) % 24 + 24) % 24, dec: 8 + 22 * r(4) + 6 * (q - 0.5), big: 0.35 + 0.65 * Math.sin(Math.PI * q) };
}
// which way its tail points on the screen, radians clockwise from the right: away from the sun, along the sphere
function tail(alt, az, sunAlt, sunAz) {
    const v = (h, a) => [Math.cos(h * RAD) * Math.sin(a * RAD), Math.cos(h * RAD) * Math.cos(a * RAD), Math.sin(h * RAD)], s = v(sunAlt, sunAz), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const side = [Math.cos(az * RAD), -Math.sin(az * RAD), 0], up = [-Math.sin(alt * RAD) * Math.sin(az * RAD), -Math.sin(alt * RAD) * Math.cos(az * RAD), Math.cos(alt * RAD)];
    return Math.atan2(dot(s, up), -dot(s, side));
}
// the same tail for whoever watches it cross the sky: after midnight the sun is ahead of the comet and the true tail would run before it, which looks like flying backwards.
// Then it is turned over, so that it always streams behind (vx, vy: which way the comet goes on the screen, y down)
function trail(angle, vx, vy) {
    const n = Math.hypot(vx, vy); if (!(n > 0)) return angle;
    const x = Math.cos(angle), y = Math.sin(angle), d = (x * vx + y * vy) / n; return d <= 0 ? angle : Math.atan2(y - 2 * d * vy / n, x - 2 * d * vx / n);
}
