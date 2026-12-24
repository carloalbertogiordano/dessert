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

// Lunar eclipse: where the Earth's shadow lies on the Moon, in Moon radii (x towards the east), or null.
// Moon from the main terms of Meeus, chapter 47: good to a few minutes of time.
function eclipse(date) {
    const T = (date.getTime() + 70000 - J2000) / 86400000 / 36525, s = x => Math.sin(x * RAD), c = x => Math.cos(x * RAD);
    const L = 218.3164477 + 481267.88123421 * T, D = 297.8501921 + 445267.1114034 * T, M = 357.5291092 + 35999.0502909 * T, m = 134.9633964 + 477198.8675055 * T, F = 93.272095 + 483202.0175233 * T;
    const lon = L + 6.288774 * s(m) + 1.274027 * s(2 * D - m) + 0.658314 * s(2 * D) + 0.213618 * s(2 * m) - 0.185116 * s(M) - 0.114332 * s(2 * F) + 0.058793 * s(2 * D - 2 * m) + 0.057066 * s(2 * D - M - m) + 0.053322 * s(2 * D + m) + 0.045758 * s(2 * D - M) - 0.040923 * s(M - m) - 0.03472 * s(D) - 0.030383 * s(M + m);
    const lat = 5.128122 * s(F) + 0.280602 * s(m + F) + 0.277693 * s(m - F) + 0.173237 * s(2 * D - F) + 0.055413 * s(2 * D - m + F) + 0.046271 * s(2 * D - m - F) + 0.032573 * s(2 * D + F);
    const km = 385000.56 - 20905.355 * c(m) - 3699.111 * c(2 * D - m) - 2955.968 * c(2 * D) - 569.925 * c(2 * m);
    const sun = 280.46646 + 36000.76983 * T + 1.914602 * s(M) + 0.019993 * s(2 * M), par = Math.asin(6378.14 / km) / RAD, r = 0.272481 * par;
    const dx = ((sun + 180 - lon) % 360 + 540) % 360 - 180, umbra = 1.02 * (0.99834 * par + 0.00244 - 0.2666);
    return Math.hypot(dx, lat) < umbra + r ? { x: dx / r, y: -lat / r, umbra: umbra / r } : null;
}
