.pragma library
// Sun position and moon phase, low-precision formulas (accurate to ~1°, plenty for a wallpaper).

const RAD = Math.PI / 180;
const J2000 = Date.UTC(2000, 0, 1, 12);

function sun(date, lat, lon) {
    const d = (date.getTime() - J2000) / 86400000;
    const g = (357.529 + 0.98560028 * d) * RAD;
    const q = 280.459 + 0.98564736 * d;
    const L = (q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * RAD;
    const e = (23.439 - 0.00000036 * d) * RAD;
    const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L));
    const dec = Math.asin(Math.sin(e) * Math.sin(L));
    const gmst = ((18.697374558 + 24.06570982441908 * d) % 24 + 24) % 24;
    const H = (gmst * 15 + lon) * RAD - ra;
    const phi = lat * RAD;
    const elev = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H));
    const az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(phi) - Math.sin(phi) * Math.cos(H));
    return { elevation: elev / RAD, azimuth: ((az / RAD) % 360 + 360) % 360, declination: dec / RAD };
}

// Which way the scene looks, in degrees from north: to where the sun is highest that day. South in Europe, north in Australia;
// between the tropics it changes twice a year, at midnight.
function facing(date, lat, lon) {
    const noon = Math.round((date.getTime() - J2000) / 86400000 + lon / 360) - lon / 360;
    return sun(new Date(J2000 + noon * 86400000), lat, lon).declination > lat ? 0 : 180;
}
// degrees to the right (or left, below 0) of the middle of the view
function bearing(az, facing) { return ((az - facing + 180) % 360 + 360) % 360 - 180; }

// age in days since new moon (0..29.53), illuminated fraction 0..1, waxing true/false
function moon(date) {
    const synodic = 29.530588853;
    const ref = Date.UTC(2000, 0, 6, 18, 14);
    const age = (((date.getTime() - ref) / 86400000) % synodic + synodic) % synodic;
    return { age: age, illumination: (1 - Math.cos(2 * Math.PI * age / synodic)) / 2, waxing: age < synodic / 2 };
}

// Where the Moon and the Sun are on the ecliptic of the day, from the centre of the Earth, in degrees; km = distance of the Moon.
// Main terms of Meeus, chapter 47: good to about a minute of arc.
const MOON_LON = [[0, 0, 1, 0, 6.288774], [2, 0, -1, 0, 1.274027], [2, 0, 0, 0, 0.658314], [0, 0, 2, 0, 0.213618], [0, 1, 0, 0, -0.185116], [0, 0, 0, 2, -0.114332], [2, 0, -2, 0, 0.058793], [2, -1, -1, 0, 0.057066], [2, 0, 1, 0, 0.053322], [2, -1, 0, 0, 0.045758],
    [0, 1, -1, 0, -0.040923], [1, 0, 0, 0, -0.03472], [0, 1, 1, 0, -0.030383], [2, 0, 0, -2, 0.015327], [0, 0, 1, 2, -0.012528], [0, 0, 1, -2, 0.01098], [4, 0, -1, 0, 0.010675], [0, 0, 3, 0, 0.010034], [4, 0, -2, 0, 0.008548], [2, 1, -1, 0, -0.007888], [2, 1, 0, 0, -0.006766], [1, 0, -1, 0, -0.005163], [1, 1, 0, 0, 0.004987], [2, -1, 1, 0, 0.004036], [2, 0, 2, 0, 0.003994], [4, 0, 0, 0, 0.003861], [2, 0, -3, 0, 0.003665],
    [0, 1, -2, 0, -0.002689], [2, 0, -1, 2, -0.002602], [2, -1, -2, 0, 0.00239], [1, 0, 1, 0, -0.002348], [2, -2, 0, 0, 0.002236], [0, 1, 2, 0, -0.00212], [0, 2, 0, 0, -0.002069], [2, -2, -1, 0, 0.002048], [2, 0, 1, -2, -0.001773], [2, 0, 0, 2, -0.001595], [4, -1, -1, 0, 0.001215], [0, 0, 2, 2, -0.00111]]
const MOON_LAT = [[0, 0, 0, 1, 5.128122], [0, 0, 1, 1, 0.280602], [0, 0, 1, -1, 0.277693], [2, 0, 0, -1, 0.173237], [2, 0, -1, 1, 0.055413], [2, 0, -1, -1, 0.046271], [2, 0, 0, 1, 0.032573], [0, 0, 2, 1, 0.017198], [2, 0, 1, -1, 0.009266], [0, 0, 2, -1, 0.008822], [2, -1, 0, -1, 0.008216], [2, 0, -2, -1, 0.004324], [2, 0, 1, 1, 0.0042], [2, 1, 0, -1, -0.003359],
    [2, -1, -1, 1, 0.002463], [2, -1, 0, 1, 0.002211], [2, -1, -1, -1, 0.002065], [0, 1, -1, -1, -0.00187], [4, 0, -1, -1, 0.001828], [0, 1, 0, 1, -0.001794], [0, 0, 0, 3, -0.001749], [0, 1, -1, 1, -0.001565], [1, 0, 0, 1, -0.001491], [0, 1, 1, 1, -0.001475], [0, 1, 1, -1, -0.00141], [0, 1, 0, -1, -0.001344], [1, 0, 0, -1, -0.001335], [0, 0, 3, 1, 0.001107], [4, 0, 0, -1, 0.001021]]
