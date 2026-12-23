.pragma library
// The boy with the sign: whether there is a newer version, and what he does to be noticed (parts/Herald.qml, painted by paintHerald in caravans.js)

const VERSION = "1.3"                                             // the same as in metadata.json (tests/test.mjs)
const BRANCH = "gnome"                                             // where this copy comes from
const PUBLISHED = "https://raw.githubusercontent.com/carloalbertogiordano/dessert/" + BRANCH + "/package/metadata.json"
const version = s => typeof s === "string" && /^\d{1,4}(\.\d{1,4}){0,3}$/.test(s) ? s : ""
// the version in what the server sent, or "" if it is anything but a plain version number
function published(text) { try { return version(JSON.parse(text).KPlugin.Version) } catch (e) { return "" } }
function newer(a, b) {
    if (!version(a) || !version(b)) return false
    const p = a.split(".").map(Number), q = b.split(".").map(Number)
    for (let i = 0; i < 4; i++) if ((p[i] || 0) !== (q[i] || 0)) return (p[i] || 0) > (q[i] || 0)
    return false
}

// ---- what he does. Units of the figures: he runs towards +u, the ground is 0. t: seconds since he stood still ----
const PACE = 190, STEP = 110, BRAKE = 1.1, PUSH = 0.7, STAY = 18.2, PIVOT = 60
// value by value: [time, value]..., eased in between. c: the pivot of the sign (60 up its pole), tilt and spin in degrees;
// a, b: the hands, where they are when free, how much they are on the pole (1) and how far up it; crouch, lean, look; cross: a foot over the other; fist: towards the glass
const TRACKS = {
    cu: [[0, 16], [0.4, 6], [3, 6], [3.5, 20], [7.7, 20], [8.2, 14], [12.2, 14], [12.7, 20], [15, 20], [15.4, 25], [17.4, 25], [18, 16]],
    cv: [[0, 72], [0.4, 104], [3, 104], [3.5, 58], [7.7, 58], [8.2, 74], [12.2, 74], [12.7, 58], [17.4, 58], [18, 72]],
    tilt: [[0, -10], [0.4, 0], [3, 0], [3.5, 4], [7.7, 4], [8.2, 0], [12.2, 0], [12.7, 4], [15, 4], [15.4, -7], [17.4, -7], [18, -10]],
    spin: [[8.3, 0], [10, 720]],
    as: [[0, 50], [0.4, 36], [3, 36], [3.5, 50], [15, 50], [15.4, 56], [17.4, 56], [18, 50]],
    bs: [[0, 38], [0.4, 26], [3, 26], [3.5, 38]],
    aw: [[10.5, 1], [10.65, 0], [11.7, 0], [11.9, 1]],
    bw: [[3, 1], [3.4, 0], [7.8, 0], [8.2, 1], [10.5, 1], [10.65, 0], [11.7, 0], [11.9, 1], [12.3, 1], [12.7, 0], [17.4, 0], [17.9, 1]],
    au: [[0, 15]], av: [[0, 84]],
    bu: [[3.2, -12], [3.6, -20], [5.2, -20], [5.6, 2], [7.5, 2], [7.9, 8], [12.3, 8], [12.7, -17], [14.9, -17], [15.4, -9], [17.4, -9]],
    bv: [[3.2, 60], [3.6, 84], [5.2, 84], [5.6, 86], [7.5, 86], [7.9, 80], [12.3, 80], [12.7, 77], [14.9, 77], [15.4, 43], [17.4, 43]],
    crouch: [[0, 0], [0.3, 0], [0.5, 9], [0.62, 0], [1.1, 0], [1.3, 9], [1.42, 0], [1.9, 0], [2.1, 9], [2.22, 0], [2.7, 0], [2.85, 7], [3.1, 0], [10.4, 0], [10.6, 10], [10.8, 0], [11.6, 0], [11.75, 8], [12.1, 0], [17.7, 0], [17.95, 7], [18.2, 0]],
    lean: [[0, 0], [5.4, 0], [5.8, 4], [7.4, 4], [7.8, 0], [12.5, 0], [12.9, -3], [14.8, -3], [15.4, 13], [17.3, 13], [17.6, 0]],
    look: [[0, 0], [5.4, 0], [5.8, 2.5], [7.4, 2.5], [7.8, 0], [10.7, 0], [11, -2], [11.6, -2], [11.9, 0], [15.6, 0], [15.9, 2.5], [16.4, 2.5], [16.7, -3], [17.2, -3], [17.4, 0]],
    cross: [[15.1, 0], [15.6, 1], [17.2, 1], [17.5, 0]]
}
const JUMPS = [[0.6, 0.52, 20], [1.4, 0.52, 20], [2.2, 0.55, 24], [17.38, 0.32, 8]], TOSS = [10.6, 1.15, 105], KNOCKS = [12.95, 13.25, 13.55, 14.1, 14.4, 14.7]      // start, seconds, height
const ease = x => x * x * (3 - 2 * x), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), arc = (t, j) => { const f = clamp((t - j[0]) / j[1], 0, 1); return j[2] * 4 * f * (1 - f) }
function track(T, t) { if (t <= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (t < T[i][0]) return T[i - 1][1] + (T[i][1] - T[i - 1][1]) * ease((t - T[i - 1][0]) / (T[i][0] - T[i - 1][0])); return T[T.length - 1][1] }
// from one side of the screen to the other, with a halt: when he stops, when he leaves again, when it is over
function plan(from, stop, to) { const halt = (stop - from - PACE * BRAKE / 2) / PACE + BRAKE, leave = halt + STAY; return { from: from, stop: stop, halt: halt, leave: leave, long: leave + PUSH + (to - stop - PACE * PUSH / 2) / PACE } }
function pose(p, t) {
    const s = t - p.halt, e = t - p.leave, back = clamp(-s, 0, BRAKE), on = clamp(e, 0, PUSH), o = {}; for (const n in TRACKS) o[n] = track(TRACKS[n], s)
    o.run = s < 0 ? back / BRAKE : on / PUSH
    o.x = s < 0 ? p.stop - PACE * (back * back / BRAKE / 2 + Math.max(0, -s - BRAKE)) : p.stop + PACE * (on * on / PUSH / 2 + Math.max(0, e - PUSH))
    o.phase = (o.x - p.from) / STEP; o.hop = JUMPS.reduce((h, j) => h + arc(s, j), 0)
    o.cv += arc(s, TOSS); o.tilt += 360 * ease(clamp((s - TOSS[0]) / TOSS[1], 0, 1))
    if (s > 3.5 && s < 5.3) o.bu += 8 * Math.sin((s - 3.6) * 11) * Math.min(1, (s - 3.5) * 4, (5.3 - s) * 4)      // waves
    if (s > 5.6 && s < 7.5) o.bv += 3.5 * Math.sin((s - 5.6) * 10) * Math.min(1, (s - 5.6) * 4, (7.5 - s) * 4)     // there, read it
    o.fist = Math.max(0, ...KNOCKS.map(k => 1 - Math.abs(s - k) / 0.13)); return o
}
function onPole(o, s) { const a = o.tilt * Math.PI / 180; return [o.cu + (s - PIVOT) * Math.sin(a), o.cv + (s - PIVOT) * Math.cos(a)] }
function hands(o) { return [["a", o.aw], ["b", o.bw]].map(([h, w]) => { const g = onPole(o, o[h + "s"]); return [o[h + "u"] + (g[0] - o[h + "u"]) * w, o[h + "v"] + (g[1] - o[h + "v"]) * w] }) }
