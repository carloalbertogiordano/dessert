.pragma library
// Bright stars (J2000 right ascension in hours, declination in degrees, visual magnitude)
// and meteor showers, for the real night sky over the configured location.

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
