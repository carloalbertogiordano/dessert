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
    return { elevation: elev / RAD, azimuth: ((az / RAD) % 360 + 360) % 360 };
}

// age in days since new moon (0..29.53), illuminated fraction 0..1, waxing true/false
function moon(date) {
    const synodic = 29.530588853;
    const ref = Date.UTC(2000, 0, 6, 18, 14);
    const age = (((date.getTime() - ref) / 86400000) % synodic + synodic) % synodic;
    return { age: age, illumination: (1 - Math.cos(2 * Math.PI * age / synodic)) / 2, waxing: age < synodic / 2 };
}