const MOON_KM = [[0, 0, 1, 0, -20905.355], [2, 0, -1, 0, -3699.111], [2, 0, 0, 0, -2955.968], [0, 0, 2, 0, -569.925], [0, 1, 0, 0, 48.888], [2, 0, -2, 0, 246.158], [2, -1, 0, 0, -204.586], [2, 0, 1, 0, -170.733], [2, -1, -1, 0, -152.138], [0, 1, -1, 0, -129.62], [1, 0, 0, 0, 108.743], [0, 1, 1, 0, 104.755]]
function pair(date) {
    const T = (date.getTime() + 70000 - J2000) / 86400000 / 36525, L = 218.3164477 + 481267.88123421 * T, D = 297.8501921 + 445267.1114034 * T, M = 357.5291092 + 35999.0502909 * T, m = 134.9633964 + 477198.8675055 * T, F = 93.272095 + 483202.0175233 * T
    const sum = (K, f) => K.reduce((a, [d, s, l, n, q]) => a + q * f((d * D + s * M + l * m + n * F) * RAD), 0)
    return { lon: L + sum(MOON_LON, Math.sin), lat: sum(MOON_LAT, Math.sin), km: 385000.56 + sum(MOON_KM, Math.cos), sun: 280.46646 + 36000.76983 * T + 1.914602 * Math.sin(M * RAD) + 0.019993 * Math.sin(2 * M * RAD) - 0.00569, au: 1.00014 - 0.01671 * Math.cos(M * RAD) }
}

// Lunar eclipse: where the Earth's shadow lies on the Moon, in Moon radii (x towards the east), or null.
function eclipse(date) {
    const p = pair(date), par = Math.asin(6378.14 / p.km) / RAD, r = 0.272481 * par;
    const dx = ((p.sun + 180 - p.lon) % 360 + 540) % 360 - 180, umbra = 1.02 * (0.99834 * par + 0.00244 - 0.2666);
    return Math.hypot(dx, p.lat) < umbra + r ? { x: dx / r, y: -p.lat / r, umbra: umbra / r } : null;
}

// Solar eclipse, as seen from that very place: where the Moon stands on the Sun, in Sun radii (x to the right for whoever looks at it, y up),
// how large it is there (r) and how much of the Sun it hides (cover, 0-1); or null
function sunEclipse(date, lat, lon) {
    const p = pair(date), gap = ((p.lon - p.sun) % 360 + 540) % 360 - 180; if (Math.hypot(gap, p.lat) > 2) return null;
    const d = (date.getTime() - J2000) / 86400000, e = (23.439 - 0.00000036 * d) * RAD, th = ((18.697374558 + 24.06570982441908 * d) % 24 * 15 + lon) * RAD, phi = lat * RAD, f = 0.99330562, C = 6378.14 / Math.sqrt(Math.cos(phi) ** 2 + f * Math.sin(phi) ** 2);
    const eye = [C * Math.cos(phi) * Math.cos(th), C * Math.cos(phi) * Math.sin(th), f * C * Math.sin(phi)];
    const seen = (l, b, km) => {      // from here: distance, and the direction towards the right, up and ahead (south)
        const L = l * RAD, B = b * RAD, y = Math.cos(B) * Math.sin(L), z = Math.sin(B), v = [Math.cos(B) * Math.cos(L), y * Math.cos(e) - z * Math.sin(e), y * Math.sin(e) + z * Math.cos(e)].map((q, i) => q * km - eye[i]);
        const a = v[0] * Math.cos(th) + v[1] * Math.sin(th), n = Math.hypot(v[0], v[1], v[2]), east = (v[1] * Math.cos(th) - v[0] * Math.sin(th)) / n, up = (a * Math.cos(phi) + v[2] * Math.sin(phi)) / n, north = (v[2] * Math.cos(phi) - a * Math.sin(phi)) / n;
        return { n: n, alt: Math.asin(up), az: Math.atan2(east, north) };
    };
    const s = seen(p.sun, 0, p.au * 149597871), m = seen(p.lon, p.lat, p.km), R = Math.asin(696000 / s.n), r = Math.asin(1737.4 / m.n) / R;
    let da = m.az - s.az; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI;
    const x = da * Math.cos(s.alt) / R, y = (m.alt - s.alt) / R, c = covered(Math.hypot(x, y), r);
    return c > 0 ? { x: x, y: y, r: r, cover: c } : null;
}
// how much of a disc of radius 1 is hidden by one of radius r, d away
function covered(d, r) {
    if (d >= 1 + r) return 0;
    if (d <= Math.abs(1 - r)) return Math.min(1, r * r);
    const a = Math.acos((d * d + 1 - r * r) / (2 * d)), b = Math.acos((d * d + r * r - 1) / (2 * d * r));
    return (a - Math.sin(2 * a) / 2 + r * r * (b - Math.sin(2 * b) / 2)) / Math.PI;
}
// one to look at when there is none: q from 0 to 1, from the first bite to the last; dark for a tenth of it
function mockEclipse(q) { const x = (0.5 - q) * 4.2, r = 1.06, y = 0.02; return { x: x, y: y, r: r, cover: covered(Math.hypot(x, y), r) } }
// how far the light has gone towards that of night: the eye hardly sees nine tenths of the Sun missing, then it all happens at once
function dusk(cover) { return Math.max(0, Math.min(1, -Math.log10(Math.max(1e-4, 1 - cover)) / 3)) }
