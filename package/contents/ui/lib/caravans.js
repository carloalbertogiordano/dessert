.pragma library
.import "draw.js" as Draw
// Who walks through the desert, and what happens between them. How they are drawn, and why: docs/DRAWING.md
const STANCE = Draw.STANCE, REACH = Draw.REACH, STRIDE = Draw.STRIDE, lifeMix = Draw.lifeMix, lifePath = Draw.lifePath, CAMEL = Draw.CAMEL

let FLAT = null                                                    // one colour for everything, while the lit edge is painted
function lifeRgb(c, a) { return Draw.lifeRgb(FLAT || c, a) }
// paints a figure twice, in the colour of the light and then a hair away from it: one thin lit edge for whoever, whatever they carry
function lit(ctx, x, o, paint) {
    const K = Math.max(0, Math.min(1, o.rimK || 0)); if (K < 0.05) return paint()
    FLAT = lifeMix(o.dark, o.rim, 0.35 + 0.6 * K); paint(); FLAT = null
    ctx.save(); ctx.translate((o.lightX > x ? -1.8 : 1.8) * o.k, 1.4 * o.k); const r = paint(); ctx.restore(); return r
}
function lifeLeg(ctx, hip, foot, l1, l2, bend, w, k) {
    // two-bone leg: hip -> knee -> foot, tapered
    const dx = foot[0] - hip[0], dy = foot[1] - hip[1]
    const d = Math.min(Math.hypot(dx, dy), (l1 + l2) * 0.999), a = Math.atan2(dy, dx)
    const c = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))))
    const kx = hip[0] + l1 * Math.cos(a - bend * c), ky = hip[1] + l1 * Math.sin(a - bend * c)
    const seg = (x0, y0, x1, y1, w0, w1) => {
        const q = Math.atan2(y1 - y0, x1 - x0), s = Math.sin(q), o = Math.cos(q)
        ctx.beginPath()
        ctx.moveTo(x0 + s * w0, y0 - o * w0); ctx.lineTo(x1 + s * w1, y1 - o * w1)
        ctx.lineTo(x1 - s * w1, y1 + o * w1); ctx.lineTo(x0 - s * w0, y0 + o * w0)
        ctx.closePath(); ctx.fill()
    }
    seg(hip[0], hip[1], kx, ky, w * k, 2.7 * k)
    ctx.beginPath(); ctx.arc(kx, ky, 2.75 * k, 0, 6.3); ctx.fill()
    seg(kx, ky, foot[0], foot[1] - 1.5 * k, 2.75 * k, 1.9 * k)
    ctx.beginPath(); ctx.moveTo(foot[0] - 2.6 * k, foot[1]); ctx.quadraticCurveTo(foot[0] - 2.6 * k, foot[1] - 5 * k, foot[0], foot[1] - 5 * k); ctx.quadraticCurveTo(foot[0] + 2.6 * k, foot[1] - 5 * k, foot[0] + 3 * k, foot[1]); ctx.closePath(); ctx.fill()
}

function lifeStep(t, a, b) { const x = Math.max(0, Math.min(1, (t - a) / (b - a))); return x * x * (3 - 2 * x) }
// turns the points beyond u0 round a pivot at the base of the neck
function lifeBend(u, v, pu, pv, u0, range, angle, ears) {      // ears: what stands this far above the pivot turns with the head
    const a = angle * lifeStep(u + (ears ? Math.max(0, v - pv - ears) * 3 : 0), u0, u0 + range), c = Math.cos(a), s = Math.sin(a), x = u - pu, y = v - pv
    return [pu + x * c + y * s, pv - x * s + y * c]
}
function gaitFoot(phase) {
    // phase 0..1 -> [forward offset, lift] in units
    const p = phase - Math.floor(phase)
    if (p < STANCE) return [REACH - 2 * REACH * p / STANCE, 0]
    const u = (p - STANCE) / (1 - STANCE), e = u * u * (3 - 2 * u)
    return [-REACH + 2 * REACH * e, 8 * Math.sin(Math.PI * u)]
}

// one walking camel centred on x; returns the points where the lead rope is tied
function paintCamel(ctx, x, o, phase, load, seed) {
    const k = o.k, dir = o.dir, g = o.ground, col = o.dark
    const far = lifeMix(col, [150, 96, 78], 0.24)
    const yb = g(x - dir * 28 * k), yf = g(x + dir * 28 * k)
    const pitch = Math.atan2(yf - yb, dir * 56 * k * dir) * 0.8 + 0.018 * Math.sin(2 * Math.PI * phase) + 0.17 * (o.neck || 0) * (1 - (o.sit || 0))
    const sit = o.sit || 0, neck = o.neck || 0
    const y = (yb + yf) / 2, bob = 1.3 * Math.sin(4 * Math.PI * phase)
    const nod = 3 * Math.sin(4 * Math.PI * phase + 0.9)
    const cp = Math.cos(pitch), sp = Math.sin(pitch)
    const P = (u, v) => {
        const w = Math.max(0, (u - 42) / 40) * (1 - neck)          // the head swings, the shoulders do not
        if (neck) { const q = lifeBend(u, v, 41, 64, 38, 20, 2.05 * neck); u = q[0]; v = q[1] }
        const a = (u + w * nod * 0.6) * k, b = (v + bob * (1 - sit) + w * nod - 41 * sit) * k
        return [x + dir * (a * cp + b * sp), y + a * sp - b * cp]
    }
    // pacing gait: both legs of a side move almost together, the two sides in opposition
    const leg = (u, v, l1, l2, bend, w, ph) => {
        const f = gaitFoot(phase + ph), go = o.go === undefined ? 1 : o.go, fx = x + dir * (u + f[0] * go) * k
        const fold = sit * (u < 0 ? 34 : 4)
        lifeLeg(ctx, P(u, v), [fx + dir * fold * k, g(fx) - f[1] * go * k], l1 * k, l2 * k, (u < 0 && sit > 0.45 ? 1 : bend) * dir, w, k)
    }
    ctx.fillStyle = lifeRgb(far)
    leg(-27, 61, 33, 32, -1, 7, 0.5); leg(29, 57, 31, 30, 1, 5, 0.38)
    ctx.fillStyle = lifeRgb(col)
    leg(-29, 61, 33, 32, -1, 8.5, 0); leg(27, 57, 31, 30, 1, 5.5, 0.88)
    // tail
    const tw = 3 * Math.sin(2 * Math.PI * (phase + seed))
    ctx.strokeStyle = lifeRgb(col); ctx.lineCap = "round"; ctx.lineWidth = 1.8 * k
    const t0 = P(-36, 74), t1 = P(-41, 64), t2 = P(-40 + tw, 52)
    ctx.beginPath(); ctx.moveTo(t0[0], t0[1]); ctx.quadraticCurveTo(t1[0], t1[1], t2[0], t2[1]); ctx.stroke()
    lifePath(ctx, P, CAMEL)
    if (load === LOADS.bare) return { head: P(76, 89), back: P(-20, 80) }
    // saddle cloth, then packs or a rider
    ctx.fillStyle = lifeRgb(tint(o, load.hot ? HOT : RUST))
    lifePath(ctx, P, [[-20, 84], [-13, 87, -11, 102, -2, 102], [7, 102, 11, 88, 19, 83], [18, 74, 17, 68, 16, 62], [5, 58, -8, 59, -18, 63], [-19, 70, -20, 78, -20, 84]])
    load({ ctx: ctx, P: P, o: o, k: k, col: col, sway: 1.6 * Math.sin(2 * Math.PI * phase), phase: phase })
    return { head: P(76, 89), back: P(-20, 80) }
}

// ======== the people and animals of the caravans ========
const SALT = [214, 206, 192], CLAY = [158, 88, 56], INDIGO = [48, 62, 112], CREAM = [240, 214, 170], RUST = [146, 62, 40], OCHRE = [190, 128, 58], OLIVE = [96, 92, 60]
// the accents: one spot of HOT in a caravan (more at a feast), a little SUN beside it, and the salt, which is its own accent
const HOT = [190, 66, 40], SUN = [236, 206, 156], bright = c => [HOT, SUN, SALT].some(b => b[0] === c[0] && b[1] === c[1] && b[2] === c[2])      // by value: on its way through QML an array becomes another one
// a colour of the caravan in the light of the hour: accents as they are, all the rest in deep tones, near the silhouettes
// how far a motion of w radians per second has gone; on a sheet of poses (o.loop: 0..1 of o.secs) it makes whole turns, so that the last pose meets the first
function turn(o, w) { return o.loop === undefined ? o.t * w : 2 * Math.PI * o.loop * Math.max(1, Math.round(w * o.secs / (2 * Math.PI))) }
function tint(o, c) { return bright(c) ? lifeMix(c, o.dark, o.dim * 0.8) : lifeMix([c[0] * 0.74, c[1] * 0.66, c[2] * 0.58], o.dark, 0.08 + 0.7 * o.dim) }
function stroke(ctx, P, pts, w, col) {
    ctx.strokeStyle = lifeRgb(col); ctx.lineWidth = w; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.beginPath()
    for (let i = 0; i < pts.length; i++) { const q = P(pts[i][0], pts[i][1]); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]) } ctx.stroke()
}
function disc(ctx, P, u, v, r, col) { const q = P(u, v); ctx.fillStyle = lifeRgb(col); ctx.beginPath(); ctx.arc(q[0], q[1], r, 0, 6.3); ctx.fill() }
// a smooth line through the points, and a limb that thins from w0 to w1 along it
function soft(ctx, P, pts, first) {
    const q = pts.map(p => P(p[0], p[1])), z = q[q.length - 1]; if (first) ctx.moveTo(q[0][0], q[0][1]); else ctx.lineTo(q[0][0], q[0][1])
    for (let i = 1; i < q.length - 1; i++) ctx.quadraticCurveTo(q[i][0], q[i][1], (q[i][0] + q[i + 1][0]) / 2, (q[i][1] + q[i + 1][1]) / 2)
    ctx.lineTo(z[0], z[1])
}
function limb(ctx, P, pts, w0, w1, k, col) {
    const n = pts.length - 1, a = [], b = []
    pts.forEach((p, i) => { const q = pts[Math.max(0, i - 1)], r = pts[Math.min(n, i + 1)], d = 2 * Math.hypot(r[0] - q[0], r[1] - q[1]) || 1, w = w0 + (w1 - w0) * i / n, x = (q[1] - r[1]) / d * w, y = (r[0] - q[0]) / d * w; a.push([p[0] + x, p[1] + y]); b.unshift([p[0] - x, p[1] - y]) })
    ctx.fillStyle = lifeRgb(col); ctx.beginPath(); soft(ctx, P, a, true); soft(ctx, P, b); ctx.closePath(); ctx.fill(); disc(ctx, P, pts[n][0], pts[n][1], w1 / 2 * k, col)
}
// cloth flying from a pole top at (u, v): length l, height h, blown backwards
function flag(ctx, P, o, u, v, l, h, col, point) {
    const w = i => (1.5 + 0.12 * o.wind) * l / 44 * Math.sin(turn(o, 5) - i * 1.5) * i * 0.45, top = [], low = []
    for (let i = 0; i <= 6; i++) { const f = i / 6, d = -l * f * 0.22 * Math.max(0, 1 - o.wind / 40); top.push([u - l * f, v + w(i) + d]); low.push([u - l * f, v - h * (point ? 1 - f : 1) + w(i) + d]) }
    ctx.fillStyle = lifeRgb(col); ctx.beginPath()
    soft(ctx, P, top, true); if (!point) { const m = P(top[6][0] + 0.35 * h, (top[6][1] + low[6][1]) / 2); ctx.lineTo(m[0], m[1]) }      // a banner has a swallow tail
    soft(ctx, P, low.reverse()); ctx.closePath(); ctx.fill()
}
function lamp(ctx, P, o, u, v) {
    if (FLAT) return
    const q = P(u, v), f = 0.85 + 0.15 * Math.sin(turn(o, 7) + u * 3 + q[0] * 0.01), r = 46 * o.k
    const g = ctx.createRadialGradient(q[0], q[1], 0, q[0], q[1], r)
    g.addColorStop(0, "rgba(255,190,104," + 0.62 * f * o.glow + ")"); g.addColorStop(0.3, "rgba(240,140,60," + 0.24 * f * o.glow + ")"); g.addColorStop(1, "rgba(220,110,40,0)")
    ctx.fillStyle = g; ctx.fillRect(q[0] - r, q[1] - r, 2 * r, 2 * r)
    ctx.fillStyle = lifeRgb(lifeMix([255, 226, 160], o.dark, 0.35 * (1 - o.glow))); ctx.fillRect(q[0] - 2.2 * o.k, q[1] - 3.2 * o.k, 4.4 * o.k, 6.4 * o.k)
}
// a robed rider seated at (u, v); returns nothing. e = {robe, scarf, lance, banner, shield, veil}
function rider(c, u, v, e) {
    const ctx = c.ctx, o = c.o, k = c.k, Q = (a, b) => c.P(u + a + b * 0.035 * c.sway, v + b)
    ctx.fillStyle = lifeRgb(tint(o, e.robe))
    lifePath(ctx, Q, [[-10, -6], [-11, 12, -7, 30, -1, 35], [6, 33, 10, 22, 11, 12], [18, 5, 20, -10, 17, -25], [12, -28, 6, -22, 3, -8]])
    ctx.fillStyle = lifeRgb(lifeMix(tint(o, e.robe), o.dark, 0.45)); lifePath(ctx, Q, [[-1, 36], [-8, 32, -13, 14, -18 - 0.25 * o.wind, -8], [-12, -13, -5, -11, -1, -7], [2, 8, 4, 22, 5, 33]])      // the cloak
    const up = o.point || o.shade || o.hood || 0, E = o.point ? [16, 36] : o.hood ? [12, 36] : [15, 32], F = o.point ? [27 - 5 * o.aim, 40 + 20 * o.aim] : o.hood ? [3, 48] : [9, 46]; stroke(ctx, Q, [[4, 26], [13 + (E[0] - 13) * up, 14 + (E[1] - 14) * up], [17 + (F[0] - 17) * up, 10 + (F[1] - 10) * up]], 4.2 * k, tint(o, lifeMix(e.robe, o.dark, 0.2)))
    disc(ctx, Q, 1.5, 41, 5.6 * k, o.dark)
    ctx.fillStyle = lifeRgb(tint(o, e.scarf))
    lifePath(ctx, Q, [[-5.5, 39.5], [-8, 49, 4, 52, 8, 44.5], [6, 42.5, 1, 44, -5.5, 39.5]])
    if (e.hat) { ctx.fillStyle = lifeRgb(tint(o, e.scarf)); lifePath(ctx, Q, [[-13, 45], [-4, 42, 8, 43, 16, 46], [9, 48], [8, 57, 3, 55, 1, 56], [-3, 57, -6, 54, -6, 48]]) }
    if (e.whip) stroke(ctx, Q, [[17, 10], [26, 30], [12, 56], [-10, 62], [-26, 54]], 2.2 * k, o.dark)
    if (e.crown) { ctx.fillStyle = lifeRgb(lifeMix(SUN, o.dark, 0.25 * o.dim)); lifePath(ctx, Q, [[-6.5, 45], [-8, 56], [-3.6, 51], [0.6, 59], [4.6, 51], [9, 56], [7.5, 45]]) }
    if (e.gift) { ctx.fillStyle = lifeRgb(lifeMix(SUN, o.dark, 0.3 * o.dim)); lifePath(ctx, Q, [[13, 8], [13, 17], [25, 17], [25, 8]]); disc(ctx, Q, 19, 18.5, 2.6 * k, tint(o, e.gift)) }
    if (e.veil) lifePath(ctx, Q, [[-6, 42], [-9, 36, -8, 32, -5, 30], [0, 33, 5, 33, 7, 37], [4, 39, -1, 40, -6, 42]])
    const fl = (4 + 0.2 * o.wind) * Math.sin(turn(o, 5) + u)
    lifePath(ctx, Q, [[-5, 44], [-12, 43 + fl * 0.4, -16, 38, -19, 37 + fl], [-15, 35, -10, 38, -5, 40]])
    if (e.lance) { stroke(ctx, Q, [[20, -26], [12, 78]], 2 * k, o.dark); ctx.fillStyle = lifeRgb(o.dark); lifePath(ctx, Q, [[10.4, 77], [11.4, 88], [13.6, 77.3]]); flag(ctx, Q, o, 12.4, 74, 24, 10, tint(o, e.lance), true) }
    if (e.banner) { stroke(ctx, Q, [[19, -14], [13, 98]], 2 * k, o.dark); disc(ctx, Q, 13, 99, 2.4 * k, tint(o, OCHRE)); flag(ctx, Q, o, 13.2, 95, 44, 26, tint(o, e.banner), false) }
    if (e.falcon) { const f = Math.max(0, Math.sin(turn(o, 0.7))) > 0.93 ? 6 * Math.abs(Math.sin(turn(o, 14))) : 0
        ctx.fillStyle = lifeRgb(tint(o, [112, 90, 74])); lifePath(ctx, Q, [[15, 11], [13, 18, 14, 25, 18, 27], [22, 28, 23, 24, 22, 21], [22, 16, 19, 10, 12, 3], [13, 7, 14, 9, 15, 11]])
        if (f) lifePath(ctx, Q, [[16, 20], [10, 24 + f, 6, 28 + f, 2, 28 + f * 1.6], [8, 20, 12, 16, 17, 14]]) }
    if (e.shield) { disc(ctx, Q, -5, 10, 10.5 * k, tint(o, e.shield)); disc(ctx, Q, -5, 10, 6.5 * k, lifeMix(tint(o, e.shield), o.dark, 0.4)) }
}
// ---- what a camel can carry ----
const LOADS = {
    salt: c => {                                        // slabs of salt hung on both sides, as in the azalai of Taoudenni
        const { ctx, P, o, k } = c, w = c.sway * 0.7
        ctx.fillStyle = lifeRgb(tint(o, INDIGO)); lifePath(ctx, P, [[-19, 95], [-20, 107, -10, 110, -2, 109], [9, 109, 15, 104, 13, 95]])
        ctx.fillStyle = lifeRgb(tint(o, SALT)); lifePath(ctx, P, [[-26 + w, 91], [15 + w, 93], [14 + w, 58], [-25 + w, 56]])
        ctx.fillStyle = lifeRgb(lifeMix(tint(o, SALT), o.dark, 0.3)); lifePath(ctx, P, [[-26 + w, 91], [-13 + w, 91.6], [-12.5 + w, 56.6], [-25 + w, 56]])
        stroke(ctx, P, [[-25 + w, 74], [14.5 + w, 76]], 2.6 * k, o.dark)
    },
    litter: c => {                                      // the women's palanquin: a cloth tent on a curved frame
        const { ctx, P, o, k } = c, Q = (u, v) => P(u + (v - 90) * 0.05 * c.sway, v)
        ctx.fillStyle = lifeRgb(tint(o, HOT)); lifePath(ctx, Q, [[-33, 84], [-38, 112, -30, 134, -3, 153], [26, 134, 34, 112, 30, 84], [26, 78, 20, 78, 17, 84], [13, 78, 6, 78, 2, 84], [-2, 78, -10, 78, -14, 84], [-18, 78, -28, 78, -33, 84]])
        ctx.fillStyle = lifeRgb(lifeMix(tint(o, HOT), o.dark, 0.38)); lifePath(ctx, Q, [[-33, 84], [-38, 112, -30, 134, -3, 153], [-19, 134, -22, 110, -19, 81], [-24, 78, -30, 79, -33, 84]])
        ctx.fillStyle = lifeRgb(tint(o, SUN)); lifePath(ctx, Q, [[17, 84], [20, 112, 14, 136, -3, 153], [8, 134, 11, 112, 8, 80], [12, 78, 15, 80, 17, 84]])
        ctx.fillStyle = lifeRgb(o.dark); lifePath(ctx, Q, [[-12, 90], [-14, 112, -8, 122, -4, 126], [1, 121, 5, 112, 3, 90]])
        disc(ctx, Q, -3, 154, 3.4 * k, tint(o, SUN))
    },
    tent: c => {                                        // rolled tent, poles sticking out, pots
        const { ctx, P, o, k } = c
        for (const y of [97, 104]) stroke(ctx, P, [[-50, y - 12], [38, y + 3]], 2.6 * k, tint(o, CLAY))
        ctx.fillStyle = lifeRgb(tint(o, INDIGO)); lifePath(ctx, P, [[-26, 100], [-30, 112, -24, 118, -14, 117], [0, 118, 14, 118, 20, 112], [24, 104, 20, 98, 14, 97]])
        ctx.fillStyle = lifeRgb(tint(o, CREAM)); lifePath(ctx, P, [[-22, 92], [-26, 80, -20, 68, -8 + c.sway, 66], [6, 66, 14, 78, 12, 92]])
        disc(ctx, P, 18 + c.sway, 74, 6 * k, tint(o, CLAY))
    },
    jars: c => {
        const { ctx, P, o } = c
        for (const x of [-13, 8]) { const w = c.sway; ctx.fillStyle = lifeRgb(tint(o, CLAY)); lifePath(ctx, P, [[x - 3, 96], [x - 3, 92, x - 10 + w, 90, x - 10 + w, 78], [x - 9 + w, 66, x - 3, 62, x + w, 60], [x + 5, 62, x + 10 + w, 66, x + 10 + w, 78], [x + 10 + w, 90, x + 4, 92, x + 4, 96]]) }
    },
    drums: c => {                                       // kettledrums and their player
        const { ctx, P, o, k } = c; rider(c, 0, 97, { robe: RUST, scarf: CREAM })
        const b = Math.sin(turn(o, 9)) * 7
        ctx.fillStyle = lifeRgb(tint(o, OCHRE)); lifePath(ctx, P, [[14, 104], [13, 90, 20, 82, 27, 82], [35, 82, 41, 90, 40, 104]])
        ctx.fillStyle = lifeRgb(tint(o, CREAM)); lifePath(ctx, P, [[14, 104], [20, 108, 34, 108, 40, 104], [34, 101, 20, 101, 14, 104]])
        stroke(ctx, P, [[15, 116], [28, 109 + Math.max(0, b)]], 2 * k, o.dark); stroke(ctx, P, [[10, 118], [22, 109 + Math.max(0, -b)]], 2 * k, o.dark)
    },
    chests: c => {                                      // books and manuscripts in wooden chests
        const { ctx, P, o, k } = c, w = c.sway * 0.7
        ctx.fillStyle = lifeRgb(tint(o, [120, 76, 44])); lifePath(ctx, P, [[-22 + w, 90], [13 + w, 91], [13 + w, 66], [-22 + w, 65]])
        stroke(ctx, P, [[-22 + w, 82], [13 + w, 83]], 2.4 * k, lifeMix(tint(o, OCHRE), o.dark, 0.5))
        for (const [y, c2, a, b] of [[96, CREAM, -14, 9], [101.5, RUST, -11, 11], [107, INDIGO, -12, 7]]) stroke(ctx, P, [[a, y], [b, y + 0.5]], 4.6 * k, tint(o, c2))
    },
    lampPacks: c => { c.ctx.fillStyle = lifeRgb(tint(c.o, OLIVE)); lifePath(c.ctx, c.P, [[-24, 90], [-27, 76, -22, 63, -8, 62], [8, 62, 15, 76, 12, 92]]); stroke(c.ctx, c.P, [[-20, 92], [-26, 112]], 1.4 * c.k, c.o.dark); lamp(c.ctx, c.P, c.o, -26 + c.sway, 104) },
    bales: c => {                                       // two big sacks and a bundle on top
        const { ctx, P, o } = c, w = c.sway
        ctx.fillStyle = lifeRgb(tint(o, OLIVE)); lifePath(ctx, P, [[-22, 93], [-26, 106, -14, 114, -2, 113], [11, 113, 18, 104, 13, 92]])
        ctx.fillStyle = lifeRgb(tint(o, OCHRE)); lifePath(ctx, P, [[-28, 90], [-33 + w, 76, -29 + w, 59, -13 + w, 57], [3 + w, 55, 16 + w, 62, 15 + w, 78], [15, 89, 8, 96, -5, 97], [-16, 98, -25, 97, -28, 90]])
    },
    rugs: c => {                                        // rolled carpets, one of them bright
        const { ctx, P, o, k } = c, w = c.sway
        ctx.fillStyle = lifeRgb(tint(o, INDIGO)); lifePath(ctx, P, [[-24, 92], [-28 + w, 76, -24 + w, 63, -10 + w, 61], [4 + w, 60, 14 + w, 66, 13 + w, 80], [13, 90, 6, 95, -4, 95], [-14, 95, -22, 95, -24, 92]])
        stroke(ctx, P, [[-24, 105], [15, 107]], 9 * k, tint(o, CREAM)); stroke(ctx, P, [[-32, 95], [22, 98]], 10 * k, tint(o, HOT)); disc(ctx, P, 22, 98, 2.4 * k, lifeMix(tint(o, HOT), o.dark, 0.6))
    },
    bare: () => {}
}
const mounted = (e, hot) => Object.assign(c => rider(c, 0, 98, e), { who: e, hot: hot })      // hot: on a bright saddlecloth

// ---- four-legged animals other than camels ----
const HORSE = [[-34, 56], [-34, 66, -26, 70, -18, 69], [-8, 66, 2, 65, 12, 68], [18, 71, 22, 73, 26, 77], [32, 86, 38, 95, 45, 98], [48, 98.5], [54, 96, 60, 88, 64, 83], [66.5, 80, 64, 76.5, 61, 77],
    [57, 78, 53, 81, 49, 83], [46, 78, 44, 70, 40, 62], [39, 54, 36, 48, 28, 45], [14, 40, -4, 40, -16, 43], [-26, 44, -33, 48, -34, 56]]
const ORYX = [[-34, 58], [-35, 67, -28, 71, -18, 71], [-6, 70, 8, 72, 16, 77], [22, 81, 28, 88, 35, 95], [40, 100, 47, 100, 52, 95.5], [58, 90, 64, 84, 67, 79], [68, 75.5, 65, 73.5, 61, 74.5], [56, 76, 51, 78, 48, 77], [46, 70, 45, 60, 40, 53],
    [34, 45, 22, 43, 10, 43], [-6, 42, -20, 45, -28, 48], [-33, 51, -34, 54, -34, 58]]
const GAZELLE = [[-31, 60], [-33, 68, -26, 72, -17, 71], [-4, 69, 8, 69, 18, 72], [26, 76, 31, 88, 37, 98], [41, 103, 47, 103, 51, 99], [56, 96, 61, 92, 63, 88.5], [63.5, 85.5, 61, 84.5, 57, 85.5], [52, 87, 48, 86, 45, 83], [42, 74, 41, 64, 36, 56],
    [30, 48, 22, 47, 12, 50], [0, 53, -12, 54, -20, 52], [-28, 50, -31, 54, -31, 60]]
const GOAT = [[-34, 58], [-35, 68, -28, 72, -16, 71], [0, 70, 12, 70, 20, 73], [27, 77, 32, 86, 38, 93], [43, 98, 50, 97, 54, 92], [59, 86, 63, 80, 64, 76], [64, 72, 60, 71, 56, 73], [50, 75, 46, 73, 43, 67], [40, 54, 34, 44, 24, 42],
    [6, 38, -14, 38, -24, 42], [-32, 46, -34, 52, -34, 58]]
const SALUKI = [[-32, 60], [-33, 69, -25, 73, -14, 71], [0, 70, 12, 71, 21, 72], [28, 77, 34, 88, 41, 94], [46, 98.5, 52, 98, 55, 94], [59, 91.5, 64, 89.5, 68, 87.5], [70.5, 86, 70, 82.5, 67, 82],
    [61, 81.5, 56, 82, 52, 81], [47, 77, 43, 66, 38, 57], [35, 47, 27, 41, 19, 42.5], [8, 46, -4, 57, -15, 58], [-24, 57, -31, 54, -32, 60]]
const FENNEC = [[-28, 42], [-30, 52, -22, 56, -12, 55], [0, 54, 10, 53, 18, 54], [22, 57, 25, 63, 29, 68], [34, 75, 43, 74, 48, 68.5], [53, 65, 59, 61.5, 63, 59.5], [64.5, 58, 63.5, 56, 61, 56],
    [54, 55.5, 49, 54.5, 45, 53], [40, 47, 36, 41, 30, 38], [20, 33, 8, 34, -4, 36], [-14, 37, -26, 34, -28, 42]]
function paintSaluki(ctx, P, o, k, col, tw, x, run) {
    const silk = tint(o, [142, 88, 54]), fl = run * 9
    stroke(ctx, P, [[-31, 65], [-41, 54], [-52, 51], [-62, 57 + tw], [-66, 66 + tw]], 2.6 * k, col)
    ctx.fillStyle = lifeRgb(silk); lifePath(ctx, P, [[-40, 55], [-46, 48, -58, 42, -66, 54 + tw], [-67, 60 + tw, -67, 64 + tw, -66, 67 + tw], [-62, 58 + tw, -52, 52, -40, 55]])      // feathered tail
    ctx.fillStyle = lifeRgb(col); lifePath(ctx, P, SALUKI)
    lifePath(ctx, P, [[-32, 62], [-35, 52, -32, 42, -27, 37], [-21, 38, -14, 48, -12, 60]])      // haunch
    ctx.fillStyle = lifeRgb(tint(o, [238, 220, 188])); lifePath(ctx, P, [[41, 63], [40, 52, 32, 43, 22, 43], [28, 50, 33, 58, 36, 68]])                                                // pale chest
    ctx.fillStyle = lifeRgb(silk); lifePath(ctx, P, [[43, 95], [36 - fl, 92, 31 - fl, 82 + fl, 32 - fl, 73 + fl], [38 - fl * 0.6, 71 + fl, 46, 80, 49, 93]])                               // long silky ear
    disc(ctx, P, 68, 86, 2.6 * k, o.dark)
}
function paintFennec(ctx, P, o, k, col, tw, x, run, seed) {
    const cream = tint(o, [246, 228, 196]), rust = tint(o, [176, 112, 66]), tip = lifeMix(rust, o.dark, 0.75), tick = Math.sin(turn(o, 0.9) + seed * 20) > 0.96 ? 5 : 0, up = run * 26
    const T = (u, v) => P(u, v + (-u - 26) / 50 * up)
    ctx.fillStyle = lifeRgb(rust); lifePath(ctx, T, [[-24, 51], [-38, 55, -56, 45 + tw, -74, 24 + tw], [-80, 16 + tw, -74, 10 + tw, -66, 12 + tw], [-50, 16, -36, 30, -24, 39]])
    ctx.fillStyle = lifeRgb(tip); lifePath(ctx, T, [[-66, 32 + tw], [-74, 24 + tw, -84, 12 + tw, -76, 9 + tw], [-70, 8 + tw, -63, 10 + tw, -58, 15 + tw]])
    const ear = (a, c, inner) => { ctx.fillStyle = lifeRgb(c); lifePath(ctx, P, [[a - 7, 68], [a - 17, 82, a - 17 - tick, 102, a - 12 - tick, 113], [a - 1, 106, a + 8, 88, a + 8, 71]])
        if (inner) { ctx.fillStyle = lifeRgb(inner); lifePath(ctx, P, [[a - 3, 72], [a - 11, 84, a - 12 - tick, 97, a - 10 - tick, 105], [a - 3, 98, a + 4, 86, a + 4, 73]]) } }
    ear(42, lifeMix(rust, o.dark, 0.25)); ctx.fillStyle = lifeRgb(col); lifePath(ctx, P, FENNEC)
    ctx.fillStyle = lifeRgb(cream); lifePath(ctx, P, [[50, 65], [44, 64, 40, 58, 42, 52], [38, 44, 32, 39, 24, 37], [12, 34, 0, 35, -12, 37], [4, 41, 22, 42, 32, 50], [38, 56, 40, 64, 50, 65]])
    lifePath(ctx, P, [[45, 63], [52, 63, 58, 60, 62, 57.5], [56, 55.5, 48, 54, 42, 53]])
    ear(34, col, lifeMix(cream, rust, 0.35))
    disc(ctx, P, 63, 58.6, 2.8 * k, o.dark)
}
// s = scale, reach = half a step, tail/mane/ears/horns
const BEASTS = {
    horse: { s: 1, reach: 16, col: [88, 48, 32], tail: "long", mane: true, thick: 1 },
    grey: { s: 1, reach: 16, col: [255, 238, 214], tail: "long", mane: true, thick: 1 },
    donkey: { s: 0.74, reach: 13, col: [120, 104, 92], tail: "tuft", ears: 17, thick: 1.05, low: 9 },
    oryx: { s: 0.84, body: ORYX, reach: 13, col: [255, 232, 196], tail: "tuft", horns: "long", thick: 0.85, low: 3, legs: [96, 62, 46] },
    calf: { s: 0.52, body: ORYX, reach: 13, col: [196, 158, 120], tail: "tuft", horns: "bud", thick: 0.9, legs: [120, 82, 60] },
    goat: { s: 0.44, body: GOAT, reach: 14, col: [62, 42, 34], tail: "up", horns: "back", thick: 1.15, shag: true },
    goat2: { s: 0.42, body: GOAT, reach: 14, col: [206, 188, 164], tail: "up", horns: "back", thick: 1.15, shag: true },
    kid: { s: 0.27, body: GOAT, reach: 16, col: [170, 130, 96], tail: "up", thick: 1.1 },
    gazelle: { s: 0.44, body: GAZELLE, reach: 11, col: [150, 92, 56], tail: "tuft", horns: "lyre", thick: 0.75, belly: [236, 218, 190] },
    fennec: { s: 0.33, reach: 9, col: [218, 168, 106], legs: [196, 146, 94], hip: [40, 38], bone: [21, 20], piv: [20, 50], drop: 27, lw: 0.75, paint: paintFennec },
    dog: { s: 0.44, reach: 13, col: [232, 192, 150], legs: [226, 184, 142], hip: [58, 50], bone: [30.5, 27], piv: [26, 64], drop: 40, lw: 0.68, paint: paintSaluki }
}
function paintBeast(ctx, x, o, walked, e, top, seed) {
    const b = BEASTS[e], k = o.k * b.s, dir = o.dir, g = o.ground, phase = (o.gait === undefined ? walked / ((1 + (o.run || 0) * 0.55) * STANCE / (STANCE - 0.27 * (o.run || 0))) : o.gait) / (2 * b.reach / STANCE * k) + seed
    const go = o.go === undefined ? 1 : o.go, run = o.run || 0, stance = STANCE - 0.27 * run, reach = b.reach * (1 + 0.55 * run), sway = Math.min(1, b.s * b.reach / 8)      // quick little steps rock the body less: else it trembles
    const col = tint(o, b.col), legCol = tint(o, b.legs || lifeMix(b.col, [30, 18, 14], 0.35)), far = lifeMix(legCol, o.dark, 0.45)
    const yb = g(x - dir * 28 * k), yf = g(x + dir * 28 * k), pitch = Math.atan2(yf - yb, 56 * k) * 0.8 + 0.012 * sway * Math.sin(4 * Math.PI * phase) + run * 0.13 * Math.sin(2 * Math.PI * (phase - 0.15)) + 0.2 * (o.neck || 0) * (1 - (o.sit || 0))
    const sit = o.sit || 0, neck = o.neck || 0, piv = b.piv || [26, 58], lw = b.lw || 1
    const y = (yb + yf) / 2, bob = 0.9 * sway * Math.sin(4 * Math.PI * phase) + run * 7 * Math.sin(2 * Math.PI * (phase + 0.1)), nod = 2.4 * sway * Math.sin(4 * Math.PI * phase + 0.6) - (b.low || 0), cp = Math.cos(pitch), sp = Math.sin(pitch)
    const at = neck => (u, v) => { const w = Math.max(0, (u - 24) / 36) * (1 - neck); if (neck) { const q = lifeBend(u, v, piv[0], piv[1], piv[0] - 3, 18, 2.1 * neck, b.body ? 24 : 13); u = q[0]; v = q[1] } const a = u * k, c = (v + bob * (1 - sit) + w * nod - (b.drop || 36) * sit) * k; return [x + dir * (a * cp + c * sp), y + a * sp - c * cp] }, P = at(neck)
    const leg = (u, v, l1, l2, bend, w, ph) => {
        const p = phase + ph, q = p - Math.floor(p), st = q < stance, m = (q - stance) / (1 - stance), z = m * m * (3 - 2 * m)
        const fx = x + dir * (u + sit * (u < 0 ? 26 : 4) + (st ? reach - 2 * reach * q / stance : -reach + 2 * reach * z) * go) * k
        lifeLeg(ctx, P(u, v), [fx, g(fx) - (st ? 0 : (7 + 9 * run) * go * Math.sin(Math.PI * m)) * k], l1 * k, l2 * k, (u < 0 && sit > 0.45 ? 1 : bend) * dir, w * lw, k * 0.85 * (0.4 + 0.6 * lw))
    }
    // four-beat walk: hind, then fore of the same side
    ctx.fillStyle = lifeRgb(far); const hh = b.hip || [50, 49], bl = b.bone || [27, 26], R = (a, z) => a + (z - a) * run
    leg(-24, hh[0], bl[0], bl[0], -1, 7, R(0.5, 0.1)); leg(30, hh[1], bl[1], bl[1], 1, 5, R(0.75, 0.62))
    ctx.fillStyle = lifeRgb(legCol); leg(-26, hh[0], bl[0], bl[0], -1, 8.5, 0); leg(28, hh[1], bl[1], bl[1], 1, 5.5, R(0.25, 0.5))
    const tw = 3 * Math.sin(2 * Math.PI * phase + seed * 9), blow = -0.15 * o.wind
    if (b.paint) { b.paint(ctx, P, o, k, col, tw, x, run, seed); return }
    const dk = lifeMix(col, o.dark, 0.6)
    if (b.tail === "long") { ctx.fillStyle = lifeRgb(dk); lifePath(ctx, P, [[-32, 65], [-42 + blow, 64, -46 + blow, 48, -43 + tw + blow, 28], [-38 + tw, 34, -35, 46, -32, 56]]) }
    else if (b.tail === "tuft") { stroke(ctx, P, [[-33, 63], [-38, 52], [-38 + tw, 38]], 2 * k, col); disc(ctx, P, -38 + tw, 35, 3 * k, dk) }
    else if (b.tail === "up") stroke(ctx, P, [[-32, 64], [-39, 72 + tw]], 4 * k, col)
    else if (b.tail === "bush") { ctx.fillStyle = lifeRgb(col); lifePath(ctx, P, [[-32, 66], [-50, 70, -66, 58 + tw, -80, 40 + tw], [-76, 30 + tw, -52, 38, -32, 54]]); disc(ctx, P, -76, 38 + tw, 6 * k, dk) }
    else stroke(ctx, P, [[-33, 62], [-44, 60], [-52, 68 + tw], [-50, 78 + tw]], 2.6 * k, col)
    ctx.fillStyle = lifeRgb(col); lifePath(ctx, P, b.body || HORSE)
    if (b.shag) { lifePath(ctx, P, [[-34, 60], [-36, 44, -30, 34, -22, 33], [-8, 30, 12, 31, 26, 34], [34, 40, 38, 52, 36, 62]]); stroke(ctx, P, [[57, 78], [55, 68]], 3 * k, col) }
    if (b.mane) { ctx.fillStyle = lifeRgb(dk); lifePath(ctx, P, [[46, 101], [38, 99, 28, 88, 20, 71], [18, 66 + blow * 0.3, 25, 66, 30, 74], [35, 84, 41, 92, 46, 96]]) }
    const ear = b.ears || 7; ctx.fillStyle = lifeRgb(col); lifePath(ctx, P, [[42, 96], [42 - ear * 0.3, 98 + ear * 0.7, 43 - ear * 0.2, 98 + ear, 44 - ear * 0.1, 98 + ear], [46, 98 + ear * 0.7, 48, 99, 48, 97]])
    if (b.horns === "long") for (const d of [0, 2.6]) { const h = [P(46 + d, 98), P(38 + d, 122), P(12 + d, 131)]; ctx.strokeStyle = lifeRgb(o.dark); ctx.lineWidth = 2 * k; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(h[0][0], h[0][1]); ctx.quadraticCurveTo(h[1][0], h[1][1], h[2][0], h[2][1]); ctx.stroke() }
    if (b.horns === "back") stroke(ctx, P, [[46, 98], [42, 109], [33, 114]], 3 * k, o.dark)
    if (b.belly) { ctx.fillStyle = lifeRgb(tint(o, b.belly)); lifePath(ctx, P, [[-32, 52], [-18, 50, 10, 48, 34, 54], [30, 47, 18, 41, 8, 41], [-6, 40, -22, 42, -32, 52]]); stroke(ctx, P, [[-28, 54], [30, 54]], 2.4 * k, dk) }
    if (b.horns === "lyre") for (const d of [0, 4]) stroke(ctx, P, [[46 + d, 98], [41 + d, 110], [40 + d, 122], [45 + d, 130]], 2.4 * k, o.dark)
    if (b.horns === "bud") stroke(ctx, P, [[46, 98], [42, 110]], 2 * k, o.dark)
    if (e === "oryx") { ctx.fillStyle = lifeRgb(tint(o, [150, 84, 54])); lifePath(ctx, P, [[24, 75], [32, 86, 38, 95, 43, 97], [47, 88, 45, 76, 40, 62], [38, 54, 34, 49, 28, 46], [22, 54, 21, 66, 24, 75]]); stroke(ctx, P, [[50, 95], [57, 84]], 3.4 * k, o.dark) }
    if (top) {
        ctx.fillStyle = lifeRgb(tint(o, top.hot ? HOT : RUST)); lifePath(ctx, P, [[-16, 69], [-6, 66, 4, 66, 12, 69], [13, 62, 13, 56, 12, 52], [2, 49, -8, 49, -16, 53]])
        top({ ctx: ctx, P: at(0), o: Object.assign({}, o, { k: k }), k: k, col: col, sway: 1.4 * Math.sin(2 * Math.PI * phase), phase: phase })
    }
}
// ---- elephant: heavy columns for legs, a swinging trunk, an ear that fans ----
function paintElephant(ctx, x, o, walked, e, seed) {
    const k = o.k * (e.size || 1), dir = o.dir, g = o.ground, go = o.go === undefined ? 1 : o.go, R = 15, phase = walked / (2 * R / STANCE * k) + seed
    const col = tint(o, [142, 122, 112]), far = lifeMix(col, o.dark, 0.5), yb = g(x - dir * 40 * k), yf = g(x + dir * 24 * k)
    const pitch = Math.atan2(yf - yb, 64 * k) * 0.8, y = (yb + yf) / 2, bob = 1.2 * Math.sin(4 * Math.PI * phase) * go, cp = Math.cos(pitch), sp = Math.sin(pitch)
    const nod = 2.5 * Math.sin(2 * Math.PI * phase) * go
    const P = (u, v) => { const w = Math.max(0, Math.min(1, (u - 26) / 25)), a = u * k, c = (v + bob + w * nod) * k; return [x + dir * (a * cp + c * sp), y + a * sp - c * cp] }
    const leg = (u, v, ph) => {
        const f = gaitFoot(phase + ph), fx = x + dir * (u + f[0] * 0.88 * go) * k, fy = g(fx) - f[1] * 0.6 * go * k, h = P(u, v), kx = (h[0] + fx) / 2 + dir * f[1] * 0.5 * go * k, ky = (h[1] + fy) / 2
        const w = [15, 9.5, 8.5, 10.5].map(q => q * k)
        ctx.beginPath(); ctx.moveTo(h[0] - w[0], h[1]); ctx.quadraticCurveTo(kx - w[1], ky, fx - w[2], fy - 7 * k); ctx.lineTo(fx - w[3], fy); ctx.lineTo(fx + w[3], fy); ctx.lineTo(fx + w[2], fy - 7 * k); ctx.quadraticCurveTo(kx + w[1], ky, h[0] + w[0], h[1]); ctx.closePath(); ctx.fill()
    }
    ctx.fillStyle = lifeRgb(far); leg(-38, 66, 0.5); leg(24, 66, 0.75)
    limb(ctx, P, [[-56, 108], [-65, 96], [-68, 80], [-66 + 4 * Math.sin(turn(o, 1.3) + seed), 60]], 5, 3, k, col)
    ctx.fillStyle = lifeRgb(col)
    lifePath(ctx, P, [[-60, 74], [-66, 102, -50, 124, -22, 126], [-4, 127, 10, 117, 26, 122], [36, 130, 52, 128, 59, 116], [65, 106, 66, 96, 64, 86], [58, 76, 50, 74, 42, 78], [36, 62, 26, 56, 12, 54], [-12, 49, -32, 52, -46, 56], [-56, 60, -60, 66, -60, 74]])
    leg(-42, 66, 0); leg(20, 66, 0.25)
    const sw = 7 * Math.sin(turn(o, 1.1) + seed * 9) + 4 * Math.sin(2 * Math.PI * phase) * go, tr = [], up = Math.max(0, -(o.neck || 0))      // up: the trunk raised
    for (let i = 0; i <= 9; i++) { const f = i / 9; tr.push([56 + 13 * Math.sin(f * 2) + (sw + 9 * up) * f * f, 104 - 90 * f + 6 * f * f * f - 15 * (o.neck || 0) * f * f + 10 * up * f * f * f]) }
    limb(ctx, P, tr, 16, 5, k, col)
    if (!e.young) limb(ctx, P, [[56, 82], [65, 73], [77, 71], [88, 78]], 4.6, 1.6, k, tint(o, SUN))
    const fan = 5 * Math.sin(turn(o, 1.6) + seed * 5)
    ctx.fillStyle = lifeRgb(lifeMix(col, o.dark, 0.22)); lifePath(ctx, P, [[38, 118], [24, 124, 8 - fan, 116, 8 - fan, 98], [8 - fan, 82, 18 - fan, 70, 28, 72], [36, 80, 40, 96, 38, 118]])
    
    if (e.top) {
        ctx.fillStyle = lifeRgb(tint(o, RUST)); lifePath(ctx, P, [[-46, 121], [-30, 128, -8, 128, 6, 120], [7, 100, 6, 88, 4, 78], [-14, 72, -32, 72, -45, 80]])
        const c = { ctx: ctx, P: (u, v) => P(u - 20, v + 34), o: Object.assign({}, o, { k: k }), k: k, col: col, sway: 1.2 * Math.sin(2 * Math.PI * phase), phase: phase }
        e.top(c)
    }
    if (e.mahout) rider({ ctx: ctx, P: P, o: Object.assign({}, o, { k: k }), k: k, sway: 0 }, 27, 126, { robe: CREAM, scarf: RUST })
}
// ---- ostrich ----
function paintOstrich(ctx, x, o, walked, e, seed) {
    const k = o.k * (e.size || 1), dir = o.dir, g = o.ground, go = o.go === undefined ? 1 : o.go, R = 20, phase = walked / (2 * R / 0.5 * k) + seed, y = g(x), bob = 2.5 * Math.sin(4 * Math.PI * phase) * go
    const P = (u, v) => [x + dir * u * k, y - (v + bob) * k], skin = tint(o, [122, 80, 66]), plume = tint(o, e.hen ? [128, 108, 92] : [34, 26, 26]), white = tint(o, SUN)
    const leg = ph => { const p = phase + ph, q = p - Math.floor(p), st = q < 0.5, m = (q - 0.5) * 2, off = (st ? R - 4 * R * q : -R + 2 * R * m * m * (3 - 2 * m)) * go, fx = x + dir * (off + 2) * k
        lifeLeg(ctx, P(-1, 54), [fx, g(fx) - (st ? 0 : 17 * Math.sin(Math.PI * m) * go) * k], 29 * k, 31 * k, -dir, 5, k) }
    ctx.fillStyle = lifeRgb(lifeMix(skin, o.dark, 0.4)); leg(0.5); ctx.fillStyle = lifeRgb(skin); leg(0)
    const nk = 3 * Math.sin(4 * Math.PI * phase + 1) * go, look = 3 * Math.sin(turn(o, 0.8) + seed * 9)
    const n = o.neck || 0, N = [[17, 68], [27, 76], [28 + nk * 0.5, 92], [26 + nk + look * 0.4, 108], [29 + nk + look, 116]].map((p, i) => { const q = [[17, 68], [34, 67], [45, 50], [49, 30], [51, 13]][i]; return [p[0] + (q[0] - p[0]) * n, p[1] + (q[1] - p[1]) * n] })
    const H = (u, v) => { const a = u - 29 - nk - look, b = v - 116, C = Math.cos(1.1 * n), S = Math.sin(1.1 * n); return P(N[4][0] + a * C + b * S, N[4][1] - a * S + b * C) }
    limb(ctx, P, N, 8, 3.4, k, skin)
    ctx.fillStyle = lifeRgb(skin); lifePath(ctx, H, [[25.5 + nk + look, 116], [26 + nk + look, 122, 32 + nk + look, 122, 34 + nk + look, 118.5], [37 + nk + look, 117.5, 40 + nk + look, 116.5, 42 + nk + look, 115], [38 + nk + look, 113.5, 29 + nk + look, 112, 25.5 + nk + look, 116]])
    ctx.fillStyle = lifeRgb(white); lifePath(ctx, P, [[-20, 72], [-30, 84, -40, 76, -40, 66], [-38, 56, -28, 54, -18, 58]])
    ctx.fillStyle = lifeRgb(plume); lifePath(ctx, P, [[22, 68], [18, 82, -4, 86, -18, 79], [-30, 73, -30, 58, -18, 53], [-4, 46, 16, 48, 21, 58]])
    ctx.fillStyle = lifeRgb(white); lifePath(ctx, P, [[-14, 57], [-20, 48, -12, 45, -4, 48], [2, 50, 2, 54, -2, 56]])
}
// ---- light war chariot of the Garamantes, drawn by the horse ahead of it ----
function paintCart(ctx, x, o, walked, e) {
    const k = o.k, dir = o.dir, y = o.ground(x), a = walked / (25 * k), P = (u, v) => [x + dir * u * k, y - (v + 0.8 * Math.sin(a * 2)) * k], wood = tint(o, [116, 72, 42])
    limb(ctx, P, [[4, 32], [34, 42], [64, 53], [104, 60]], 4, 3, k, wood)
    rider({ ctx: ctx, P: P, o: o, k: k, sway: 1.5 * Math.sin(a) }, -4, 58, e)
    ctx.fillStyle = lifeRgb(tint(o, e.cart || RUST)); lifePath(ctx, P, [[-22, 32], [-20, 40, -14, 44, -4, 46], [6, 50, 14, 58, 18, 66], [20, 54, 20, 40, 17, 31]]); stroke(ctx, P, [[-24, 31], [20, 31]], 3 * k, wood)
    const c = P(-2, 25); ctx.strokeStyle = lifeRgb(o.dark); ctx.lineWidth = 3 * k; ctx.beginPath(); ctx.arc(c[0], c[1], 23.5 * k, 0, 6.3); ctx.stroke()
    ctx.lineWidth = 2 * k; for (let i = 0; i < 4; i++) { const r = a * dir + i * Math.PI / 4, q = 23 * k; ctx.beginPath(); ctx.moveTo(c[0] - q * Math.cos(r), c[1] - q * Math.sin(r)); ctx.lineTo(c[0] + q * Math.cos(r), c[1] + q * Math.sin(r)); ctx.stroke() }
    disc(ctx, P, -2, 25, 3.4 * k, tint(o, OCHRE))
}
const seated = (e, hot) => Object.assign(c => rider(c, -2, 69, e), { who: e, hot: hot })
const waterJars = c => { for (const x of [-10, 7]) { c.ctx.fillStyle = lifeRgb(tint(c.o, CLAY)); lifePath(c.ctx, c.P, [[x - 4, 80], [x - 4, 75, x - 12, 73, x - 12, 60], [x - 11, 48, x - 4, 44, x, 43], [x + 5, 44, x + 12, 48, x + 12, 60], [x + 12, 73, x + 5, 75, x + 5, 80]]); stroke(c.ctx, c.P, [[x - 5, 80.5], [x + 6, 80.5]], 2 * c.k, tint(c.o, CREAM)) } }
const bundle = c => { c.ctx.fillStyle = lifeRgb(tint(c.o, CREAM)); lifePath(c.ctx, c.P, [[-22, 72], [-26, 92, -8, 98, 2, 95], [18, 94, 20, 80, 14, 69]]); stroke(c.ctx, c.P, [[-6, 96], [-4, 66]], 1.8 * c.k, c.o.dark) }

// ---- a person on foot. e = {robe, scarf, size, staff, lamp, jar, banner, parasol, pack, veil, flute} ----
function paintPerson(ctx, x, o, walked, e, seed) {
    if (e.paint) return e.paint(ctx, x, o, walked, e, seed)
    const go = o.go === undefined ? 1 : o.go, z = e.size || 1, k = o.k * z, dir = o.dir, y = o.ground(x), phase = walked / (46 * k) + seed, sw = Math.sin(2 * Math.PI * phase)
    const lean = e.pack ? 8 : 3 * go, bob = 0.8 * Math.cos(4 * Math.PI * phase) * go + (e.dance ? 5 * Math.abs(Math.sin(turn(o, 5) + seed * 6)) : 0), kneel = o.kneel || 0, bow = o.bow || 0, lie = o.lie || 0, lc = Math.cos(1.5 * lie), ls = Math.sin(1.5 * lie)
    const P = (u, v) => {
        const q = Math.max(kneel || lie ? 1 : -9, v - 25 * kneel), h = Math.max(0, q - 28)
        const a = u + lean * q / 80 + bow * h * 0.75, c = q - bow * h * 0.32
        return [x + dir * (a * lc + c * ls) * k, y - (Math.max(lie ? 2.5 : -99, c * lc - a * ls + 5 * lie) + bob) * k]
    }
    const robe = tint(o, e.robe), scarf = tint(o, e.scarf), arm = lifeMix(robe, o.dark, 0.3)
    // the staff stays planted when its owner kneels, and falls when they fall
    const staff = () => { const st = 9 * Math.cos(Math.PI * phase * 2), f = Math.min(1, 4 * Math.max(kneel, lie)), a = 1.61 * lie - 0.05, foot = P(15 - st * 0.6, 1), tip = P(10 + st * 0.4, 88), G = (u, v) => [x + dir * u * k, y - v * k], g0 = G(16, 1.2), g1 = G(16 + 87 * Math.sin(a), 1.2 + 87 * Math.cos(a)), mix = (p, q) => [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]
        stroke(ctx, (u, v) => v ? mix(tip, g1) : mix(foot, g0), [[0, 0], [0, 1]], 2 * k, o.dark) }
    if (e.staff && lie) staff()
    if (lie > 0.8) {      // face down on the sand, one arm stretched ahead, the cloth stirring in the wind
        const Q = (u, v) => [x + dir * u * k, o.ground(x + dir * u * k) - v * k], w = (1 + 0.05 * o.wind) * Math.sin(turn(o, 3) + seed * 7)
        if (e.spear) stroke(ctx, Q, [[4, 1.5], [104, 2]], 2 * k, o.dark)
        if (e.shield) { const c = Q(24, 1); ctx.fillStyle = lifeRgb(tint(o, e.shield)); ctx.beginPath(); oval(ctx, c[0], c[1], 15 * k, 4 * k); ctx.fill() }
        stroke(ctx, Q, [[10, 3], [-3, 2], [-7, 4]], 3.8 * k, o.dark); stroke(ctx, Q, [[62, 6], [74, 2.5], [87, 1.8]], 3.6 * k, arm)
        ctx.fillStyle = lifeRgb(robe); lifePath(ctx, Q, [[3, 0], [2, 5 + w, 8, 9 + w, 18, 9], [28, 9, 34, 14, 44, 14.5], [54, 15, 62, 13, 66, 8], [68, 4, 67, 1, 66, 0]])
        ctx.fillStyle = lifeRgb(arm); lifePath(ctx, Q, [[8, 0], [22, 5, 38, 6, 54, 3], [58, 2, 60, 1, 62, 0]])
        disc(ctx, Q, 70, 6, 5.4 * k, o.dark); ctx.fillStyle = lifeRgb(scarf); lifePath(ctx, Q, [[64, 5], [63, 12, 70, 14, 75, 10], [76, 7, 72, 7, 64, 5]]); lifePath(ctx, Q, [[65, 9], [58, 13 + w, 52, 12 + w, 46, 15 + 1.5 * w], [52, 17 + w, 60, 16, 67, 12]])
        return
    }
    if (kneel < 0.5) for (const s of [1, -1]) {
        if (lie > 0.4) { stroke(ctx, P, [[s * 2, 24], [s * 3, 1]], 4 * k, o.dark); continue }
        const fx = x + dir * (12 * go * s * sw + s * 2.5 * (1 - go)) * k, lift = Math.max(0, s * Math.cos(2 * Math.PI * phase)) * 4 * k * go, a = P(0, 30)
        ctx.strokeStyle = lifeRgb(o.dark); ctx.lineCap = "round"; ctx.lineWidth = 4 * k
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(fx, o.ground(fx) - lift - 2 * k); ctx.stroke()
    }
    if (e.pack) { ctx.fillStyle = lifeRgb(tint(o, OLIVE)); lifePath(ctx, P, [[-4, 66], [-14, 68, -20, 58, -17, 46], [-14, 40, -8, 40, -5, 44]]) }
    const hem = 3.5 * sw * go, blow = -0.12 * o.wind * (1 + 0.4 * Math.sin(turn(o, 4) + seed * 7))
    ctx.fillStyle = lifeRgb(robe)
    lifePath(ctx, P, [[-5, 68], [-8, 50, -11, 30, -12 + hem + blow, 11], [-4, 8, 5, 8, 11 + hem, 11], [10, 32, 8.5, 52, 6.5, 67], [3, 72, -2, 72, -5, 68]])
    if (!e.veil && !e.pack) { ctx.fillStyle = lifeRgb(lifeMix(robe, o.dark, 0.5)); lifePath(ctx, P, [[4, 70], [0, 74, -5, 72, -7, 66], [-11, 52, -14, 40, -17 + hem * 0.6 + blow * 1.7, 24], [-11, 20, -4, 23, -1 + hem * 0.4, 28], [1, 44, 3, 58, 4, 70]]) }      // the cloak
    const la = 0.62 * (o.look || 0), lk = Math.cos(la), ln = Math.sin(la), H = la ? (u, v) => v > 71 ? P(-1 + (u + 1) * lk - (v - 71) * ln, 71 + (u + 1) * ln + (v - 71) * lk) : P(u, v) : P      // the head thrown back
    disc(ctx, H, 1, 76, 5.4 * k, o.dark)
    ctx.fillStyle = lifeRgb(scarf)
    if (e.veil) lifePath(ctx, H, [[-15 + blow * 2.2, 38], [-12 + blow, 56, -11, 82, 0, 84.5], [7, 84.5, 9, 79, 5.5, 76.5], [3, 70, 5, 60, 4, 50], [-2, 46, -8 + blow, 44, -15 + blow * 2.2, 38]])
    else {
        lifePath(ctx, H, [[-5.5, 74.5], [-8, 84, 4, 87, 7.8, 79.5], [6, 77.5, 1, 79, -5.5, 74.5]])
        if (!(e.size < 0.8)) { const w = blow * (1 + 0.5 * Math.sin(turn(o, 5) + seed * 9)); lifePath(ctx, H, [[-5.5, 79], [-8 + w, 77, -9 + w, 70, -9 + w * 1.6, 63], [-6 + w, 67, -4.5, 71, -3, 74]]) }      // its loose end
    }
    const hand = (u, v) => stroke(ctx, P, [[2, 61], [u * 0.6 + 2, (v + 61) / 2 - 3], [u, v]], 3.4 * k, arm)
    if (o.reach) hand(20, 40)
    const lifted = (q, e, h) => stroke(ctx, P, [[2, 61], [7 + (e[0] - 7) * q, 50 + (e[1] - 50) * q], [8 + (h[0] - 8) * q, 42 + (h[1] - 42) * q]], 3.4 * k, arm)      // from the side of the body up to where it is wanted
    if (o.point) { const aim = o.aim || 0; lifted(o.point, [15, 64 + 12 * aim], [29 - 7 * aim, 69 + 25 * aim]) }      // straight ahead, aim is left out (poseOf)
    if (o.shade) { lifted(o.shade, [15, 68], [9, 81]); if (o.shade > 0.8) stroke(ctx, P, [[7, 82], [14, 82.5]], 2.6 * k, o.dark) }
    if (o.hi) lifted(o.hi, [12, 76], [10 + 5 * Math.sin(turn(o, 8) + seed * 5) * o.hi, 98])
    if (o.hood) lifted(o.hood, [13, 70], [2, 84])
    if (e.staff && !lie) { hand(11, 50); staff() }
    if (e.lamp) { hand(14, 48); lamp(ctx, P, Object.assign({}, o, { k: k }), 15 + sw, 38) }
    if (e.jar) { hand(4, 82); ctx.fillStyle = lifeRgb(tint(o, CLAY)); lifePath(ctx, P, [[-3, 83], [-10, 86, -10, 98, -3, 100], [-3, 104], [4, 104], [4, 100], [11, 98, 11, 86, 4, 83]]) }
    if (e.banner) { hand(10, 54); stroke(ctx, P, [[12, 22], [8, 142]], 2 * k, o.dark); disc(ctx, P, 8, 144, 2.6 * k, tint(o, OCHRE)); flag(ctx, P, o, 8.3, 139, 42, 30, tint(o, e.banner), false) }
    if (e.parasol) { hand(10, 58); stroke(ctx, P, [[11, 40], [6, 134]], 2 * k, o.dark); ctx.fillStyle = lifeRgb(tint(o, e.parasol)); lifePath(ctx, P, [[-28, 126], [-22, 146, 32, 147, 40, 128], [28, 131, 18, 128, 6, 131], [-6, 127, -16, 130, -28, 126]]) }
    if (o.wave) { const w = 4 * Math.sin(turn(o, 8) + seed * 5); hand(10 + w, 98) }
    else if (e.wave) hand(8 + 5 * Math.sin(turn(o, 5) + seed), 96)
    if (e.spear) { const st = 5 * Math.cos(2 * Math.PI * phase) * go; hand(12, 52); stroke(ctx, P, [[15 - st, 4], [11 + st * 0.3, 118]], 2 * k, o.dark); ctx.fillStyle = lifeRgb(tint(o, SALT)); lifePath(ctx, P, [[9.4 + st * 0.3, 117], [11 + st * 0.35, 129], [13 + st * 0.3, 117.4]]) }
    if (e.shield) { ctx.fillStyle = lifeRgb(tint(o, e.shield)); lifePath(ctx, P, [[-5, 60], [6, 62, 10, 54, 9.5, 44], [9, 32, 5, 25, 1, 21], [-6, 26, -9, 36, -8.5, 46], [-8, 54, -7, 58, -5, 60]]); disc(ctx, P, 0.6, 43, 2.2 * k, tint(o, OCHRE)) }
    if (e.tambourine) { const b = Math.sin(turn(o, 9) + seed * 4); hand(11, 78 + 2 * b); disc(ctx, P, 13, 86 + 2 * b, 8 * k, tint(o, CREAM)); disc(ctx, P, 13, 86 + 2 * b, 6 * k, tint(o, [198, 160, 112])) }
    if (e.flute) { hand(14, 67); stroke(ctx, P, [[4, 73], [20, 64]], 2 * k, tint(o, OCHRE)) }
}

// the shepherd of the visitors: he can run, rage at the sky with his staff in the air, jump for joy, scratch his head. o = {rage, joy, scratch: 0-1, shake: -1..1}
function paintHerder(ctx, x, o, walked, e, seed) {
    const k = o.k, dir = o.dir, y = o.ground(x), go = o.go === undefined ? 1 : o.go, r = Math.min(1, (o.run || 0) * 1.15), rage = o.rage || 0, joy = o.joy || 0, sh = o.shake || 0, up = Math.max(rage, joy), kneel = o.kneel || 0, bow = o.bow || 0
    const phase = walked / (46 * k) + seed, sw = Math.sin(2 * Math.PI * phase), mid = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], bob = 0.8 * Math.cos(4 * Math.PI * phase) * go + 4 * r * Math.max(0, Math.sin(4 * Math.PI * phase)), lean = 3 * go + 11 * r - 4 * rage * (1 - r)
    const P = (u, v) => { const q = kneel ? Math.max(1, v - 25 * kneel) : v, h = Math.max(0, q - 28); return [x + dir * (u + lean * q / 80 + bow * h * 0.75) * k, y - (q - bow * h * 0.32 + bob) * k] }, G = (u, v) => [x + dir * u * k, y - v * k]
    const robe = tint(o, e.robe), scarf = tint(o, e.scarf), arm = lifeMix(robe, o.dark, 0.3), fill = (col, F, p) => { ctx.fillStyle = lifeRgb(col); lifePath(ctx, F, p) }, hand = (u, v) => stroke(ctx, P, [[2, 61], [u * 0.6 + 2 + 5 * (v > 80), (v + 61) / 2 - 3], [u, v]], 3.4 * k, arm)
    if (r > 0.3) kick(ctx, x - dir * 6 * k, o, Math.round(10 * r), 60, 20, 14)
    if (up > 0.02) { const f = mid([5, 46], [20 + 3 * sh, 72 - 8 * sh], up); hand(f[0], f[1]); disc(ctx, P, f[0], f[1], 2.5 * k, o.dark) }      // the fist
    if (kneel < 0.5) for (const s of [1, -1]) {
        const g = runLeg(phase - 0.25 * s), stamp = 9 * rage * (1 - go) * Math.max(0, s * sh), F = mid([12 * go * s * sw + s * 2.5 * (1 - go), 2 + Math.max(0, s * Math.cos(2 * Math.PI * phase)) * 4 * go + stamp], [g.foot[0] + 3, 38 + g.foot[1] + bob], r), K = mid([F[0] / 2 + stamp * 0.6, 18 + stamp * 0.5], [g.knee[0] + 3, 38 + g.knee[1] + bob], r)
        stroke(ctx, G, [[lean * 0.45, 34 + bob], K, F, [F[0] + 4 * r, F[1] + 1]], (4 + 1.6 * r) * k, s < 0 ? lifeMix(o.dark, robe, 0.12) : o.dark) }
    const hem = 3.5 * sw * go * (1 + r), blow = -0.12 * o.wind * (1 + 0.4 * Math.sin(turn(o, 4) + seed * 7)) - 9 * r, low = 11 + 13 * r
    fill(robe, P, [[-5, 68], [-8, 50, -11, 30 + 5 * r, -12 + hem + blow, low], [-4, low - 3, 5, low - 3, 11 + hem, low + 2 * r], [10, 32, 8.5, 52, 6.5, 67], [3, 72, -2, 72, -5, 68]])
    fill(lifeMix(robe, o.dark, 0.5), P, [[4, 70], [0, 74, -5, 72, -7, 66], [-11, 52, -14, 40 + 6 * r, -17 + hem * 0.6 + blow * 1.7, 24 + 14 * r], [-11, 20 + 14 * r, -4, 23 + 8 * r, -1 + hem * 0.4, 28 + 5 * r], [1, 44, 3, 58, 4, 70]])
    // the head goes back to shout, and looks down at what he examines
    const w = -0.5 * rage - 0.3 * joy - 0.05 * rage * sh, c = Math.cos(w), n = Math.sin(w), H = (u, v) => P(u * c + (v - 71) * n, 71 + (v - 71) * c - u * n), blw = blow * (1 + 0.5 * Math.sin(turn(o, 5) + seed * 9))
    disc(ctx, H, 1, 76, 5.4 * k, o.dark)
    fill(scarf, H, [[-5.5, 74.5], [-8, 84, 4, 87, 7.8, 79.5], [6, 77.5, 1, 79, -5.5, 74.5]]); fill(scarf, H, [[-5.5, 79], [-8 + blw, 77, -9 + blw, 70, -9 + blw * 1.6, 63], [-6 + blw, 67, -4.5, 71, -3, 74]])
    if (up > 0.3) { fill(o.dark, H, [[2, 73], [5, 74], [8.5, 71 - 1.5 * rage], [5, 68.5 - 1.5 * rage]]); disc(ctx, H, 5.6, 73, (1.1 + 0.8 * Math.abs(sh)) * k, tint(o, HOT)) }      // a mouth wide open
    if (o.scratch) { const f = mid([9, 50], [4 + 2 * sh, 85 + sh], o.scratch); hand(f[0], f[1]) }
    if (o.reach) hand(20 + 5 * sh, 41 + 1.5 * sh)
    const st = 9 * Math.cos(2 * Math.PI * phase) * go, q = 1.05 * rage + 0.35 * joy * (1 - rage) + 0.3 * sh * up, h = mid([11, 50], [13 + 3 * sh, 101 + 2 * sh], up), F = kneel ? G : P
    if (!kneel) hand(h[0], h[1])
    stroke(ctx, F, [mid([15 - st * 0.6, 1], [h[0] - 20 * Math.sin(q), h[1] - 20 * Math.cos(q)], up), mid([10 + st * 0.4, 88], [h[0] + 66 * Math.sin(q), h[1] + 66 * Math.cos(q)], up)], 2 * k, o.dark)
}
// what comes back in place of the goat: a costume with the stitches in sight, horns on a strap, two eyes too large, an antenna. o.tall: 0 on four legs, 1 when it forgets, on two
function paintImpostor(ctx, x, o, walked) {
    const k = o.k, dir = o.dir, y = o.ground(x), T = o.tall || 0, go = o.go === undefined ? 1 : o.go, ph = 2 * Math.PI * walked / (30 * k), th = 1.32 * T, c = Math.cos(th), n = Math.sin(th), hop = 1.6 * Math.abs(Math.sin(ph)) * go
    const G = (u, v) => [x + dir * u * k, y - v * k], hx = -11 + 9 * T, hy = 20 + 2 * T + hop, B = (a, b) => G(hx + a * c - b * n, hy + a * n + b * c), at = (a, b) => [hx + a * c - b * n, hy + a * n + b * c]
    const W = tint(o, [226, 208, 180]), D = lifeMix(W, o.dark, 0.6), S = lifeMix([124, 206, 146], o.dark, 0.45 * o.dim), S2 = lifeMix(S, o.dark, 0.35), fill = (col, F, p) => { ctx.fillStyle = lifeRgb(col); lifePath(ctx, F, p) }
    // legs of its own under the cloth, both of one side together: no goat walks like that
    for (const s of [-1, 1]) { const col = s < 0 ? S2 : S, a = Math.sin(ph + (s < 0 ? Math.PI : 0)) * go, l = Math.max(0, Math.cos(ph + (s < 0 ? Math.PI : 0))) * go, f = hx + 6 * a + 1.5 * s, m = at(23, -3)
        stroke(ctx, G, [[hx, hy - 3], [f * 0.5 + hx * 0.5 + 2, 11 + l * 2], [f, 1.2 + 4 * l], [f + 4, 1.2 + 4 * l]], 2.8 * k, col)
        const g = [m[0] + 6 * a + s, 1.2 + 4 * l], q = [m[0] + 10 + 3 * a, m[1] - 9 + 3 * s], e = [g[0] + (q[0] - g[0]) * T, g[1] + (q[1] - g[1]) * T]; stroke(ctx, G, [m, [(m[0] + e[0]) / 2 - 1.5 + 3 * T, (m[1] + e[1]) / 2 - 3 * T], e, [e[0] + 3, e[1] + 2 * T]], 2.6 * k, col) }
    stroke(ctx, B, [[-5, 5], [-10, 10], [-9, 15]], 1.4 * k, o.dark); disc(ctx, B, -9, 15.5, 2.8 * k, W)
    fill(W, B, [[-7, 4], [-6, 11, 4, 10, 12, 10], [20, 10, 28, 12, 30, 6], [32, -2, 29, -6, 25, -7], [21, -4, 18, -8, 14, -6], [9, -9, 6, -5, 1, -7], [-3, -8, -8, -5, -7, 4]])
    stroke(ctx, B, [[12, 10], [11, 3], [13, -6]], 1 * k, D); for (const v of [7, 3.5, 0, -3.5]) stroke(ctx, B, [[9.6, v], [14, v + 0.6]], 1 * k, D); fill(D, B, [[17, 5], [22, 6], [23, 1], [18, 0]])      // a seam and a patch
    // the head: always level, whatever the body does
    const N = at(29, 7), nod = 1.4 * Math.sin(ph * 2) * go, H = (u, v) => G(N[0] + 3 + u, N[1] + 6 + v + nod)
    limb(ctx, G, [at(26, 3), [N[0] + 1, N[1] + 2], [N[0] + 3, N[1] + 5 + nod]], 10, 8, k, W)
    stroke(ctx, H, [[-2, 7], [-5, 14], [-3 + Math.sin(turn(o, 5)), 19]], 1.1 * k, S); disc(ctx, H, -3 + Math.sin(turn(o, 5)), 20, 2 * k, lifeMix([170, 255, 200], o.dark, 0.1))
    fill(o.dark, H, [[1, 7], [0, 13, -4, 16, -8, 16], [-4, 13, -3, 10, -2, 7]]); fill(o.dark, H, [[4, 7], [8, 11, 13, 12, 15, 9], [11, 9, 8, 7, 7, 5]])      // one horn has slipped
    fill(W, H, [[-7, 1], [-7, 9, 6, 11, 8, 4], [10, 2, 15, 0, 15, -3], [14, -6, 8, -6, 4, -6], [-3, -7, -7, -5, -7, 1]]); fill(W, H, [[-5, 4], [-11, 4, -13, 0, -12, -3], [-8, -2, -6, 0, -4, 2]]); stroke(ctx, H, [[-6, -3], [-1, 8]], 1 * k, D)
    stroke(ctx, H, [[13, -4], [14, -9]], 1.6 * k, D)
    for (const u of [0.6, 7.4]) { const q = H(u, 2.4); ctx.fillStyle = lifeRgb(lifeMix([14, 20, 22], o.dark, 0.3)); ctx.beginPath(); oval(ctx, q[0], q[1], 3 * k, 4.2 * k); ctx.fill(); disc(ctx, H, u + 1, 4, 1.1 * k, lifeMix([210, 255, 226], o.dark, 0.1)) }
}

// ======== the caravans ========
// each unit: [what, distance behind the one ahead (units), details...]; speed 1 = the pace of a loaded camel; often = how likely it is
const person = (gap, e) => ({ t: "person", gap: gap, e: e }), camel = (gap, load, rope, size) => ({ t: "camel", gap: gap, load: load, rope: rope !== false, size: size }), beast = (gap, kind, top) => ({ t: "beast", gap: gap, kind: kind, top: top })
const elephant = (gap, e) => ({ t: "elephant", gap: gap, e: e }), ostrich = (gap, e) => ({ t: "ostrich", gap: gap, e: e }), cart = (gap, e) => ({ t: "cart", gap: gap, e: e }), other = (gap, e) => ({ t: "other", gap: gap, e: e })      // other: draws itself (e.paint) on a sheet with cells of e.box, and has no gestures
const CORD = 138, BACK = 54      // from the pilot to his prisoner; how much of it he walks back
const man = (robe, scarf, more) => Object.assign({ robe: robe, scarf: scarf }, more)
const CARAVANS = [
    { id: "merchants", name: "Merchants", text: "Cloth and spices, the owner in the saddle and the guide in front.", often: 5, speed: 1, units: [person(0, man([70, 44, 34], CREAM, { staff: true })), camel(100, LOADS.bales), camel(146, mounted({ robe: INDIGO, scarf: SUN }, true), true, 1.06), person(96, man(OCHRE, CREAM, { size: 0.7 })), camel(72, LOADS.rugs, true, 0.95), camel(178, LOADS.bales), person(88, man([80, 52, 40], INDIGO, { staff: true }))] },
    { id: "salt", name: "Salt caravan", text: "The azalai: a long line carrying slabs of rock salt.", often: 3, speed: 1, units: [person(0, man(INDIGO, CREAM, { staff: true })), camel(100, LOADS.salt, true, 1.04), camel(148, LOADS.salt), camel(140, LOADS.salt, true, 0.96), camel(156, LOADS.salt), person(112, man([80, 52, 40], INDIGO, { staff: true })), camel(76, LOADS.salt, true, 0.98), camel(144, LOADS.salt), camel(152, LOADS.bales, true, 0.95), camel(196, mounted({ robe: INDIGO, scarf: CREAM, veil: true }), false, 1.03)] },
    { id: "nomads", name: "Nomad family", text: "The whole house on the move: palanquin, tent, children, goats and the dog.", often: 4, speed: 0.95, units: [beast(0, "dog"), person(92, man(INDIGO, INDIGO, { staff: true })), camel(96, LOADS.litter, true, 1.05), person(112, man(RUST, INDIGO, { veil: true, jar: true })), person(34, man(OCHRE, CREAM, { size: 0.62 })), camel(108, LOADS.tent, false, 0.97), person(112, man([90, 60, 48], RUST, { size: 0.52 })), beast(40, "goat"), beast(31, "goat2"), beast(44, "kid"), beast(27, "goat")] },
    { id: "camel_riders", name: "Camel riders", text: "The patrol on fast camels, with lances and pennants.", often: 2, speed: 1.55, units: [camel(0, mounted({ robe: INDIGO, scarf: CREAM, veil: true, banner: HOT }), false, 1.05)].concat([[176, 1], [122, 0.97], [134, 1.02], [186, 0.98], [118, 1]].map(([gap, size], i) => camel(gap, mounted({ robe: i % 2 ? [104, 80, 62] : CREAM, scarf: INDIGO, veil: true, lance: RUST, shield: i % 2 ? CLAY : null }), false, size))) },
    { id: "horsemen", name: "Berber horsemen", text: "Five horses and a banner, passing in a hurry.", often: 2, speed: 1.6, units: [beast(0, "grey", seated({ robe: INDIGO, scarf: SUN, banner: HOT })), beast(134, "horse", seated({ robe: OLIVE, scarf: CREAM, lance: OCHRE, shield: CLAY })), beast(94, "horse", seated({ robe: RUST, scarf: CREAM, lance: OCHRE })), beast(148, "horse", seated({ robe: [84, 60, 48], scarf: INDIGO, lance: OCHRE, shield: CLAY })), beast(102, "horse", seated({ robe: CREAM, scarf: RUST, lance: OCHRE }))] },
    { id: "pilgrims", name: "Pilgrims", text: "Many on foot, with a staff and few belongings, and a donkey for the weariest.", often: 3, speed: 0.8, units: [person(0, man(CREAM, CREAM, { staff: true })), person(58, man([200, 172, 132], CREAM, { pack: true })), person(30, man(CREAM, INDIGO, { veil: true })), person(27, man(HOT, CREAM, { size: 0.6 })), person(66, man([170, 140, 108], CREAM, { staff: true, size: 0.96 })), beast(56, "donkey", seated({ robe: CREAM, scarf: CREAM })), person(88, man([150, 120, 92], CREAM)), person(28, man(CREAM, OCHRE, { pack: true, staff: true })), person(76, man([200, 172, 132], CREAM, { staff: true, size: 0.92 }))] },
    { id: "shepherd", name: "Shepherd and flock", text: "A flute, goats all over the place and the dog bringing up the rear.", often: 3, speed: 0.75, units: [person(0, man([104, 70, 48], CREAM, { flute: true })), beast(66, "goat2"), beast(32, "goat"), beast(26, "kid"), beast(42, "goat"), beast(30, "goat2"), beast(52, "goat"), beast(29, "goat2"), beast(24, "kid"), beast(46, "goat"), person(48, man(OCHRE, HOT, { size: 0.66, staff: true })), beast(58, "dog")] },
    { id: "wayfarer", name: "The wayfarer", text: "A man and his camel. Nothing else.", often: 2, speed: 0.9, units: [person(0, man(INDIGO, INDIGO, { staff: true })), camel(100, LOADS.rugs)] },
    { id: "royal_procession", name: "Royal procession", text: "Banners, drums, the sovereign under the parasol. The rarest.", often: 0.6, speed: 0.8, units: [person(0, man(RUST, CREAM, { banner: HOT })), person(48, man(RUST, CREAM, { banner: INDIGO })), camel(116, LOADS.drums, false), beast(164, "grey", seated({ robe: SUN, scarf: SUN }, true)), person(50, man(INDIGO, CREAM, { parasol: HOT })), camel(138, LOADS.litter, false, 1.05), camel(172, mounted({ robe: OLIVE, scarf: RUST, lance: OCHRE, shield: CLAY }), false), camel(136, LOADS.bales, false, 0.96), person(94, man(RUST, CREAM, { staff: true }))] },
    { id: "water_carriers", name: "Water carriers", text: "From the well to the village, jars on the donkeys.", often: 3, speed: 0.85, units: [person(0, man(OCHRE, CREAM, { staff: true })), beast(62, "donkey", waterJars), beast(80, "donkey", waterJars), person(70, man(INDIGO, HOT, { veil: true, jar: true })), person(32, man(RUST, OCHRE, { veil: true, jar: true })), beast(82, "donkey", bundle), person(50, man([100, 72, 54], CREAM, { size: 0.64 }))] },
    { id: "manuscripts", name: "Books of Timbuktu", text: "Scholars carrying chests of manuscripts to safety.", often: 1.5, speed: 0.95, units: [person(0, man([170, 140, 108], INDIGO, { staff: true })), camel(100, LOADS.chests), camel(150, mounted({ robe: CREAM, scarf: INDIGO }, true), true, 1.05), camel(166, LOADS.chests, true, 0.96), person(108, man(INDIGO, CREAM, { pack: true })), person(32, man([110, 82, 60], CREAM, { staff: true, size: 0.93 }))] },
    { id: "lanterns", name: "Evening travellers", text: "They leave at dusk to avoid the heat, lanterns lit.", often: 3, speed: 0.9, dusk: true, units: [person(0, man([84, 54, 42], CREAM, { lamp: true })), camel(100, LOADS.lampPacks), camel(148, mounted({ robe: INDIGO, scarf: CREAM }), true, 1.05), person(118, man(INDIGO, CREAM, { lamp: true })), camel(98, LOADS.lampPacks, false, 0.96), person(124, man(RUST, CREAM, { lamp: true, size: 0.94 }))] },
    { id: "oryx", name: "Oryx herd", text: "No people: long-horned antelopes, with a calf.", often: 2, speed: 1.05, units: [beast(0, "oryx"), beast(112, "oryx"), beast(78, "oryx"), beast(62, "calf"), beast(68, "oryx"), beast(138, "oryx"), beast(86, "oryx")] },
    { id: "wedding", name: "Wedding procession", text: "The bride in the palanquin, tambourines, and dancing along the way.", often: 1.5, speed: 0.75, units: [person(0, man([80, 52, 40], CREAM, { banner: HOT })), person(66, man(INDIGO, SUN, { veil: true, tambourine: true, dance: true })), person(30, man(OCHRE, RUST, { flute: true })), person(36, man(RUST, OCHRE, { veil: true, tambourine: true, dance: true })), person(48, man(INDIGO, OCHRE, { size: 0.6, dance: true })), person(112, man([70, 44, 34], CREAM)), camel(84, LOADS.litter, true, 1.06), person(82, man(RUST, CREAM, { veil: true })), person(28, man(INDIGO, OCHRE, { veil: true, jar: true })), beast(134, "grey", seated({ robe: SUN, scarf: HOT })), person(92, man(OCHRE, CREAM, { dance: true, wave: true })), person(26, man(INDIGO, RUST, { size: 0.55, dance: true })), camel(118, LOADS.rugs, false, 0.96), person(80, man([80, 52, 40], INDIGO, { staff: true }))] },
    { id: "army", name: "Army on the march", text: "The commander on horseback, the banner and the infantry in step.", often: 1.5, speed: 1, units: [beast(0, "horse", seated({ robe: RUST, scarf: SUN, lance: OCHRE })), person(92, man(INDIGO, CREAM, { banner: HOT }))].concat(Array.from({ length: 12 }, (_, i) => Object.assign(person(i % 4 ? 32 : i ? 64 : 56, man(i % 4 === 3 ? [92, 66, 50] : INDIGO, CREAM, { spear: true, shield: i < 4 ? RUST : i < 8 ? CLAY : OCHRE })), { seed: 0 })), [person(88, man([92, 66, 50], CREAM, { spear: true, size: 0.95 })), camel(120, LOADS.jars, false), camel(148, LOADS.bales, true, 0.96)]) },      // one of them cannot keep up
    { id: "falconer", name: "The falconer", text: "Falcon on the fist, two salukis ahead.", often: 2, speed: 1.15, units: [beast(0, "dog"), beast(52, "dog"), beast(108, "grey", seated({ robe: INDIGO, scarf: SUN, falcon: true }, true)), beast(136, "horse", seated({ robe: [104, 70, 48], scarf: RUST }))] },
    { id: "camel_herd", name: "Camel herd", text: "No loads and no ropes, the calves beside their mothers.", often: 2.5, speed: 0.9, units: [camel(0, LOADS.bare, false, 1.05), camel(150, LOADS.bare, false), camel(70, LOADS.bare, false, 0.55), camel(116, LOADS.bare, false, 0.94), camel(168, LOADS.bare, false), camel(74, LOADS.bare, false, 0.48), camel(96, LOADS.bare, false, 1.04), person(102, man([104, 70, 48], HOT, { staff: true }))] },
    { id: "elephants", name: "The king's elephants", text: "Those of ancient North Africa, with a calf behind. Very rare.", often: 0.6, speed: 0.75, units: [person(0, man(RUST, CREAM, { banner: OCHRE })), elephant(120, { top: LOADS.litter, mahout: true }), elephant(214, { mahout: true, size: 0.96 }), elephant(118, { young: true, size: 0.46 }), elephant(126, { size: 0.9 }), person(108, man(RUST, CREAM, { staff: true }))] },
    { id: "chariots", name: "Garamantian chariots", text: "As in the rock paintings of the Sahara: one horse, two wheels, at full speed.", often: 0.8, speed: 1.9, units: [beast(0, "grey", null), cart(96, { robe: INDIGO, scarf: SUN, cart: HOT, lance: OCHRE }), beast(188, "horse", null), cart(96, { robe: RUST, scarf: CREAM, cart: INDIGO, lance: OCHRE }), beast(142, "horse", null), cart(96, { robe: CREAM, scarf: CREAM, cart: OCHRE, lance: RUST })] },
    { id: "ostriches", name: "Ostriches", text: "A long stride and a neck that looks everywhere.", often: 2, speed: 1.5, units: [ostrich(0, {}), ostrich(84, { hen: true, size: 0.93 }), ostrich(54, { hen: true, size: 0.9 }), ostrich(48, { hen: true, size: 0.4 }), ostrich(25, { hen: true, size: 0.37 }), ostrich(31, { hen: true, size: 0.4 }), ostrich(72, { size: 0.98 })] },
    { id: "gazelles", name: "Gazelles", text: "At a gallop, all together, and gone in a moment.", often: 2.5, speed: 3.2, run: 1, units: [0, 52, 40, 58, 36, 48, 62, 42].map(q => beast(q, "gazelle")) },
    { id: "fennecs", name: "Fennecs", text: "A vixen and two cubs, only in the evening.", often: 2, speed: 0.8, dusk: true, units: [beast(0, "fennec"), beast(46, "fennec"), beast(34, "fennec")] },
    { id: "archaeologist", name: "The archaeologist", text: "He took something that was not his. The boulder is right behind him.", often: 0.6, speed: 4.6, dry: true, whole: true, units: [person(0, { paint: paintDigger, idol: true, box: { w: 200, h: 144, fx: 128, fy: 128, len: 92 } }), other(158, { paint: paintBoulder, box: { w: 256, h: 146, fx: 178, fy: 128, len: 58 * Math.PI } })] },
    { id: "gods", name: "Procession of the gods", text: "Anubis, Thoth, Ra, Sobek and Bastet, taller than anyone, at sunset.", often: 0.8, speed: 1.2, dusk: true, dry: true, whole: true, units: [person(0, { paint: paintGod, god: "jackal", fur: [40, 32, 38], skin: [64, 46, 44], staff: true, size: 1.5 }), person(92, { paint: paintGod, god: "ibis", fur: [224, 210, 184], wig: [58, 118, 116], crown: true, size: 1.46 }), person(104, { paint: paintGod, god: "falcon", fur: [150, 96, 54], sun: HOT, staff: true, size: 1.6 }), person(112, { paint: paintGod, god: "crocodile", fur: [84, 104, 70], wig: OCHRE, size: 1.54 }), person(88, { paint: paintGod, god: "cat", fur: [92, 66, 54], gown: [58, 118, 116], wig: [60, 40, 40], size: 1.34 })] },
    { id: "medjay", name: "The medjay", text: "A white hood, a bow, a camel, and an eagle circling high above him.", often: 0.8, speed: 1.05, whole: true, eagle: true, units: [person(0, { paint: paintMedjay, size: 1.05, sash: HOT }), camel(104, LOADS.bales)],
      other: { id: "medjay_shield", units: [person(0, { paint: paintWarden, size: 1.05, sash: HOT }), camel(104, LOADS.bales)] } },
    { id: "deep_desert", name: "People of the deep desert", text: "Blue eyes, hooks on their backs, and an uneven step: something far away is listening.", often: 0.8, speed: 1.1, dry: true, whole: true, worm: true, units: [person(0, { paint: paintDeepFolk, hooks: true, blue: true }), person(54, { paint: paintDeepFolk, thumper: true, blue: true, cloak: [150, 112, 80], size: 0.96 }), person(74, { paint: paintDeepFolk, blue: true, cloak: [196, 164, 124], size: 1.03 }), person(38, { paint: paintDeepFolk, hooks: true, blue: true, cloak: [140, 104, 78], size: 0.94 })] },
    { id: "pilot", name: "The pilot and his prisoner", text: "It fell out of the sky and he is dragging it home. Every now and then he goes back to tell it what he thinks.", often: 0.8, speed: 1.3, dry: true, whole: true, scene: haul,
      units: [person(0, { paint: paintPilot, front: pilotAhead, box: { w: 150, h: 130, fx: 75, fy: 112, len: 46 } }), Object.assign(other(CORD, { paint: paintCaptive, stripe: HOT, box: { w: 270, h: 100, fx: 180, fy: 76, len: 46, lean: 34 } }), { rope: true })] },
    { id: "stardust_crusaders", name: "Stardust crusaders", text: "Five friends and a bad-tempered little dog, on foot to Cairo. By night you can see who walks behind them.", often: 0.8, speed: 1.15, whole: true,
      units: [person(0, { paint: paintCrusader, who: "cap", size: 1.12 }), person(76, { paint: paintCrusader, who: "hat", size: 1.07 }), person(98, { paint: paintCrusader, who: "robe", sash: HOT, size: 1.05 }), person(72, { paint: paintCrusader, who: "green", size: 1.02 }), person(92, { paint: paintCrusader, who: "silver", size: 1.04 }), other(62, { paint: paintTerrier, box: { w: 124, h: 122, fx: 62, fy: 86, len: 26 } })] },
    // ---- those of one landscape only (lib/lands.js) ----
    { id: "coconut_knights", name: "Knights without horses", text: "The king rides in front, his page makes the hooves with two halves of a coconut. Do not mind the rabbit.", often: 0.8, speed: 1.1, dry: true, whole: true,
      units: [person(0, { paint: paintBriton, king: true, badge: HOT, size: 1.06 }), person(52, { paint: paintBriton, page: true, size: 0.94 }), person(84, { paint: paintBriton, badge: [70, 104, 84], size: 1.04 }), person(50, { paint: paintBriton, page: true }), person(80, { paint: paintBriton, badge: [84, 84, 130] }), other(210, { paint: paintRabbit, box: { w: 90, h: 70, fx: 42, fy: 56, len: 62 } })] },
    { id: "road_warriors", name: "Road warriors", text: "Late for the end of the world. Somebody brought a guitar.", often: 0.7, speed: 4.4, dry: true, whole: true,
      units: [other(0, { paint: paintBuggy, box: { w: 200, h: 130, fx: 100, fy: 112, len: 88 } }), other(220, { paint: paintRig, flame: HOT, box: { w: 290, h: 190, fx: 150, fy: 170, len: 110 } }), other(220, { paint: paintBuggy, pole: true, box: { w: 200, h: 190, fx: 100, fy: 172, len: 88 } })] },
    { id: "tourists", name: "The guided tour", text: "Follow the umbrella. Ten minutes for the desert, then the shops.", often: 1.2, speed: 0.95, dry: true, whole: true,
      units: [person(0, { paint: paintTourist, umbrella: HOT, top: [70, 96, 124] }), person(70, { paint: paintTourist, camera: true, top: [226, 206, 120] }), person(44, { paint: paintTourist, hat: true, top: [120, 150, 130], size: 1.06 }), person(40, { paint: paintTourist, phone: true, top: [212, 150, 150], size: 0.96 }), person(36, { paint: paintTourist, hat: true, top: [90, 140, 160], size: 0.62 }), person(96, { paint: paintTourist, phone: true, top: [226, 222, 206], size: 1.02 })] },
    { id: "tortoises", name: "Tortoises", text: "They set out before all the others. They are still early.", often: 1.4, speed: 0.3, whole: true,
      units: [[0, 1], [102, 0.62], [68, 0.5], [58, 0.42]].map(([gap, size]) => other(gap, { paint: paintTortoise, size: size, flower: size === 0.42 ? HOT : null, box: { w: 130, h: 90, fx: 62, fy: 80, len: 40 } })) },
    { id: "block_haulers", land: "pyramids", name: "The last stone", text: "Six men, a sledge and a block, four and a half thousand years late.", often: 6, speed: 0.6, dry: true, whole: true,
      units: [person(0, { paint: paintFellah, staff: true, kilt: CREAM, size: 1.04 })].concat([70, 46, 46, 46, 46, 46].map((q, i) => person(q, { paint: paintFellah, pull: true, kilt: i % 2 ? OCHRE : CREAM, cloth: i % 3 === 1 ? RUST : CREAM })), [other(132, { paint: paintSledge, mark: HOT, box: { w: 270, h: 130, fx: 120, fy: 108, len: 46 } }), person(108, { paint: paintFellah, shove: true, kilt: OCHRE })]) },
    { id: "sacred_barque", land: "temples", name: "The sacred barque", text: "The god goes out for some air, on the shoulders of his priests.", often: 6, speed: 0.6, dry: true, whole: true,
      units: [person(0, { paint: paintFellah, bald: true, censer: true, long: true }), person(48, { paint: paintFellah, bald: true, fan: true, long: true }), other(136, { paint: paintBarque, veil: HOT, box: { w: 270, h: 200, fx: 135, fy: 178, len: 46 } }), person(140, { paint: paintFellah, bald: true, fan: true, long: true }), person(44, { paint: paintFellah, bald: true, long: true, size: 0.72 })] },
    { id: "crocodile_keeper", land: "nile", name: "The crocodile's walk", text: "It is sacred, it has a golden collar, and it wants its fish. The boy carries the fish, and keeps his distance.", often: 6, speed: 0.65, dry: true, whole: true,
      units: [person(0, { paint: paintFellah, bald: true, leash: true, long: true, size: 1.04 }), other(126, { paint: paintCroc, collar: HOT, box: { w: 270, h: 100, fx: 150, fy: 76, len: 60 } }), person(170, { paint: paintFellah, basket: true, kilt: OCHRE, size: 0.68 })] },
    { id: "last_journey", land: "west_bank", name: "The last journey", text: "Jackal in front, tears for hire behind.", often: 5, speed: 0.55, dry: true, whole: true,
      units: [person(0, { paint: paintFellah, jackal: true, staff: true, long: true, size: 1.12 }), person(74, { paint: paintFellah, pull: true, kilt: CREAM }), person(46, { paint: paintFellah, pull: true, kilt: CREAM }), other(132, { paint: paintSledge, coffin: HOT, box: { w: 270, h: 170, fx: 120, fy: 148, len: 46 } }), person(112, { paint: paintFellah, mourn: true, long: true, hair: true }), person(34, { paint: paintFellah, mourn: true, long: true, hair: true, size: 0.94 }), person(42, { paint: paintFellah, mourn: true, long: true, hair: true, size: 0.98 })] },
    { id: "gate_team", land: "star_gate", name: "Four from very far", text: "They came through the ring, with a machine that goes first. One of them reads the walls, one of them does not smile.", often: 7, speed: 1, dry: true, whole: true,
      units: [other(0, { paint: paintProbe, box: { w: 170, h: 130, fx: 85, fy: 108, len: 40 } }), person(128, { paint: paintTrooper, who: "cap", patch: HOT, size: 1.04 }), person(64, { paint: paintTrooper, who: "fair", size: 0.96 }), person(52, { paint: paintTrooper, who: "scholar" }), person(78, { paint: paintTrooper, who: "staff", size: 1.12 })] },
    { id: "treasure_hunters", land: "lost_city", name: "They should not have read it", text: "A book, two pistols, a brother in a linen suit. Somebody has woken up, and would like the book back.", often: 7, speed: 1.35, dry: true, whole: true,
      units: [person(0, { paint: paintHunter, who: "gunman", size: 1.05 }), person(56, { paint: paintHunter, who: "librarian", book: HOT, size: 0.98 }), camel(104, LOADS.bales), person(120, { paint: paintHunter, who: "brother" }), person(190, { paint: paintHunter, who: "mummy", size: 1.04 }), person(62, { paint: paintHunter, who: "mummy", size: 0.96 }), person(48, { paint: paintHunter, who: "mummy", size: 1.08 })] },
    { id: "grail_riders", land: "rose_city", name: "The last ride", text: "Out of the canyon at a gallop, four of them and a hat, into the sunset.", often: 6, speed: 2.7, dry: true, whole: true,
      units: [beast(0, "horse", seated({ robe: [104, 74, 50], scarf: [70, 48, 36], hat: true, whip: true })), beast(150, "grey", seated({ robe: [150, 128, 100], scarf: CREAM, hat: true })), beast(128, "horse", seated({ robe: CREAM, scarf: HOT })), beast(168, "horse", seated({ robe: [120, 96, 74], scarf: [90, 70, 56], hat: true }))] },
    { id: "scrap_traders", land: "two_suns", name: "Scrap traders", text: "Small, hooded, and everything is for sale: above all what was yours this morning.", often: 7, speed: 0.95, dry: true, whole: true,
      units: [person(0, { paint: paintRagman, size: 0.72 }), person(34, { paint: paintRagman, size: 0.62, pull: true }), person(30, { paint: paintRagman, size: 0.68, pull: true }), other(74, { paint: paintBarrel, panel: HOT, box: { w: 160, h: 116, fx: 76, fy: 94, len: 40 } }), person(76, { paint: paintRagman, size: 0.6 }), other(150, { paint: paintWoolly, box: { w: 270, h: 230, fx: 125, fy: 206, len: STRIDE, lean: 24 } }), person(128, { paint: paintRagman, size: 0.66 })] },
    { id: "pirates", land: "ship_graveyard", name: "Pirates without a sea", text: "The captain says the water is just beyond that dune. He has been saying so since Tuesday.", often: 7, speed: 0.85, dry: true, whole: true,
      units: [person(0, { paint: paintPirate, who: "captain", sash: HOT, size: 1.06 }), person(92, { paint: paintPirate, pull: true, shirt: INDIGO }), person(48, { paint: paintPirate, pull: true, shirt: CREAM, size: 1.1 }), other(136, { paint: paintJolly, box: { w: 270, h: 200, fx: 125, fy: 176, len: 66 } }), person(116, { paint: paintPirate, shirt: OLIVE, size: 0.94, bottle: true })] }
]
// a group by its name, or by the name of its other look
function called(id) { const L = CARAVANS.concat(feast("birthday"), feast("halloween")), g = L.find(g => g.id === id || g.other && g.other.id === id); return g && g.id !== id ? Object.assign({}, g, g.other) : g }
function caravanUnits(c) { return c.units.reduce((a, u) => a + u.gap, 0) + 60 }
function unitSeed(u, i) { return u.seed === undefined ? (i * 0.37) % 1 : u.seed }
// one member; returns where its rope is tied
function paintUnit(ctx, x, o, u, seed) { const r = lit(ctx, x, o, () => paintBare(ctx, x, o, u, seed)); paintLight(ctx, x, o, u); return r }
function paintBare(ctx, x, o, u, seed) {
    if (u.t === "camel") { const z = u.size || 1; return paintCamel(ctx, x, z === 1 ? o : Object.assign({}, o, { k: o.k * z }), o.walked / (STRIDE * o.k * z) + seed, u.load, seed) }
    if (u.t === "elephant") paintElephant(ctx, x, o, o.walked, u.e, seed)
    else if (u.t === "ostrich") paintOstrich(ctx, x, o, o.walked, u.e, seed)
    else if (u.t === "cart") paintCart(ctx, x, o, o.walked, u.e)
    else if (u.t === "other") return u.e.paint(ctx, x, o, o.walked, u.e, seed)
    else if (u.t === "beast") paintBeast(ctx, x, o, o.walked, u.kind, u.top, seed)
    else { return paintPerson(ctx, x, o, o.walked, u.e, seed) || { back: [x - o.dir * 4 * o.k, o.ground(x) - 46 * o.k] } }
}
// ---- sheets: every pose of a member painted once, for the graphics chip to move ----
// size of a cell and where the feet stand in it, length of a stride (all in units), half the distance between the feet if the body leans with the ground
function unitSpec(u, run) {
    const z = u.t === "beast" ? BEASTS[u.kind].s : (u.t === "camel" ? u.size : u.e.size) || 1, big = { w: 232 * z, h: 228 * z, fx: 118 * z, fy: 212 * z, lean: Math.max(28 * z, 21) }      // the small ones feel the ground a little further away: else every bump makes them rear
    if (u.e && u.e.box) return Object.assign({ lean: 0 }, u.e.box)
    if (u.t === "person") return u.light ? { w: 150 * z, h: 200 * z, fx: 70 * z, fy: 188 * z, lean: 0, len: 46 * z } : { w: 128 * z, h: 168 * z, fx: 62 * z, fy: 156 * z, lean: 0, len: 46 * z }      // room for the halo of a lamp
    if (u.t === "camel" && u.light) Object.assign(big, { h: 264 * z, fy: 248 * z })
    if (u.t === "camel") return Object.assign(big, { len: STRIDE * z })
    if (u.t === "beast") return Object.assign(big, { len: 2 * BEASTS[u.kind].reach / STANCE * z * (1 + run * 0.55) * STANCE / (STANCE - 0.27 * run) })
    if (u.t === "elephant") return Object.assign(big, { w: 250 * z, len: 30 / STANCE * z })
    return Object.assign(big, { lean: 0, len: (u.t === "ostrich" ? 80 : 50 * Math.PI) * z })
}
// who is in a group, without painting twins twice: { sheets: [{u, frames, cols, loops, ...unitSpec}], units: [{sheet, off, seed, rope}] }; pace: units per second
function cast(c, pace, gallop) {
    const run = gallop === undefined ? c.run || 0 : gallop, sheets = [], fns = [], keys = []; let off = 0
    const id = f => typeof f !== "function" ? f : (fns.includes(f) || fns.push(f), "f" + fns.indexOf(f))
    const units = c.units.map((u, i) => {
        off += u.gap
        const key = JSON.stringify([u.t, u.kind, u.size, id(u.load), id(u.top), u.e, u.light], (k, v) => id(v)); let s = keys.indexOf(key)
        if (s < 0) {
            const spec = unitSpec(u, run), once = spec.len / pace, loops = Math.max(1, Math.min(4, Math.round(1.3 / once)))      // short strides: several on a sheet, or flags and arms would move too fast
            s = keys.push(key) - 1; sheets.push(Object.assign(spec, { u: u, run: run, loops: loops, secs: loops * once, cols: 8, frames: Math.max(8, Math.min(48, Math.ceil(loops * once * 17 / 8) * 8)) }))
        }
        return { sheet: s, off: off, seed: unitSeed(u, i), rope: !!u.rope && i > 0 && ["camel", "person"].includes(c.units[i - 1].t) }
    })
    return { sheets: sheets, units: units }
}
function paintSheet(ctx, o, s) {
    for (let f = 0; f < s.frames; f++) {
        const u = f / s.frames, x = (f % s.cols * s.w + s.fx) * o.k, y = (Math.floor(f / s.cols) * s.h + s.fy) * o.k
        paintUnit(ctx, x, Object.assign({}, o, { dir: 1, run: s.run, ground: () => y, lightX: x + o.sun * 1e5, loop: u, secs: s.secs, walked: u * s.loops * s.len * o.k }), s.u, 0)
    }
}
function sheetFrame(s, seed, walked, k) { const p = (walked / (s.len * k) + seed) / s.loops; return Math.floor((p - Math.floor(p)) * s.frames) }
// how far a member of an actor has walked, as its sheet counts it
function sheetWalk(a, u, run) { return u.t === "beast" && a.gait !== undefined ? a.gait / gaitStep(1, run) : a.walked }
const NOBODY = { w: 1, h: 1, fx: 0, fy: 0, lean: 0, len: 1, loops: 1, secs: 1, cols: 1, frames: 1, u: { t: "" } }
function nobody() { return NOBODY }
// what a member of an actor is doing besides walking: { kneel, neck, wave, dir... }, or null
function poseOf(a, i, u) {
    const p = a.pose ? a.pose(i, u) : a.all || {}, out = {}; let any = false
    if (a.wave && (i === 0 || a.pose || a.all)) out.wave = any = true
    for (const n in p) if (n === "dir" ? p.dir !== a.dir : p[n] === true || typeof p[n] === "object" || Math.abs(p[n]) > 0.004) { out[n] = p[n]; any = true }
    return any ? out : null
}
// ---- turning round: the body narrows, faces us, and widens the other way ----
// yaw: 1 = facing right, -1 = left, 0 = towards us. A fennec is too quick to be seen doing it
function turnTime(u) { return u.t === "person" ? 0.55 : u.t === "beast" ? ({ fennec: 0, dog: 0.35 })[u.kind] ?? 0.7 : 0.95 }
function swing(yaw, side, u, dt) { const T = turnTime(u); if (!T || yaw === side) return side; return side > yaw ? Math.min(side, yaw + 2 * dt / T) : Math.max(side, yaw - 2 * dt / T) }
function paintAhead(ctx, x, y, o, u, c) {
    const z = u.t === "beast" ? BEASTS[u.kind].s : (u.t === "camel" ? u.size : u.e.size) || 1, k = o.k * z, low = 25 * (o.kneel || 0), P = (a, b) => [x + a * k, y - Math.max(0, b - low) * k], fill = (col, path) => { ctx.fillStyle = lifeRgb(col); lifePath(ctx, P, path) }
    const blob = (a, b, rx, ry, col) => { const q = P(a, b); ctx.fillStyle = lifeRgb(col); ctx.beginPath(); oval(ctx, q[0], q[1], rx * k, ry * k); ctx.fill() }, both = f => { f(-1); f(1) }
    const face = (v, e) => { disc(ctx, P, 0, v, 5.7 * k, o.dark); const col = tint(o, e.scarf); fill(col, [[-6.8, v - 1], [-7.5, v + 10, 7.5, v + 10, 6.8, v - 1], [3, v + 3.5, -3, v + 3.5, -6.8, v - 1]]); if (e.veil) fill(col, [[-6.6, v], [-8, v - 8, -5, v - 13, 0, v - 13], [5, v - 13, 8, v - 8, 6.6, v], [3, v - 2.5, -3, v - 2.5, -6.6, v]]) }
    // a banner keeps to its side of the body, narrower as it turns
    const banner = (at, from, to, col) => { const s = c < 0 ? -1 : 1, n = Math.max(0.25, Math.abs(c)), L = (a, v) => P(a * s, v), q = at * Math.abs(c); stroke(ctx, L, [[q * 1.4, from], [q, to]], 2 * k, o.dark); disc(ctx, L, q, to + 2, 2.6 * k, tint(o, OCHRE)); flag(ctx, L, Object.assign({}, o, { k: k }), q, to - 3, 42 * n, 28, tint(o, col), false) }
    if (u.t === "person") {
        const e = u.e; if (e.front) return e.front(ctx, P, o, k)
        const robe = tint(o, e.robe), arm = lifeMix(robe, o.dark, 0.3)
        if (!low) both(d => stroke(ctx, P, [[3.5 * d, 16], [4 * d, 1.5]], 4 * k, o.dark))
        if (!e.veil && !e.pack) fill(lifeMix(robe, o.dark, 0.5), [[-7, 67], [-12, 50, -14, 36, -15, 24], [-5, 20, 5, 20, 15, 24], [14, 36, 12, 50, 7, 67], [3, 73, -3, 73, -7, 67]])
        fill(robe, [[-5.5, 68], [-8, 48, -10, 30, -10.5, 11], [-5, 8, 5, 8, 10.5, 11], [10, 30, 8, 48, 5.5, 68], [3, 72, -3, 72, -5.5, 68]])
        const q = o.shrug || 0, h = Math.max(o.rage || 0, o.joy || 0), A = (a, b, z) => a + (b - a) * q + (z - a) * h      // arms spread to say "who knows", or up in the air
        both(d => stroke(ctx, P, [[6 * d, 62], [A(9.5, 15, 13) * d, A(51, 50, 77)], [A(8, 23, 13) * d, A(42, 61, 95)]], 3.4 * k, arm)); face(75, e)
        if (e.staff) { const m = 24 * q; stroke(ctx, (a, b) => [x + a * k, y - b * k], [[15 * c + m, 1 + 55 * h], [10 * c + m, 88 + 55 * h]], 2 * k, o.dark) }
        if (e.banner) banner(8, 22, 142, e.banner)
        if (e.parasol) { stroke(ctx, P, [[11 * c, 40], [6 * c, 134]], 2 * k, o.dark); fill(tint(o, e.parasol), [[6 * c - 34, 127], [6 * c - 26, 147, 6 * c + 26, 147, 6 * c + 34, 127], [6 * c + 18, 131, 6 * c - 18, 131, 6 * c - 34, 127]]) }
        if (e.lamp) lamp(ctx, P, Object.assign({}, o, { k: k }), 15 * c, 38)
        if (e.spear) { stroke(ctx, P, [[15 * c, 4], [11 * c, 118]], 2 * k, o.dark); fill(tint(o, SALT), [[11 * c - 1.7, 117], [11 * c, 129], [11 * c + 1.7, 117]]) }
        if (e.shield) { blob(-4 * (1 - Math.abs(c)), 43, 9, 19, tint(o, e.shield)); disc(ctx, P, -4 * (1 - Math.abs(c)), 43, 2.2 * k, tint(o, OCHRE)) }
        return
    }
    const camel = u.t === "camel", b = camel ? null : BEASTS[u.kind], dog = b && b.paint, col = camel ? o.dark : tint(o, b.col), leg = camel ? col : tint(o, b.legs || lifeMix(b.col, [30, 18, 14], 0.35)), dk = lifeMix(col, o.dark, 0.6)
    const [w, hip, body, ry, brow] = camel ? [16, 58, 70, 18, 97] : dog ? [8, 56, 60, 13, 92] : [13, 48, 56, 15, 94], drop = 58 * (o.neck || 0), top = brow - drop, who = (camel ? u.load : u.top || 0).who, seat = camel ? 98 : 69
    both(d => stroke(ctx, P, [[(w - 3) * d, hip], [(w - 4) * d, 2]], 5 * k, lifeMix(leg, o.dark, 0.45))); both(d => stroke(ctx, P, [[(w - 6) * d, hip], [(w - 7) * d, hip / 2], [(w - 7) * d, 1.5]], (dog ? 4 : 5.5) * k, leg))
    if (camel) blob(0, 90, 9, 13, col)
    blob(0, body, w, ry, col)
    const pile = camel ? u.load : u.top, cloth = pile && pile !== LOADS.bare && tint(o, pile.hot ? HOT : RUST)
    if (cloth) fill(cloth, [[-w - 1, body - 4], [-w, body + ry, -8, body + ry + (camel ? 14 : 2), 0, body + ry + (camel ? 14 : 2)], [8, body + ry + (camel ? 14 : 2), w, body + ry, w + 1, body - 4], [w - 4, body + 4, 4 - w, body + 4, -w - 1, body - 4]])
    if (camel && !who && u.load !== LOADS.bare) { const [bag, top] = u.load === LOADS.litter ? [HOT, HOT] : u.load === LOADS.rugs ? [INDIGO, HOT] : u.load === LOADS.salt ? [SALT, INDIGO] : [OCHRE, OLIVE]; both(d => blob(17 * d, 80, 9, 14, tint(o, bag))); blob(0, 107, 15, u.load === LOADS.litter ? 34 : 10, tint(o, top)) }
    if (u.load === LOADS.lampPacks) lamp(ctx, P, Object.assign({}, o, { k: k }), -26 * c, 104)
    if (who) {
        const robe = tint(o, who.robe); both(d => stroke(ctx, P, [[6 * d, seat + 4], [(w + 2) * d, seat - 4], [(w + 2) * d, seat - 20]], 6 * k, robe))
        fill(robe, [[-10, seat - 3], [-11, seat + 14, -8, seat + 30, -3, seat + 35], [3, seat + 35], [8, seat + 30, 11, seat + 14, 10, seat - 3]]); face(seat + 41, who)
        if (who.banner) banner(13, seat - 14, seat + 98, who.banner)
        if (who.lance) { const L = (a, v) => P(a * c, seat + v); stroke(ctx, L, [[20, -26], [12, 78]], 2 * k, o.dark); flag(ctx, L, Object.assign({}, o, { k: k }), 12.4, 74, 24, 10, tint(o, who.lance), true) }
    }
    fill(lifeMix(col, o.dark, 0.18), [[-w * 0.55, body + 4 - drop * 0.2], [-w * 0.5, body + 16 - drop * 0.5, -4.5, top - 10, -4, top], [4, top], [4.5, top - 10, w * 0.5, body + 16 - drop * 0.5, w * 0.55, body + 4 - drop * 0.2]])
    if (dog) both(d => stroke(ctx, P, [[4.5 * d, top + 1], [7.5 * d, top - 9], [7 * d, top - 18]], 5 * k, tint(o, [142, 88, 54]))); else both(d => fill(col, [[2 * d, top + 1], [3 * d, top + 9], [5.5 * d, top + 8], [5.5 * d, top]]))
    blob(0, top - 6, dog ? 4.4 : 5.2, dog ? 9 : 11, col); disc(ctx, P, 0, top - (dog ? 13 : 15), (dog ? 2 : 3.4) * k, dk); if (b && b.mane) fill(dk, [[-3, top + 5], [0, top + 8], [3, top + 5], [0, top - 5]])
}
// who has a front view: the others turn round in profile
function faces(u) { return u.t === "camel" || u.t === "beast" || u.t === "person" && !(u.e.paint && !u.e.front) }
// one member as it stands now, its feet at x, y of a small canvas; returns its rope points in units from the feet: muzzle, then saddle
function paintPose(ctx, o, a, u, seed, x, y) {
    const c = Math.sin((o.yaw === undefined ? o.dir : o.yaw) * Math.PI / 2), wide = Math.abs(c), thin = Math.max(u.t === "person" ? 0.8 : 0.4, wide), ahead = faces(u) ? 1 - lifeStep(wide, 0.35, 0.62) : 0
    Object.assign(o, { walked: a.walked * o.k, run: a.r === undefined ? a.run || 0 : a.r, go: a.go, ground: () => y, lightX: x + o.sun * 1e5 }, a.gait === undefined ? {} : { gait: a.gait * o.k }, o.hound ? { gait: o.hound.gait * o.k, run: o.hound.run, go: o.hound.go } : {})
    const k = o.k; let r = null
    if (ahead < 1) { ctx.save(); ctx.globalAlpha *= Math.min(1, 2 - 2 * ahead); if (thin < 1) { ctx.translate(x, 0); ctx.scale(thin, 1); ctx.translate(-x, 0) } r = lit(ctx, x, o, () => paintBare(ctx, x, o, u, seed)); ctx.restore() }
    if (ahead > 0) { ctx.save(); ctx.globalAlpha *= Math.min(1, 2 * ahead); lit(ctx, x, o, () => paintAhead(ctx, x, y, o, u, c)); ctx.restore() }
    const side = thin + (wide - thin) * ahead; paintLight(ctx, x, Object.assign({}, o, { dir: c < 0 ? -side : side }), u)      // once, or there would be two lamps half way round
    const at = c => c ? [(c[0] - x) / k * o.dir * thin, (y - c[1]) / k] : [0, 0]
    return r ? at(r.head).concat(at(r.back)) : u.t === "camel" ? [0, 88, 0, 80] : [0, 46, 0, 46]      // seen from the front
}
// where the rope is tied in a pose, in units from the feet: muzzle, then saddle (or the guide's hand)
function sheetTies(s, frame) {
    if (s.u.t === "person") return [0, 0, -4, 46]
    const z = s.u.size || 1, a = 4 * Math.PI * frame / s.frames * s.loops, bob = 1.3 * Math.sin(a), nod = 0.85 * 3 * Math.sin(a + 0.9)
    return [(76 + 0.6 * nod) * z, (89 + bob + nod) * z, -20 * z, (80 + bob) * z]
}
// ---- guests: figures with a body of their own (e.paint) ----
function guest(ctx, x, o, walked, e, seed) {
    const z = e.size || 1, k = o.k * z, dir = o.dir, go = o.go === undefined ? 1 : o.go, y = o.ground(x), phase = walked / (46 * k) + seed, sw = Math.sin(2 * Math.PI * phase), run = e.run || 0, kneel = o.kneel || 0, lean = (3 + 15 * run) * go, bob = (0.8 + 2.4 * run) * Math.cos(4 * Math.PI * phase) * go
    const jump = 9 * (o.hop || 0) * Math.abs(Math.sin((o.t || 0) * 8 + seed * 9)), back = 7 * (o.look || 0)
    const P = (u, v) => { if (kneel) v = Math.max(1, v - 25 * kneel); return [x + dir * (u + (lean - back) * Math.max(0, v) / 80) * k, y - (v + bob + jump) * k] }
    const fill = (col, path) => { ctx.fillStyle = lifeRgb(col); lifePath(ctx, P, path) }
    const legs = (col, foot, w0, w1) => { if (kneel < 0.5) for (const s of [1, -1]) {
        const ph = 2 * Math.PI * phase, a = s * Math.sin(ph), up = Math.max(0, s * Math.cos(ph)), fu = (13 + 7 * run) * a * go + s * 2 * (1 - go), fv = (4 + 17 * run * up) * up * go, c = s < 0 ? lifeMix(col, o.dark, 0.35) : col
        const F = [fu - lean * fv / 80, fv + 3], K = [fu * 0.5 + (3 + 9 * run) * up + 2, 21 + 3 * up]
        limb(ctx, P, [[0, 40], K, F], w0, w1, k, c); stroke(ctx, P, [[F[0] - 1.5, F[1] - 1], [F[0] + 5, F[1] - 1.2]], 4 * k, foot) } }
    return { P, k, sw, go, run, phase, fill, legs, blow: -0.12 * o.wind * (1 + 0.4 * Math.sin(turn(o, 4) + seed * 7)), line: (pts, w, col) => stroke(ctx, P, pts, w * k, col), dot: (u, v, r, col) => disc(ctx, P, u, v, r * k, col), arm: (u, v, w, col, bend) => limb(ctx, P, [[1, 63], [(u + 1) / 2 + (bend || 0), (v + 63) / 2 - 5], [u, v]], w, w * 0.75, k, col) }
}
// sand thrown up by whoever runs or rolls: n puffs that rise, spread and are left behind; far, high: how far and how high, in units. They go round with the sheet
function kick(ctx, x, o, n, far, high, big) {
    if (FLAT) return      // no rim of light on dust
    const c = lifeMix([250, 218, 168], o.dark, 0.75 * o.dim).map(Math.round).join(), T = o.loop === undefined ? o.t : o.loop * Math.max(1, Math.round(o.secs / 0.9)), y = o.ground(x)
    for (let i = 0; i < n; i++) {
        const a = (((T + i / n) % 1) + 1) % 1, h = (i * 0.618) % 1, X = x - o.dir * (4 + far * a * (0.6 + 0.4 * h)) * o.k, Y = y - (2 + high * Math.sin(Math.min(1, a * 1.25) * 2.2) * (0.35 + 0.65 * ((i * 0.377) % 1))) * o.k, q = (big * (0.35 + 0.9 * a)) * o.k, g = ctx.createRadialGradient(X, Y, 0, X, Y, q), v = 0.85 * Math.min(1, a * 9) * (1 - a) * (1 - a * 0.4)
        g.addColorStop(0, "rgba(" + c + "," + v.toFixed(3) + ")"); g.addColorStop(0.5, "rgba(" + c + "," + (v * 0.55).toFixed(3) + ")"); g.addColorStop(1, "rgba(" + c + ",0)"); ctx.fillStyle = g; ctx.fillRect(X - q, Y - q, 2 * q, 2 * q)
        if (i % 2) disc(ctx, (u, w) => [u, w], X + 7 * o.k * h, Y - 8 * o.k * (1 - a) * h, 1.1 * o.k, c.split(",").map(Number))      // a few grains
    }
}
// a real run, from the joints: hip and knee in degrees through one stride, from the foot landing. Both feet are off the ground twice in it
const RUN_HIP = [30, 14, -6, -26, -16, 16, 46, 48], RUN_KNEE = [16, 38, 30, 14, 72, 112, 88, 36]
function cycle(T, p) { const n = T.length, x = (p - Math.floor(p)) * n, i = Math.floor(x), f = x - i, [a, b, c, d] = [T[(i + n - 1) % n], T[i], T[(i + 1) % n], T[(i + 2) % n]]; return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))) }
function runLeg(p) { const h = cycle(RUN_HIP, p) * Math.PI / 180, q = h - cycle(RUN_KNEE, p) * Math.PI / 180, K = [19 * Math.sin(h), -19 * Math.cos(h)]; return { knee: K, foot: [K[0] + 20 * Math.sin(q), K[1] - 20 * Math.cos(q)], toe: q } }
// the archaeologist: hat, leather jacket, bag, the idol held tight and the whip trailing. He is always in a hurry
function paintDigger(ctx, x, o, walked, e, seed) {
    const k = o.k, dir = o.dir, y = o.ground(x), ph = walked / (e.box.len * k) + seed, legs = [runLeg(ph + 0.5), runLeg(ph)], air = p => Math.max(0, Math.sin((((p * 2) % 1 + 1) % 1 - 0.72) / 0.28 * Math.PI)) * (((p * 2) % 1 + 1) % 1 > 0.72 ? 1 : 0)
    const hip = Math.max(...legs.map(g => Math.max(0, -6.5 * Math.sin(g.toe)) - g.foot[1])) + 2.4 + 5 * air(ph), sw = Math.sin(2 * Math.PI * ph + 0.5), hop = hip - 40
    const P = (u, v) => [x + dir * (u + 0.26 * (v - 40)) * k, y - (v + hop) * k], L = (u, v) => [x + dir * u * k, y - (hip + v) * k]
    const J = tint(o, [104, 66, 40]), T = tint(o, [176, 146, 104]), H = tint(o, [92, 60, 40]), dk = lifeMix(J, o.dark, 0.45), fill = (col, path) => { ctx.fillStyle = lifeRgb(col); lifePath(ctx, P, path) }
    const leg = (g, col) => { limb(ctx, L, [[0, 1], g.knee, g.foot], 9.5, 5.5, k, col); const c = Math.cos(g.toe), n = Math.sin(g.toe); stroke(ctx, L, [[g.foot[0], g.foot[1]], [g.foot[0] + 6.5 * c, g.foot[1] + 6.5 * n]], 4.4 * k, o.dark) }
    leg(legs[0], lifeMix(T, o.dark, 0.35)); kick(ctx, x - dir * 8 * k, o, 12, 80, 26, 19)
    const flap = -3 - 4 * Math.abs(sw)
    fill(J, [[-6, 67], [-10, 58, -9, 46, -13 + flap, 37], [-5, 33, 4, 34, 8, 37], [9, 48, 9, 60, 6, 67], [3, 71, -3, 71, -6, 67]])
    leg(legs[1], T)
    fill(J, [[-6, 67], [-9, 58, -8, 48, -8, 41], [-3, 38, 5, 39, 8, 42], [9, 50, 9, 60, 6, 67], [3, 71, -3, 71, -6, 67]]); fill(tint(o, [226, 204, 164]), [[4, 68], [8, 60, 8.6, 52, 8.2, 45], [6, 50, 5, 58, 4, 68]])
    const b = 3 * Math.max(0, -sw); stroke(ctx, P, [[5, 66], [-9, 43 + b]], 2.4 * k, dk); fill(tint(o, OLIVE), [[-17, 46 + b], [-18, 39 + b, -17, 33 + b, -14, 32 + b], [-9, 31 + b, -6, 32 + b, -5, 35 + b], [-4, 40 + b, -5, 45 + b, -7, 47 + b], [-11, 48 + b, -14, 48 + b, -17, 46 + b]])
    disc(ctx, P, 2, 76, 5.2 * k, o.dark)
    fill(H, [[-5, 79], [-5.5, 86, -3.5, 90, 0.5, 88.5], [3.5, 90, 8, 89, 8, 80], [3, 78, -2, 78, -5, 79]]); fill(lifeMix(H, o.dark, 0.25), [[-11.5, 80.5], [-6, 77.5, 8, 77, 16.5, 78.5], [12, 82, 6, 81.5, 2, 81.5], [-3, 81.5, -8, 83, -11.5, 80.5]])
    fill(tint(o, SUN), [[7, 47], [6, 56], [8, 59], [7.5, 64], [13.5, 64], [13, 59], [15, 56], [14, 47]]); limb(ctx, P, [[4, 63], [3, 49], [14, 50]], 5.5, 4.4, k, dk)      // what all the trouble is about
    // the other arm pumps against the leg, bent at the elbow; the whip follows the hand
    const q = (8 - 48 * sw) * Math.PI / 180, E = [1 - 14 * Math.sin(q), 63 - 14 * Math.cos(q)], f = q - 1.5, W = [E[0] - 13 * Math.sin(f), E[1] - 13 * Math.cos(f)], w = turn(o, 7), U = i => 4 * Math.sin(w - i * 1.1)
    ctx.strokeStyle = lifeRgb(o.dark); ctx.lineWidth = 2 * k; ctx.lineCap = "round"; ctx.beginPath(); soft(ctx, P, [W, [W[0] - 7, W[1] + 3], [-26, 58 + U(1)], [-39, 62 + 1.3 * U(2)], [-52, 57 + 1.6 * U(3)], [-64, 60 + 1.8 * U(4)]], true); ctx.stroke()
    limb(ctx, P, [[1, 63], E, W], 6, 4.6, k, J)
}
// the boy who runs in with a sign (lib/herald.js): p his pose, the hands, foot and board of the sign. The letters are strokes, and always the right way round
const LETTERS = { U: [[[0, 15], [0, 4], [1.5, 0.5], [4.5, 0], [7.5, 0.5], [9, 4], [9, 15]]], P: [[[0, 0], [0, 15], [5.5, 15], [8.6, 13.4], [8.6, 9], [5.5, 7.2], [0, 7.2]]], D: [[[0, 0], [0, 15], [4.5, 15], [8.4, 12], [9, 7.5], [8.4, 3], [4.5, 0], [0, 0]]], A: [[[0, 0], [4.5, 15], [9, 0]], [[1.7, 5], [7.3, 5]]], T: [[[0, 15], [9, 15]], [[4.5, 15], [4.5, 0]]], E: [[[8.5, 15], [0, 15], [0, 0], [8.5, 0]], [[0, 7.8], [7, 7.8]]] }
function paintHerald(ctx, x, o, p, hands, foot, board) {
    const k = o.k, dir = o.dir, y = o.ground(x), r = p.run, ph = p.phase, air = 5 * r * Math.max(0, Math.sin((((ph * 2) % 1 + 1) % 1 - 0.72) / 0.28 * Math.PI)) * (((ph * 2) % 1 + 1) % 1 > 0.72 ? 1 : 0), hop = p.hop
    // running legs, standing legs, and all that lies between
    const run = [runLeg(ph + 0.5), runLeg(ph)], low = Math.max(...run.map(g => Math.max(0, -6.5 * Math.sin(g.toe)) - g.foot[1])) + 2.4, hip = (low + air) * r + (40 - p.crouch) * (1 - r)
    const legs = run.map((g, i) => { const c = i ? 0 : p.cross, u = (i ? 8 : -8) + 23 * c, v = 2.4 + Math.min(5, hop * 0.3) * (i ? 0.4 : 1) - hip, d = Math.min(38.5, Math.hypot(u, v)), b = Math.sqrt(Math.max(0, 380 - d * d / 4)), S = { knee: [u / 2 - v / d * b, v / 2 + u / d * b], foot: [u, v], toe: -0.9 * c - 0.03 * Math.min(12, hop) }, m = (a, z) => z + (a - z) * r
        return { knee: [m(g.knee[0], S.knee[0]), m(g.knee[1], S.knee[1])], foot: [m(g.foot[0], S.foot[0]), m(g.foot[1], S.foot[1])], toe: m(g.toe, S.toe) } })
    const slant = 0.24 * r + Math.sin(p.lean * Math.PI / 180), up = hip - 40 + hop, G = (u, v) => [x + dir * u * k, y - (v + hop + (low - 39 + air) * r) * k], P = (u, v) => [x + dir * (u + slant * (v - 40)) * k, y - (v + up) * k], L = (u, v) => [x + dir * u * k, y - (hip + hop + v) * k]
    const fill = (Q, col, path) => { ctx.fillStyle = lifeRgb(col); lifePath(ctx, Q, path) }, sw = r * Math.sin(2 * Math.PI * ph + 0.5), pant = tint(o, CREAM), coat = tint(o, INDIGO)
    if (r > 0.25) kick(ctx, x - dir * 8 * k, o, 12, 80 * r, 26 * r, 19 * r)
    return lit(ctx, x, o, () => {
        const leg = (g, col) => { limb(ctx, L, [[0, 1], g.knee, g.foot], 10, 5.5, k, col); const c = Math.cos(g.toe), n = Math.sin(g.toe); stroke(ctx, L, [[g.foot[0], g.foot[1]], [g.foot[0] + 6.5 * c, g.foot[1] + 6.5 * n]], 4.4 * k, o.dark) }
        // an arm from the shoulder to the hand, the elbow hanging
        const arm = (su, h, z, col) => { const s = P(su, 63), w = G(h[0], h[1]), dx = w[0] - s[0], dy = w[1] - s[1], d = Math.max(1, Math.hypot(dx, dy)), b = Math.sqrt(Math.max(0, 225 * k * k - d * d / 4)), t = dx * dir >= 0 ? 1 : -1, E = [s[0] + dx / 2 - dir * t * dy / d * b, s[1] + dy / 2 + dir * t * dx / d * b], q = (a, c) => [a, c]; limb(ctx, q, [s, E, w], 6.4 * k, 4.6 * k, 1, col); disc(ctx, q, w[0], w[1], z * k, o.dark) }
        const sign = () => {
            stroke(ctx, G, [foot, board], 3.4 * k, tint(o, [120, 84, 54])); const c = G(board[0], board[1]), q = Math.cos(p.spin * Math.PI / 180); ctx.save(); ctx.translate(c[0], c[1]); ctx.rotate(dir * p.tilt * Math.PI / 180)
            const wide = Math.max(0.05, Math.abs(q)), B = (u, v) => [u * wide * k, -v * k]; fill(B, tint(o, HOT), [[-47, 17], [47, 18], [46, -17], [-46.5, -18], [-47, 17]]); fill(B, tint(o, q < 0 ? CLAY : SALT), [[-43.5, 13.5], [43.5, 14.5], [42.5, -13.5], [-43, -14.5], [-43.5, 13.5]])
            if (q > 0) [..."UPDATE"].forEach((l, i) => { for (const s of LETTERS[l]) stroke(ctx, (u, v) => B(u - 37 + i * 13, v - 7.5), s, 3.3 * k, o.dark) }); ctx.restore() }
        arm(-3, hands[1], p.fist > 0 ? 0 : 3, lifeMix(coat, o.dark, 0.35)); leg(legs[0], lifeMix(pant, o.dark, 0.4)); leg(legs[1], pant)
        const wind = -4 * r - 3 * Math.abs(sw); fill(P, coat, [[-6, 67], [-9, 58, -8, 48, -9, 42], [-10, 38, -10 + wind, 34, -10 + wind, 30], [-3, 27, 5, 28, 9, 31], [10, 40, 9, 58, 6, 67], [3, 71, -3, 71, -6, 67]])
        stroke(ctx, P, [[-8, 45], [0, 43], [8.6, 45]], 4.6 * k, tint(o, HOT)); fill(P, tint(o, HOT), [[-7, 46], [-13 + wind, 42, -14 + 2 * wind, 38, -17 + 2 * wind, 33], [-13 + wind, 33, -8 + wind, 38, -6, 43], [-6, 44, -6, 45, -7, 46]])
        const h = p.look; disc(ctx, P, 2 + h, 77, 5.4 * k, o.dark); fill(P, tint(o, OCHRE), [[-6 + h, 78], [-7 + h, 85, -3 + h, 89, 2 + h, 88.5], [8 + h, 88, 10 + h, 83, 8 + h, 79], [4 + h, 81.5, -2 + h, 81, -6 + h, 78]]); fill(P, tint(o, OCHRE), [[-5 + h, 81], [-11 + h + wind, 78, -12 + h + wind, 72, -14 + h + 2 * wind, 67], [-9 + h + wind, 68, -5 + h, 73, -3 + h, 79], [-4 + h, 80, -4 + h, 81, -5 + h, 81]])
        sign(); arm(3, hands[0], 3, coat)
        if (hands[1][1] > 70 || p.bw > 0.5) arm(-3, hands[1], 3, coat)      // over the pole, or in front of the face
        if (p.fist > 0) { const w = hands[1], z = 3 + 2.4 * p.fist; arm(-3, w, z, coat); if (p.fist > 0.6 && !FLAT) for (const q of [-1, 1]) { const a = G(w[0], w[1]); ctx.strokeStyle = lifeRgb(o.dark); ctx.lineWidth = 2 * k; for (const n of [0.35, -0.35]) { ctx.beginPath(); ctx.arc(a[0], a[1], (z + 5) * k, (q > 0 ? 0 : Math.PI) + n - 0.22, (q > 0 ? 0 : Math.PI) + n + 0.22); ctx.stroke() } } }
    })
}
// what is after him. Two marks on the stone, half a turn apart: they show it rolling
function paintBoulder(ctx, x, o, walked) {
    const k = o.k, r = 58, y = o.ground(x) - (r - 2) * k, a = walked / (r * k), S = tint(o, [150, 112, 84]), P = (u, v) => [x + o.dir * (u * Math.cos(a) + v * Math.sin(a)) * k, y - (-u * Math.sin(a) + v * Math.cos(a)) * k]
    ctx.fillStyle = lifeRgb(lifeMix(S, o.dark, 0.42)); ctx.beginPath(); for (let i = 0; i <= 40; i++) { const t = i / 40 * 2 * Math.PI, q = r * (1 + 0.022 * Math.sin(4 * t) + 0.018 * Math.sin(6 * t + 1)), p = P(q * Math.cos(t), q * Math.sin(t)); if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]) } ctx.closePath(); ctx.fill()
    disc(ctx, (u, v) => [x + (o.lightX > x ? 1 : -1) * u * k, y - v * k], 7, 7, (r - 12) * k, S)
    for (const s of [1, -1]) { stroke(ctx, P, [[14 * s, 40 * s], [22 * s, 24 * s], [15 * s, 12 * s], [24 * s, 2 * s]], 3 * k, lifeMix(S, o.dark, 0.5)); disc(ctx, P, -26 * s, 14 * s, 6 * k, lifeMix(S, o.dark, 0.28)) }
    kick(ctx, x - o.dir * 34 * k, o, 18, 100, 58, 36); kick(ctx, x + o.dir * 34 * k, o, 7, 34, 18, 16)
}
// the gods: taller than anyone, bare chest, white kilt, a broad collar and the head of an animal
function paintGod(ctx, x, o, walked, e, seed) {
    const g = guest(ctx, x, o, walked, e, seed), skin = tint(o, e.skin || [128, 80, 54]), far = lifeMix(skin, o.dark, 0.35), gold = tint(o, [206, 150, 66]), linen = tint(o, CREAM), wig = tint(o, e.wig || INDIGO), head = tint(o, e.fur)
    const { P, k, fill, sw } = g
    g.arm(-11 - 4 * sw, 40, 5, far, -3)
    g.legs(skin, gold, 8, 5)
    if (e.gown) fill(tint(o, e.gown), [[-5, 62], [-7, 48, -9, 26, -9 + g.blow, 9], [-2, 6, 5, 6, 10 + 2 * sw, 9], [8, 28, 6, 46, 6, 62], [2, 64, -2, 64, -5, 62]])
    else {
        fill(skin, [[-7, 66], [-8, 56, -6, 48, -5.5, 42], [6, 42], [6.5, 50, 9, 58, 7, 66], [3, 70, -3, 70, -7, 66]])
        fill(linen, [[-6.5, 46], [-9, 38, -10, 30, -10 + g.blow * 0.6, 23], [-3, 21, 3, 21, 7, 22], [12 + sw, 24], [10, 34, 8, 42, 6.5, 46]]); fill(gold, [[1, 45], [6, 45], [10 + sw, 21], [4 + sw, 20]])
        g.line([[-6, 46], [6.5, 46]], 3.4, gold)
    }
    fill(gold, [[-7.5, 65], [-6, 57, 6, 56, 8, 64], [5, 70, -4, 71, -7.5, 65]])
    // the wig falls behind, the head looks ahead
    fill(wig, [[-1, 88], [-8, 88, -9, 78, -10, 62], [-7, 59, -3, 60, -2, 64], [0, 70, 5, 72, 5, 78], [5, 85, 3, 88, -1, 88]])
    if (e.god === "jackal") { fill(head, [[-3, 86], [0, 90, 5, 88, 9, 84], [14, 82.5, 19, 81, 20, 79], [19.5, 76.5, 12, 76, 8, 75], [4, 73, 0, 74, -2, 77]]); fill(head, [[-4, 84], [-5, 92, -4, 100, -2, 105], [1, 100, 3, 93, 3, 86]]); fill(lifeMix(head, o.dark, 0.4), [[1, 86], [1, 93, 3, 99, 5, 102], [7, 97, 7, 91, 6, 86]]) }
    if (e.god === "falcon") { fill(head, [[-4, 78], [-5, 88, 1, 92, 7, 89], [11, 87, 13, 84, 13, 79], [11.5, 81, 9.5, 80, 8, 78], [6, 74, -2, 72, -4, 78]]); fill(gold, [[8.5, 85.5], [12, 85.5, 15, 82, 13.2, 76.5], [12, 79.5, 10, 80, 8, 80]]) }
    if (e.god === "ibis") { fill(head, [[-4, 78], [-4, 87, 2, 90, 7, 86], [9, 83, 8, 78, 4, 76], [0, 74, -3, 75, -4, 78]]); limb(ctx, P, [[6, 83], [15, 82], [22, 75], [25, 65]], 4.4, 2, k, o.dark) }
    if (e.god === "crocodile") { fill(head, [[-4, 80], [-3, 88, 3, 89, 7, 86], [14, 85, 24, 82.5, 28, 82], [30, 79, 27, 77, 24, 77], [16, 76.5, 8, 75, 4, 74], [-1, 73, -4, 76, -4, 80]]); g.line([[8, 79.5], [26, 79.5]], 2, lifeMix(head, o.dark, 0.6)) }
    if (e.god === "cat") { fill(head, [[-4, 79], [-4, 87, 1, 90, 6, 87], [10, 85, 11, 80, 9, 78], [6, 74, -3, 73, -4, 79]]); fill(head, [[-4, 85], [-3.5, 96], [2, 88]]); fill(head, [[2, 88], [5.5, 96], [7, 85]]); g.dot(-3, 82, 2.2, gold) }
    if (e.sun) { g.dot(1, 103, 12.5, gold); g.dot(1, 103, 10, tint(o, e.sun)) }
    if (e.crown) { fill(gold, [[-3, 88], [-5, 98, -7, 106, -4, 112], [0, 108, 1, 100, 1, 94], [2, 100, 4, 108, 8, 111], [10, 104, 7, 96, 5, 88]]) }
    g.arm(e.staff ? 20 : 13, 52, 5.5, skin, 1)
    if (e.staff) { g.line([[21 - 2 * sw, 2], [20 + sw * 0.5, 92]], 2.6, gold); g.line([[19 + sw * 0.5, 91], [26 + sw * 0.5, 95]], 4, gold); g.line([[21 - 2 * sw, 3], [18 - 2 * sw, 0.5]], 2.4, gold) } else { g.line([[13, 51], [13, 38]], 2.8, gold); g.line([[8.5, 45], [17.5, 45]], 2.8, gold); const c = P(13, 54); ctx.strokeStyle = lifeRgb(gold); ctx.lineWidth = 2.6 * k; ctx.beginPath(); ctx.arc(c[0], c[1], 4 * k, 0, 6.3); ctx.stroke() }
}
// the medjay: a pointed hood, pale cloth, a round shield on his back and a bow in his hand
function paintMedjay(ctx, x, o, walked, e, seed) {
    const g = guest(ctx, x, o, walked, e, seed), W = tint(o, SALT), sh = lifeMix(W, o.dark, 0.26), L = tint(o, [104, 68, 44]), { fill, sw, blow } = g
    g.legs(lifeMix(W, o.dark, 0.14), o.dark, 9, 6)
    fill(sh, [[-3, 68], [-12, 58, -16 + blow, 40, -19 + blow * 1.8, 20], [-12 + blow, 22, -6, 18, -2 + sw, 22], [2, 40, 3, 56, 3, 68]])
    fill(W, [[-6, 67], [-8, 56, -8, 46, -10, 28], [-4, 25, 1, 29, 3, 24], [6, 26, 10, 27, 11 + sw, 26], [9, 42, 8.5, 56, 6.5, 66], [3, 71, -3, 71, -6, 67]])
    fill(tint(o, e.sash), [[-8.2, 48], [-3, 45, 4, 45, 8.6, 47], [8.8, 43], [4, 41, -3, 41, -8.6, 44]]); fill(tint(o, e.sash), [[2, 44], [6, 44], [7 + sw, 22], [3 + sw, 24]])
    g.dot(-11, 56, 11.5, L); g.dot(-11, 56, 8.6, tint(o, INDIGO)); g.dot(-11, 56, 3, tint(o, OCHRE))
    g.line([[6, 66], [-5, 48]], 2.6, L)
    fill(o.dark, [[0, 82], [6, 83, 9.5, 79, 9, 75], [8.5, 71, 6, 69, 5, 65], [0, 64], [0, 82]])      // no face: only the dark under the hood
    fill(W, [[-7, 66], [-8, 76, -6, 86, 1, 87.5], [6, 87, 10, 83, 13, 77.5], [9, 79.5, 6, 79, 4.5, 76], [3.5, 72, 5, 69, 5, 66], [1, 63, -4, 63, -7, 66]]); fill(sh, [[-7, 66], [-8, 76, -6, 85, 0, 87.3], [-3, 80, -3, 72, -2, 64]])
    g.arm(21, 48, 5.2, W, 1); if (o.reach) g.arm(18, 34, 5, sh, 1); ctx.strokeStyle = lifeRgb(L); ctx.lineWidth = 2.8 * g.k; ctx.beginPath(); soft(ctx, g.P, [[17, 74], [27, 65], [22, 48], [27, 30], [17, 20]], true); ctx.stroke(); g.line([[17, 74], [17, 20]], 1.3, o.dark)
}
// the people of the deep desert: close-fitting grey suits, a hood, a tube from the nose, blue eyes; hooks on the back, a thumper
function paintDeepFolk(ctx, x, o, walked, e, seed) {
    const g = guest(ctx, x, o, walked, e, seed), S = tint(o, [92, 84, 82]), s2 = lifeMix(S, o.dark, 0.4), C = tint(o, e.cloak || [176, 142, 104]), c2 = lifeMix(C, o.dark, 0.32), { fill, sw, blow } = g
    if (e.hooks) { g.line([[-16, 34], [4, 104]], 2.4, o.dark); g.line([[4, 104], [11, 102], [12, 95]], 2.4, o.dark); g.line([[-20, 38], [-3, 106]], 2.4, s2); g.line([[-3, 106], [4, 105], [5, 98]], 2.4, s2) }
    g.arm(-11 - 5 * sw, 42, 5, s2, -3); g.legs(S, o.dark, 9, 6)
    fill(c2, [[-2, 70], [-11, 60, -16 + blow, 42, -20 + 1.8 * blow, 15], [-12 + blow, 18, -6, 13, -1 + sw, 17], [1, 38, 3, 56, 3, 68]])
    fill(S, [[-6, 66], [-7, 54, -6, 44, -6, 36], [6, 36], [7, 46, 8, 58, 6, 66], [3, 70, -3, 70, -6, 66]]); g.line([[-5, 57], [7, 55]], 2, s2); g.line([[-5, 47], [6.6, 46]], 2, s2); g.line([[-6, 39], [6, 39]], 3.4, s2)
    fill(C, [[-4, 70], [-10, 58, -12 + blow, 44, -14 + blow, 30], [-8, 32, -5, 40, -3, 50], [-1, 60, 1, 66, 4, 68]])
    fill(o.dark, [[-3, 82], [5, 84, 8.5, 80, 8, 75], [7.5, 70, 5, 68, 3, 66], [-3, 66], [-3, 82]])
    fill(C, [[-7, 64], [-9, 76, -5, 87, 2, 86.5], [6, 86, 8, 83, 8.6, 79.5], [5, 80.5, 3, 78, 3, 74], [3, 70, 5, 67, 6, 64], [2, 61, -4, 61, -7, 64]])
    g.line([[8, 74], [9, 69], [5, 62]], 2, s2); g.dot(6.4, 77.6, 1.7, o.dim > 0.6 ? lifeMix([70, 150, 220], o.dark, 0.3) : [70, 150, 220]); g.arm(12, 48, 5, S, 1)
    if (e.thumper) { g.line([[13, 30], [13, 74]], 4.4, tint(o, [120, 100, 84])); g.line([[13, 66], [13, 76]], 7.5, s2); g.line([[13, 30], [13, 22]], 2.2, o.dark) }
}
// five who cross the desert to settle an old score: each known by coat and hair alone. Standing still they strike a pose (still: 0-1)
function paintCrusader(ctx, x, o, walked, e, seed) {
    const g = guest(ctx, x, o, walked, e, seed), { P, k, fill, sw, blow, line, dot, arm } = g, still = Math.max(0, 1 - g.go) * (1 - (o.kneel || 0)), gold = tint(o, [226, 172, 78]), skin = tint(o, [150, 96, 68]), shade = c => lifeMix(c, o.dark, 0.38), to = (a, b) => a + (b - a) * still
    const head = () => { fill(skin, [[-3, 65], [-3.5, 72, -5, 76, -4, 82], [0, 86, 6, 86, 8, 81], [9, 77, 8.5, 73, 6.5, 71], [4, 70, 3.5, 68, 3.5, 65]]) }
    const legs = (c, foot, w0, w1) => { if ((o.kneel || 0) < 0.5) return g.legs(c, foot, w0, w1); for (const u of [3, 0]) { limb(ctx, P, [[0, 43], [10 + u, 40], [9 + u, 29.5], [-12 + u, 28.5]], w0 * 1.1, w1, k, u ? shade(c) : c); line([[-12 + u, 28], [-16 + u, 28]], 4, foot) } }      // on their knees: no robe hides it
    if (e.who === "cap") {        // a long dark coat blown open, a chain on the collar, and a cap that has become one with the hair
        const C = tint(o, [58, 66, 124]), c2 = shade(C)
        legs(c2, o.dark, 9, 6.5)
        fill(c2, [[-4, 67], [-12, 54, -17 + blow, 38, -21 + 2 * blow, 14], [-13 + blow, 17, -7, 13, -2 + sw, 17], [2, 36, 3, 54, 3, 67]])
        fill(C, [[-7, 68], [-10, 56, -9, 44, -13 + 0.6 * blow, 16], [-8, 13, -3, 14, 0.5, 16], [1, 34, 3, 46, 4, 52], [5, 56, 6, 60, 6, 68], [3, 71, -3, 71, -7, 68]]); fill(tint(o, OLIVE), [[1, 66], [2, 56, 2, 48, 1.5, 42], [6.5, 42], [7.5, 50, 9, 58, 6.5, 66]])
        head(); fill(C, [[-6.5, 64], [-7, 76], [-2, 73, 3, 69, 6, 66]]); line([[-5, 71], [0, 64], [6, 63]], 2.6, gold)
        fill(o.dark, [[-3, 74], [-8, 73], [-6.5, 77], [-11, 78], [-7.5, 81], [-10, 85], [-5, 86], [2, 85], [0, 79]]); fill(c2, [[-6, 81], [-7, 88, -3, 91.5, 2, 91], [8, 91, 10, 87, 9, 82], [4, 81, -1, 81, -6, 81]]); line([[6, 82.4], [15, 80]], 3, c2); dot(7, 86.5, 2, gold)
        arm(to(3, 13), to(43, 80), 6.4, c2, to(-6, 9))                                                     // hands in the pockets, or one at the peak of the cap
    } else if (e.who === "hat") { // the eldest: a brown hat, a white beard, sleeves rolled up and a bag
        const S = tint(o, [206, 172, 112]), T = tint(o, [116, 86, 60]), H = tint(o, [112, 70, 44])
        arm(-10 - 5 * sw, 41, 5.6, shade(skin), -3); legs(T, o.dark, 9.6, 6.8)
        fill(S, [[-8, 66], [-10, 56, -8, 47, -7.5, 40], [7.5, 40], [8, 48, 11, 57, 8, 66], [3, 71, -3, 71, -8, 66]]); line([[-7.6, 42], [7.6, 42]], 3.4, o.dark); line([[6, 67], [-9, 46]], 2.6, H)
        fill(H, [[-17, 48], [-18, 34], [-7, 33], [-6, 47]]); head(); fill(tint(o, SALT), [[-3.5, 80], [-4, 74, -1, 68, 4, 67], [9, 67, 10, 71, 9, 75], [5, 75, 2, 76, 0, 80]])
        fill(H, [[-5, 82], [-5, 90, -2, 93, 1, 90.5], [4, 93, 8.5, 91, 8.5, 82]]); line([[-12, 82.6], [-2, 81.4], [15, 81]], 3, shade(H)); line([[-5, 84], [8.4, 84]], 2.2, o.dark)
        arm(to(12 + 5 * sw, 9), to(43, 44), 5.8, skin, to(1, 9))
    } else if (e.who === "robe") { // the fortune-teller: a long red robe, heavy gold at the neck, hair tied in knots
        const R = tint(o, [150, 58, 44]), r2 = shade(R)
        legs(r2, o.dark, 7, 5.5); arm(-10 - 4 * sw, 42, 6.6, r2, -3)
        fill(r2, [[-5, 66], [-12, 48, -14 + blow, 28, -17 + 1.6 * blow, 8], [-8, 6, -2, 8, 2, 9], [4, 30, 4, 50, 3, 66]]); fill(R, [[-7.5, 67], [-9, 54, -9, 36, -11 + 0.5 * blow, 8], [-4, 5, 5, 5, 10 + sw, 8], [10, 30, 9.5, 52, 7.5, 67], [3, 71, -3, 71, -7.5, 67]])
        fill(tint(o, e.sash), [[2, 62], [7.6, 62], [10 + sw, 8], [4 + sw, 7]]); line([[-8.6, 45], [9, 45]], 3.6, tint(o, CREAM)); line([[-6, 66], [1, 61.5], [7.4, 65]], 4, gold)
        head(); fill(o.dark, [[-4, 74], [-6, 80, -5, 86, 1, 87], [6, 87.5, 9, 85, 8.6, 81], [3, 81, 0, 79, -1, 74]]); for (const [u, v] of [[-5.4, 84], [-2, 89], [3, 90.6], [7.4, 88]]) dot(u, v, 3.5, o.dark); line([[-4.6, 81.5], [8.6, 82]], 2, tint(o, CREAM))
        arm(to(12 + 4 * sw, 8), to(43, 57), 7, R, to(1, 11)); if (still > 0.5) arm(9, 53, 6, r2, 10)       // arms folded
    } else if (e.who === "green") { // a green uniform buttoned to the chin, and one long red lock
        const G = tint(o, [92, 158, 104]), g2 = shade(G), H = tint(o, [206, 92, 84])
        arm(-9 - 5 * sw, 41, 5, g2, -3); legs(g2, o.dark, 8, 5.6)
        fill(g2, [[-4, 60], [-10, 46, -12 + blow, 34, -14 + 1.3 * blow, 22], [-7, 20, -2, 22, 2, 24], [3, 60]]); fill(G, [[-6, 67], [-7.5, 56, -7, 46, -10 + 0.4 * blow, 22], [-4, 20, 4, 20, 8 + sw, 23], [8, 36, 8.5, 54, 6, 67], [3, 71, -3, 71, -6, 67]]); line([[4.4, 65], [5, 30]], 1.8, gold)
        head(); fill(G, [[-5, 64], [-5.5, 71], [5.5, 70], [6, 64]])
        fill(H, [[-3, 70], [-8, 74, -8, 83, -4, 87], [1, 91, 8, 89, 9.5, 83], [6, 82, 3, 81, 1, 77], [0, 74, -1, 71, -3, 70]]); const n = blow * 0.8 + sw; ctx.strokeStyle = lifeRgb(H); ctx.lineWidth = 3 * k; ctx.lineCap = "round"; ctx.beginPath(); soft(ctx, P, [[7, 86], [13, 84], [12.5 + n * 0.4, 76], [10 + n, 69]], true); ctx.stroke()
        arm(to(11 + 5 * sw, 14), to(41, 72), 5, G, to(1, 8))                                               // two fingers at the lock
    } else {                       // bare shoulders, a black top, pale trousers and silver hair straight up
        const T = tint(o, [206, 178, 130]), K = lifeMix(o.dark, [70, 60, 78], 0.35), H = tint(o, SALT)
        arm(-10 - 6 * sw, 42, 6, shade(skin), -3); legs(T, o.dark, 9.6, 7.4)
        fill(skin, [[-8.5, 66], [-9, 60], [8.5, 60], [8.5, 66], [3, 70, -3, 70, -8.5, 66]]); fill(K, [[-5, 68], [-9, 58, -7, 48, -7, 41], [7, 41], [7.4, 48, 10, 58, 4, 68]]); line([[-7, 42.4], [7, 42.4]], 3.2, tint(o, OCHRE))
        head(); fill(H, [[-4.5, 76], [-5.5, 84, -7, 92, -6.6, 99], [-3, 102, 6, 102.5, 9.6, 100], [9.6, 94, 8.8, 88, 8.4, 83], [4, 82, 0, 80, -4.5, 76]]); line([[-1.6, 74], [-1.6, 70.5]], 2, H)
        arm(to(12 + 6 * sw, 21), to(42, 82), 6, skin, to(1, 3))                                            // one arm at the sky
    }
}
// the little dog that comes last, and only because it wants to
function paintTerrier(ctx, x, o, walked, e, seed) {
    const k = o.k, y = o.ground(x), go = o.go === undefined ? 1 : o.go, a = 2 * Math.PI * (walked / (e.box.len * k) + (seed || 0)), hop = 1.2 * Math.abs(Math.sin(a)) * go, P = (u, v) => [x + o.dir * u * k, y - (v + hop) * k], F = (u, v) => [x + o.dir * u * k, y - v * k], fill = (c, p) => { ctx.fillStyle = lifeRgb(c); lifePath(ctx, P, p) }
    const B = lifeMix(o.dark, [70, 56, 52], 0.4), W = tint(o, SALT), leg = (u, q, c) => limb(ctx, F, [[u, 17], [u + 5 * Math.sin(a + q) * go, 1.8 + 4 * Math.max(0, Math.cos(a + q)) * go]], 6, 4, k, c)
    leg(-10, 3.4, lifeMix(B, o.dark, 0.5)); leg(11, 0.3, lifeMix(W, o.dark, 0.5))
    fill(B, [[-15, 17], [-17, 24, -12, 28, -5, 27], [2, 26, 8, 28, 13, 31], [19, 29, 18, 18, 14, 13], [6, 10, -10, 12, -15, 17]]); stroke(ctx, P, [[-15, 25], [-19, 28 + Math.sin(turn(o, 9))]], 3 * k, B); fill(W, [[10, 30], [18, 30, 19, 20, 14, 13], [9, 14, 9, 22, 10, 30]])
    leg(-12, 0, B); leg(13, 3.7, W)
    fill(B, [[9, 32], [8, 41, 13, 46, 19, 45], [26, 44, 27, 38, 26, 34], [22, 29, 13, 27, 9, 32]]); fill(B, [[10, 41], [8, 51], [15, 45]]); fill(B, [[18, 45], [22, 52], [24, 43]]); fill(W, [[20, 45], [21, 40, 21, 38, 19, 35], [21, 31, 27, 31, 28.5, 34], [28, 38, 24, 39, 23.4, 44]]); disc(ctx, P, 27.6, 36.6, 1.7 * k, o.dark)
}
// the merchants have as many camels as the screen has room for
// ---- the guests of the landscapes ----
// people of the old kingdom: a kilt or a long robe, bare shoulders
function paintFellah(ctx, x, o, walked, e, seed) {
    const g = guest(ctx, x, o, walked, e, seed), { P: P0, sw, go, k } = g, tilt = e.pull ? 0.3 : e.shove ? 0.34 : 0, P = (u, v) => P0(u + tilt * Math.max(0, v - 14), v - tilt * 0.12 * Math.max(0, v - 14)), skin = tint(o, [132, 84, 58]), far = lifeMix(skin, o.dark, 0.35), K = tint(o, e.kilt || CREAM), K2 = lifeMix(K, o.dark, 0.35), gold = tint(o, [220, 168, 76])
    const fill = (c, p) => { ctx.fillStyle = lifeRgb(c); lifePath(ctx, P, p) }, line = (p, w, c) => stroke(ctx, P, p, w * k, c), arm = (u, v, c, bend) => limb(ctx, P, [[1, 63], [(u + 1) / 2 + (bend || 0), (v + 63) / 2 - 5], [u, v]], 5, 3.8, k, c)
    g.legs(skin, skin, 7.5, 5.2); const wave = Math.sin(turn(o, 3) + seed * 11)
    if (e.pull) arm(17, 55, far); else if (e.shove) arm(26, 58, far); else if (e.mourn) arm(9 + 3 * wave, 100, far, 5); else arm(-5 - 6 * sw * go, 40, far, -2)
    fill(skin, [[-6, 42], [-9, 54, -9, 62, -7, 67], [-3, 70, 4, 70, 7, 66], [9, 58, 7, 50, 6, 42]])
    if (e.long) { fill(K2, [[-7, 58], [-9, 40, -11, 24, -12 + 2 * sw, 9], [2, 7], [3, 40], [2, 58]]); fill(K, [[-6, 66], [-8, 46, -8, 26, -8 + 2 * sw, 8], [9 + 3 * sw, 8], [9, 28, 9, 48, 7, 62], [2, 56]]) }
    else { fill(K2, [[-7, 47], [-10, 36, -11 + sw, 24, -11 + 2 * sw, 21], [2, 22], [3, 47]]); fill(K, [[-6, 47], [-7, 34, -6, 27, -6 + 2 * sw, 22], [10 + 3 * sw, 23], [9, 34, 7, 40, 6, 47]]); line([[-7, 46], [7, 46]], 3, tint(o, RUST)) }
    if (e.jackal) { const B = lifeMix([38, 32, 40], o.dark, 0.3); fill(B, [[-6, 66], [-8, 78, -5, 88, 1, 88], [7, 88, 13, 82, 23, 79], [24, 75, 18, 74, 10, 74], [7, 72, 6, 69, 6, 65]]); fill(B, [[-4, 85], [-5, 100], [1, 89]]); fill(B, [[0, 87], [2, 101], [6, 87]]); line([[-6, 67], [0, 63], [7, 66]], 3.4, gold) }
    else { line([[1, 66], [2, 72]], 5, skin); disc(ctx, P, 2.2, 77, 6.3 * k, skin); if (e.hair) fill(lifeMix([44, 32, 30], o.dark, 0.3), [[7, 82], [2, 87, -7, 84, -7, 76], [-9, 68, -11, 62, -9, 58], [-3, 60, -1, 70, 1, 79]]); else if (!e.bald) fill(tint(o, e.cloth || CREAM), [[8.5, 79], [6, 86, -5, 86, -5.5, 77], [-8, 70, -9, 66, -8, 63], [-3, 65, -2, 74, 0, 78]]) }
    if (e.long && !e.hair) line([[-6, 66], [1, 61], [7, 66]], 3.4, gold)
    if (e.pull) { arm(20, 56, skin); stroke(ctx, P0, [[-24, 54], [0, 55], [23, 54]], 2.6 * k, tint(o, [176, 140, 88])) } else if (e.shove) arm(29, 52, skin); else if (e.mourn) arm(-7 + 4 * wave, 101, skin, 7)
    else if (e.staff) { line([[17, 2], [15, 92]], 2.8, o.dark); arm(15.5, 58, skin) } else if (e.fan) { line([[13, 40], [10, 116]], 2.6, o.dark); fill(tint(o, [66, 128, 120]), [[2, 116], [0, 136, 20, 140, 20, 117], [14, 113, 7, 113, 2, 116]]); arm(12, 60, skin) }
    else if (e.leash) { stroke(ctx, P, [[-12, 47], [-44, 30], [-78, 23]], 2.4 * k, tint(o, RUST)); arm(-12, 47, skin, -4) } else if (e.basket) { fill(tint(o, OCHRE), [[8, 84], [6, 96], [28, 96], [25, 84]]); for (const u of [11, 18, 24]) line([[u, 95], [u + 4, 104]], 3.4, lifeMix(tint(o, [170, 184, 184]), o.dark, 0.1)); arm(17, 85, skin, 6) }
    else if (e.censer) { const u = 24 + 3 * wave; line([[15, 58], [u, 34]], 2, gold); disc(ctx, P, u, 32, 4.4 * k, gold); for (let i = 0; i < 4; i++) disc(ctx, P, u - 6 - i * 7 - 2 * Math.sin(turn(o, 2) + i), 42 + i * 11, (3.4 + 2 * i) * k * 0.8, lifeMix(tint(o, CREAM), o.haze, 0.45)); arm(15, 58, skin) } else arm(9 + 7 * sw * go, 42, skin, -2)
}
function paintSledge(ctx, x, o, walked, e) {      // a block of stone, or a coffin under its canopy; the rope goes to those in front
    const k = o.k, y = o.ground(x), P = (u, v) => [x + o.dir * u * k, y - (v + 0.6 * Math.sin(walked / (9 * k))) * k], fill = (c, p) => { ctx.fillStyle = lifeRgb(c); lifePath(ctx, P, p) }, line = (p, w, c) => stroke(ctx, P, p, w * k, c), wood = tint(o, [112, 72, 46]), rope = tint(o, [176, 140, 88])
    line([[80, 14], [108, 54]], 2.6, rope); line([[-74, 5], [70, 5], [86, 16]], 7, wood); for (const u of [-54, -10, 36]) line([[u, 5], [u, 13]], 6, wood); line([[-66, 13], [64, 13]], 5, lifeMix(wood, o.dark, 0.3))
    if (e.mark) { const S = tint(o, [232, 208, 164]), s2 = lifeMix(S, o.dark, 0.36); fill(S, [[-56, 15], [-56, 84], [52, 84], [52, 15]]); fill(s2, [[-56, 15], [-56, 84], [-30, 84], [-30, 15]]); fill(lifeMix(S, o.rim, 0.25), [[-56, 78], [-56, 85], [52, 85], [52, 78]]); fill(tint(o, e.mark), [[4, 40], [14, 60], [24, 40]]); line([[-44, 14], [-42, 86]], 3, rope); line([[40, 14], [40, 86]], 3, rope); return }
    const gold = tint(o, [220, 168, 76]), blue = tint(o, [58, 92, 116]); fill(gold, [[-52, 24], [-54, 40, -34, 42, -20, 40], [10, 40, 28, 46, 40, 44], [54, 42, 56, 26, 44, 24], [20, 20, -40, 20, -52, 24]]); for (const u of [-34, -18, -2, 14]) line([[u, 23], [u, 39]], 5, blue); fill(blue, [[26, 44], [30, 50, 48, 50, 52, 40], [54, 30, 52, 24, 46, 24], [40, 30, 36, 40, 26, 44]])
    for (const u of [-58, 56]) line([[u, 14], [u, 106]], 3.6, wood); fill(tint(o, e.coffin), [[-68, 104], [-62, 122, 58, 122, 66, 104]]); fill(lifeMix(tint(o, e.coffin), o.dark, 0.4), [[-68, 98], [-68, 105], [66, 105], [66, 98]])
}
function paintBarque(ctx, x, o, walked, e, seed) {
    const k = o.k, y = o.ground(x), go = o.go === undefined ? 1 : o.go, bob = 0.9 * Math.cos(4 * Math.PI * walked / (46 * k)) * go, P = (u, v) => [x + o.dir * u * k, y - (v + bob) * k], fill = (c, p) => { ctx.fillStyle = lifeRgb(c); lifePath(ctx, P, p) }, line = (p, w, c) => stroke(ctx, P, p, w * k, c), gold = tint(o, [224, 172, 78]), g2 = lifeMix(gold, o.dark, 0.38), blue = tint(o, [58, 92, 116])
    for (const u of [-72, -30, 30, 72]) paintFellah(ctx, x + o.dir * (u + 9) * k, Object.assign({}, o, { dark: lifeMix(o.dark, o.haze, 0.1) }), walked, { bald: true, long: true, size: 0.98 }, seed + 0.5); line([[-104, 69], [104, 69]], 4.6, lifeMix(tint(o, [112, 72, 46]), o.dark, 0.2)); for (const u of [-72, -30, 30, 72]) paintFellah(ctx, x + o.dir * u * k, o, walked, { bald: true, long: true, size: 0.98 }, seed)
    line([[-106, 66], [106, 66]], 5, tint(o, [132, 86, 52]))
    fill(gold, [[-112, 116], [-100, 88, -64, 74, 0, 74], [64, 74, 100, 88, 112, 116], [92, 100, 60, 92, 0, 92], [-60, 92, -92, 100, -112, 116]]); fill(g2, [[-84, 88], [-40, 74, 40, 74, 84, 88], [40, 81, -40, 81, -84, 88]])
    for (const d of [-1, 1]) { fill(gold, [[d * 104, 110], [d * 108, 126, d * 116, 130, d * 124, 124], [d * 128, 118, d * 124, 114, d * 114, 112]]); line([[d * 110, 126], [d * 100, 130], [d * 98, 120], [d * 106, 117]], 3.4, blue); line([[d * 102, 112], [d * 96, 98]], 5, blue) }      // a ram at each end
    for (const u of [-30, 30]) line([[u, 90], [u, 134]], 4, gold); fill(tint(o, e.veil), [[-28, 91], [-30, 112, -28, 126, -28, 134], [28, 134], [28, 120, 30, 108, 27, 91]]); fill(lifeMix(tint(o, e.veil), o.dark, 0.35), [[-28, 91], [-30, 112, -28, 126, -28, 134], [-12, 134], [-16, 118, -10, 104, -14, 91]]); fill(gold, [[-37, 133], [-35, 146, 35, 146, 37, 133]]); disc(ctx, P, 0, 151, 7 * k, lifeMix(SUN, o.dark, 0.25 * o.dim))
}
function paintCroc(ctx, x, o, walked, e, seed) {
    const k = o.k, y = o.ground(x), go = o.go === undefined ? 1 : o.go, a = 2 * Math.PI * walked / (60 * k), P = (u, v) => [x + o.dir * (u + 0) * k, y - (v + 0.8 * Math.sin(2 * a) * go) * k], C = tint(o, [92, 104, 66]), c2 = lifeMix(C, o.dark, 0.4), fill = (c, p) => { ctx.fillStyle = lifeRgb(c); lifePath(ctx, P, p) }, t = 5 * Math.sin(a) * go, yawn = Math.max(0, Math.sin(turn(o, 0.9) + 1)) ** 6 * 9
    const leg = (u, q, c) => { const s = Math.sin(a + q) * go; limb(ctx, P, [[u, 18], [u - 6 + 4 * s, 11], [u + 8 * s, 2 + 4 * Math.max(0, Math.cos(a + q)) * go]], 9, 5, k, c); stroke(ctx, P, [[u + 8 * s, 2], [u + 8 * s + 8, 1.6]], 3.6 * k, c) }; leg(-30, 3.1, c2); leg(34, 0, c2)
    fill(C, [[-136, 6 + t], [-100, 12, -70, 14, -48, 12], [-20, 6, 20, 6, 44, 12], [60, 14, 80, 13, 100, 12], [103, 16, 98, 18, 92, 18], [80, 20, 72, 24, 62, 28], [50, 32, 30, 32, 10, 33], [-30, 34, -60, 28, -136, 6 + t]]); fill(c2, [[52, 13 - yawn * 0.2], [70, 9 - yawn * 0.6, 90, 9 - yawn, 98, 10 - yawn], [98, 13 - yawn, 80, 14, 60, 15]])
    for (let i = 0; i < 10; i++) { const u = 38 - i * 15, v = i < 6 ? 31 - Math.max(0, i - 4) * 2 : 27 - (i - 6) * 5; fill(c2, [[u - 6, v], [u, v + 6], [u + 6, v]]) } disc(ctx, P, 60, 28, 4 * k, C); disc(ctx, P, 61, 28.6, 1.6 * k, o.dark); leg(-40, 0, C); leg(26, 3.1, C)
    stroke(ctx, P, [[45, 32], [47, 20], [44, 11]], 5.4 * k, tint(o, e.collar)); stroke(ctx, P, [[48, 30], [57, 27]], 2.4 * k, tint(o, RUST))
}
function paintTrooper(ctx, x, o, walked, e, seed) {
    const g = guest(ctx, x, o, walked, e, seed), { fill, line, dot, arm, sw, go } = g, C = tint(o, [104, 110, 74]), c2 = lifeMix(C, o.dark, 0.4), V = tint(o, [62, 64, 54]), skin = tint(o, e.who === "staff" ? [104, 66, 46] : [172, 122, 90])
    g.legs(C, o.dark, 8.5, 6.4); arm(-4 - 5 * sw * go, 42, 5.5, c2, -2)
    fill(V, [[-7, 48], [-17, 46, -19, 66, -14, 72], [-9, 74, -6, 70, -5, 66]]); fill(C, [[-7, 40], [-9, 52, -8, 62, -6, 67], [-2, 70, 4, 70, 7, 66], [9, 56, 8, 48, 7, 40]]); fill(V, [[-5, 46], [-7, 58, -4, 66, -2, 67], [5, 66], [8.5, 58, 8, 50, 7.5, 46]])
    line([[1, 67], [2, 73]], 5.4, skin); fill(skin, [[-3.5, 72], [-5, 80, -2, 84, 3, 84], [9, 84, 9, 74, 5, 71]])
    if (e.who === "cap") { fill(C, [[-5, 79], [-5, 88, 7, 88, 8, 80.5], [15, 79], [8, 78.5]]) } else if (e.who === "fair") fill(tint(o, [226, 188, 110]), [[8, 81], [5, 88, -6, 87, -6, 78], [-6, 74, -4, 72, -3, 73], [-2, 78, 2, 81, 8, 81]])
    else if (e.who === "scholar") { fill(C, [[-10, 79], [-4, 81, 8, 81, 13, 79], [7, 82], [6, 89, -4, 89, -5, 82]]); line([[4, 77], [9, 77]], 2.4, lifeMix([230, 236, 236], o.dark, 0.2)) } else { fill(lifeMix([40, 30, 30], o.dark, 0.3), [[-5, 80], [-4, 87, 6, 87, 7, 82], [2, 82, -2, 80, -5, 80]]); dot(7.4, 80.6, 1.9, lifeMix(SUN, o.dark, 0.2 * o.dim)) }
    if (e.patch) line([[-1, 62], [3, 61]], 5.4, tint(o, e.patch))
    if (e.who === "staff") { line([[20, 6], [12, 104]], 3, tint(o, [120, 100, 70])); fill(tint(o, [150, 124, 80]), [[9, 102], [5, 114, 12, 126, 14, 128], [18, 118, 17, 108, 15, 102]]); fill(tint(o, [150, 124, 80]), [[18, 8], [16, 2, 22, 0, 24, 3], [24, 7, 22, 10, 18, 8]]); arm(16, 56, 5.5, C) }
    else if (e.who === "scholar") { fill(tint(o, CREAM), [[13, 50], [15, 62], [25, 60], [23, 48]]); arm(16, 53, 5.5, C) } else { line([[2, 54], [22, 50]], 5, V); line([[8, 52], [9, 44]], 4, V); arm(12, 50, 5.5, C) }
}
function paintProbe(ctx, x, o, walked, e) {      // it goes first, on six wheels, and looks around
    const k = o.k, y = o.ground(x), a = walked / (13 * k), P = (u, v) => [x + o.dir * u * k, y - (v + 0.5 * Math.sin(a * 1.7)) * k], M = tint(o, [138, 142, 132]), m2 = lifeMix(M, o.dark, 0.45), fill = (c, p) => { ctx.fillStyle = lifeRgb(c); lifePath(ctx, P, p) }, line = (p, w, c) => stroke(ctx, P, p, w * k, c), look = 5 * Math.sin(turn(o, 0.7))
    fill(m2, [[-50, 16], [-50, 30], [48, 30], [56, 16]]); fill(M, [[-46, 28], [-42, 46], [30, 46], [50, 28]]); fill(m2, [[-30, 46], [-30, 56], [2, 56], [2, 46]]); line([[-16, 56], [-16, 82]], 4, M); fill(M, [[-25 + look, 80], [-25 + look, 92], [-3 + look, 92], [-3 + look, 80]]); disc(ctx, P, -1 + look, 86, 4 * k, lifeMix([150, 210, 230], o.dark, 0.2 * o.dim)); line([[30, 46], [44, 60], [60, 54]], 3.6, M); line([[60, 54], [66, 48]], 3, m2); line([[-42, 46], [-46, 78]], 2.2, m2)
    for (const u of [-38, 0, 38]) { disc(ctx, P, u, 13, 13 * k, lifeMix([40, 38, 38], o.dark, 0.4)); disc(ctx, P, u, 13, 5.5 * k, M); line([[u - 9 * Math.cos(a), 13 + 9 * Math.sin(a)], [u + 9 * Math.cos(a), 13 - 9 * Math.sin(a)]], 2.4, m2) }
}
function paintHunter(ctx, x, o, walked, e, seed) {
    const z = e.who === "mummy", g = guest(ctx, x, o, walked, z ? Object.assign({}, e, { run: 0 }) : e, seed), { P, fill, line, dot, arm, sw, blow } = g, skin = tint(o, [176, 124, 92]), W = tint(o, CREAM), w2 = lifeMix(W, o.dark, 0.35), hair = lifeMix([64, 44, 34], o.dark, 0.3)
    if (z) {      // arms in front, rags behind, and no hurry: it has waited three thousand years
        const B = tint(o, [208, 190, 150]), b2 = lifeMix(B, o.dark, 0.42), s = 4 * Math.sin(turn(o, 2) + seed * 9), Q = (u, v) => P(u + 0.12 * Math.max(0, v - 30) + s * v / 90, v), f = (c, p) => { ctx.fillStyle = lifeRgb(c); lifePath(ctx, Q, p) }, l = (p, w, c) => stroke(ctx, Q, p, w * g.k, c)
        g.legs(B, B, 8, 6.4); l([[2, 63], [16, 60], [30, 64 + s]], 5, b2); f(B, [[-7, 40], [-9, 54, -8, 64, -5, 68], [5, 68], [9, 58, 7, 48, 6, 40]]); f(B, [[-4, 68], [-7, 78, -4, 87, 2, 87], [9, 87, 10, 76, 6, 69]]); for (const v of [44, 51, 58, 64]) l([[-7.5, v], [7, v + 3]], 2.2, b2); l([[-5, 76], [8, 79]], 2.2, b2); dot(0, 0, 0, B); disc(ctx, Q, 5.5, 79.5, 2 * g.k, lifeMix([140, 230, 150], o.dark, 0.2)); l([[1, 63], [17, 54], [32, 57 - s]], 5.4, B)
        l([[-6, 58], [-18 + blow, 50], [-26 + 2 * blow, 54]], 3, B); l([[30, 57 - s], [31, 44], [27, 36]], 2.8, B); return
    }
    if (e.who === "librarian") { fill(lifeMix(tint(o, [62, 52, 70]), o.dark, 0.1), [[-6, 48], [-10, 32, -14 + blow, 18, -15 + 2 * sw, 7], [10 + 3 * sw, 7], [10, 24, 8, 38, 6, 48]]); fill(W, [[-6, 46], [-8, 58, -7, 64, -4, 68], [5, 67], [8, 58, 7, 52, 6, 46]]); line([[1, 66], [2, 73]], 4.6, skin); dot(2.5, 77, 6, skin); fill(hair, [[7, 81], [2, 86, -8, 82, -7, 74], [-8, 66, -10, 62, -8, 58], [-2, 62, -1, 74, 1, 80]]); fill(tint(o, [222, 198, 150]), [[-14, 80], [-4, 83, 8, 84, 17, 81], [8, 86], [6, 93, -4, 92, -5, 85]]); fill(tint(o, e.book), [[6, 44], [5, 62], [21, 64], [22, 46]]); line([[6, 46], [21, 48]], 2.6, lifeMix(SUN, o.dark, 0.3)); arm(16, 50, 5, W); return }
    const L = e.who === "brother", T = L ? tint(o, [226, 212, 182]) : tint(o, [120, 92, 62]), S = L ? T : W; g.legs(T, o.dark, 8.2, 6)
    if (L) arm(-14, 88 + 5 * Math.sin(turn(o, 9)), 5, w2, -4); else { line([[3, 63], [18, 62]], 5, w2); line([[18, 62], [31, 62.5]], 3.6, o.dark) }
    fill(S, [[-7, 40], [-9, 54, -8, 64, -5, 68], [5, 68], [9, 58, 8, 48, 7, 40]]); if (L) fill(w2, [[-7, 42], [-12 + blow, 34, -11 + blow, 30, -9, 30], [-4, 34], [-4, 42]]); else { line([[-5, 67], [-1, 54], [-6, 44]], 3, tint(o, [84, 54, 36])); line([[5, 67], [2, 54], [7, 44]], 3, tint(o, [84, 54, 36])); line([[-7, 43], [7, 43]], 3.6, o.dark) }
    line([[1, 66], [2, 73]], 5, skin); dot(2.6, 77.5, 6.3, skin); fill(hair, [[8.5, 81], [7, 88, -6, 87, -5, 77], [-3, 74], [-1, 80, 3, 82, 8.5, 81]])
    if (L) { fill(tint(o, [220, 168, 76]), [[10, 50], [10, 62], [24, 62], [24, 50]]); arm(16, 51, 5, S) } else { line([[2, 63], [18, 57]], 5.4, S); line([[18, 57], [32, 56]], 3.8, o.dark) }
}
function paintRagman(ctx, x, o, walked, e, seed) {
    const g = guest(ctx, x, o, walked, e, seed), { fill, line, dot, sw, blow } = g, C = tint(o, [116, 78, 50]), c2 = lifeMix(C, o.dark, 0.42)
    g.legs(o.dark, o.dark, 8, 7); if (e.pull) { line([[-22, 52], [16, 50], [28, 54]], 3.4, tint(o, [176, 140, 88])) }
    fill(c2, [[-6, 66], [-15, 46, -19 + blow, 26, -20 + 2 * sw, 9], [0, 9], [4, 60]]); fill(C, [[-4, 70], [-10, 46, -12, 24, -13 + 2 * sw, 8], [14 + 3 * sw, 8], [14, 30, 12, 52, 8, 68]]); fill(C, [[-12, 66], [-15, 88, -2, 101, 5, 99], [16, 96, 18, 78, 13, 66], [6, 60, -6, 60, -12, 66]]); fill([14, 10, 10], [[3, 68], [0, 82, 5, 92, 10, 91], [16, 88, 15, 72, 11, 67]]); line([[-9, 40], [12, 58]], 4, c2)
    for (const u of [6.5, 12]) dot(u, 80.5, 2.5, [255, 206, 110]); line([[4, 58], [14, 48], [22, e.pull ? 52 : 46 + 3 * sw]], 7, C)
}
function paintBarrel(ctx, x, o, walked, e) {      // sold as seen
    const k = o.k, y = o.ground(x), P = (u, v) => [x + o.dir * u * k, y - (v + 0.8 * Math.sin(walked / (8 * k))) * k], W = lifeMix([216, 218, 214], o.dark, 0.14 + 0.5 * o.dim), w2 = lifeMix(W, o.dark, 0.4), fill = (c, p) => { ctx.fillStyle = lifeRgb(c); lifePath(ctx, P, p) }, line = (p, w, c) => stroke(ctx, P, p, w * k, c), wood = tint(o, [112, 72, 46]), look = 3 * Math.sin(turn(o, 1.1))
    line([[-50, 4], [44, 4], [56, 12]], 5.5, wood); line([[54, 11], [80, 34]], 2.8, tint(o, [176, 140, 88])); for (const d of [-20, 18]) { line([[d, 9], [d * 0.96, 44]], 7, w2); line([[d - 7, 9], [d + 8, 9]], 6, w2) }
    fill(W, [[-17, 14], [-19, 30, -19, 44, -18, 52], [18, 52], [19, 40, 18, 24, 15, 14]]); fill(w2, [[-17, 14], [-19, 30, -19, 44, -18, 52], [-9, 52], [-11, 14]]); fill(W, [[-17, 54], [-15, 74, 15, 74, 17, 54]]); fill(tint(o, e.panel), [[-3, 28], [-3, 46], [12, 46], [12, 28]]); fill(tint(o, e.panel), [[-14, 54], [-14, 58], [15, 58], [15, 54]]); disc(ctx, P, 7 + look, 64, 3.6 * k, o.dark); line([[-19, 34], [-3, 24], [18, 36]], 2.6, tint(o, [176, 140, 88]))
}
function paintWoolly(ctx, x, o, walked, e, seed) {      // one great beast, all hair and horns, with a rider who does not like strangers
    const k = o.k, dir = o.dir, go = o.go === undefined ? 1 : o.go, ph = walked / (STRIDE * k) + seed, y = o.ground(x), b = 1.4 * Math.sin(4 * Math.PI * ph) * go, P = (u, v) => [x + dir * u * k, y - (v + b) * k], C = tint(o, [128, 88, 58]), c2 = lifeMix(C, o.dark, 0.38), H = tint(o, [206, 184, 146]), fill = (c, p) => { ctx.fillStyle = lifeRgb(c); lifePath(ctx, P, p) }
    for (const [u, q, c] of [[-40, 0.5, c2], [34, 0.25, c2], [-52, 0, C], [44, 0.75, C]]) { const a = 2 * Math.PI * (ph + q); limb(ctx, P, [[u, 50], [u + 5 * Math.sin(a) * go, 26], [u + 12 * Math.sin(a) * go, 6 + 5 * Math.max(0, Math.cos(a)) * go]], 22, 17, k, lifeMix(c, o.dark, 0.25)) }
    fill(c2, [[-72, 60], [-98, 40, -100 + 4 * Math.sin(2 * Math.PI * ph), 16, -92, 10], [-80, 22, -70, 40, -62, 52]])
    fill(C, [[-76, 40], [-88, 74, -70, 112, -28, 116], [20, 120, 48, 112, 62, 100], [72, 84, 68, 50, 60, 30], [54, 38], [46, 24], [36, 36], [24, 22], [12, 35], [-2, 22], [-14, 36], [-28, 22], [-40, 36], [-54, 24], [-62, 38]])
    fill(c2, [[52, 104], [70, 112, 92, 104, 98, 88], [104, 72, 98, 60, 90, 58], [92, 48, 86, 38, 82, 32], [80, 44], [72, 36], [70, 50, 56, 60, 52, 104]]); disc(ctx, P, 88, 86, 2.6 * k, o.dark)
    const h = P(74, 88); ctx.strokeStyle = lifeRgb(H); ctx.lineCap = "round"; for (const [r, w] of [[25, 9], [14, 7]]) { ctx.lineWidth = w * k; ctx.beginPath(); ctx.arc(h[0], h[1], r * k, dir > 0 ? Math.PI * 0.9 : Math.PI * 0.1, dir > 0 ? Math.PI * 2.35 : -Math.PI * 1.35, dir < 0); ctx.stroke() }      // horns like shells
    fill(tint(o, RUST), [[-34, 114], [-30, 90, 6, 90, 12, 115], [0, 121, -24, 121, -34, 114]]); const S = (u, v) => P(u - 10, v + 118); ctx.fillStyle = lifeRgb(tint(o, [186, 158, 118])); lifePath(ctx, S, [[-11, -8], [-13, 14, -8, 32, -1, 36], [8, 32, 12, 16, 13, 2], [20, -8, 18, -22, 12, -24], [8, -14, -2, -12, -11, -8]]); disc(ctx, S, 2, 43, 7 * k, tint(o, [198, 172, 130])); stroke(ctx, S, [[-4, 47], [-7, 53]], 2.8 * k, o.dark); stroke(ctx, S, [[5, 49], [5, 55]], 2.8 * k, o.dark); disc(ctx, S, 7, 44, 2 * k, o.dark); stroke(ctx, S, [[4, 28], [16, 26], [20, 38]], 5 * k, tint(o, [166, 138, 100])); stroke(ctx, S, [[14, 18], [27, 64]], 3 * k, o.dark)
}
function paintPirate(ctx, x, o, walked, e, seed) {
    const cap = e.who === "captain", g = guest(ctx, x, o, walked, e, seed), { sw, go, k } = g, s = cap ? 3.5 * Math.sin(turn(o, 1.9)) : 0, tilt = e.pull ? 0.26 : 0, P = (u, v) => g.P(u + (s * v / 90) + tilt * Math.max(0, v - 14) - (cap ? 0.07 * Math.max(0, v - 30) : 0), v), fill = (c, p) => { ctx.fillStyle = lifeRgb(c); lifePath(ctx, P, p) }, line = (p, w, c) => stroke(ctx, P, p, w * k, c), arm = (u, v, c, b) => limb(ctx, P, [[1, 63], [(u + 1) / 2 + (b || 0), (v + 63) / 2 - 5], [u, v]], 5.4, 4, k, c)
    const skin = tint(o, [160, 106, 76]), C = tint(o, cap ? [92, 70, 60] : e.shirt), c2 = lifeMix(C, o.dark, 0.4), hair = lifeMix([52, 36, 32], o.dark, 0.3)
    g.legs(cap ? o.dark : tint(o, [120, 96, 74]), o.dark, 8, cap ? 7.5 : 6)
    if (cap) { arm(-17, 74 + 4 * Math.sin(turn(o, 5)), c2, -3); line([[-17, 74], [-20, 80]], 3.4, skin); fill(c2, [[-5, 66], [-13, 46, -18 + g.blow, 30, -20 + 2 * g.blow, 16], [-4, 14], [2, 50]]); fill(C, [[-6, 68], [-9, 48, -11, 30, -13 + g.blow, 15], [0, 16], [2, 38, 4, 50, 7, 66]]); fill(tint(o, CREAM), [[1, 66], [2, 52], [2, 44], [7, 44], [8, 54, 8, 62, 6, 67]]); line([[-7, 46], [8, 44]], 4.8, tint(o, e.sash)); line([[-6, 45], [-10, 32]], 3.6, tint(o, e.sash)) }
    else { arm(e.pull ? 16 : -6 - 6 * sw * go, e.pull ? 55 : 42, c2); fill(C, [[-7, 40], [-9, 54, -8, 64, -5, 68], [5, 68], [9, 58, 8, 48, 7, 40]]); line([[-8, 42], [7, 42]], 4, o.dark) }
    line([[1, 66], [2, 73]], 5.2, skin); disc(ctx, P, 2.6, 77.5, 6.3 * k, skin)
    if (cap) { fill(hair, [[-3, 82], [-9, 76, -9, 64, -7, 58], [-3, 60, -1, 70, 0, 80]]); line([[6, 72], [6, 66]], 3, hair); line([[-5, 83], [9, 83]], 3, tint(o, e.sash)); fill(lifeMix([70, 50, 40], o.dark, 0.3), [[-15, 87], [-8, 82, 8, 81, 17, 87], [10, 88], [6, 97, -4, 97, -7, 89]]); arm(20, 58, C); fill(tint(o, SUN), [[18, 56], [18, 63], [26, 63], [26, 56]]) }      // the compass does not point north
    else { fill(tint(o, RUST), [[9, 80], [6, 87, -6, 86, -5, 77], [-11, 72], [-4, 74], [0, 79]]); if (e.pull) { arm(20, 56, C); stroke(ctx, g.P, [[-24, 54], [0, 55], [24, 54]], 2.8 * k, tint(o, [176, 140, 88])) } else if (e.bottle) { line([[1, 63], [13, 66], [12, 78]], 5, C); line([[12, 78], [8, 84]], 4, tint(o, [70, 110, 84])) } }
}
function paintJolly(ctx, x, o, walked, e) {      // their boat, on wheels
    const k = o.k, y = o.ground(x), a = walked / (17 * k), r = 0.02 * Math.sin(walked / (30 * k)), P = (u, v) => [x + o.dir * (u - v * r) * k, y - (v + u * r) * k], W = tint(o, [124, 80, 50]), w2 = lifeMix(W, o.dark, 0.38), fill = (c, p) => { ctx.fillStyle = lifeRgb(c); lifePath(ctx, P, p) }, line = (p, w, c) => stroke(ctx, P, p, w * k, c)
    line([[84, 44], [112, 54]], 2.8, tint(o, [176, 140, 88])); line([[-8, 40], [-12, 158]], 4, w2); flag(ctx, P, o, -12, 156, 46, 32, lifeMix([34, 28, 32], o.dark, 0.3), false); disc(ctx, P, -34, 141 - 5, 5.4 * k, lifeMix([228, 218, 196], o.dark, 0.3 * o.dim)); line([[-41, 130], [-27, 126]], 2.4, lifeMix([228, 218, 196], o.dark, 0.3 * o.dim)); line([[-41, 126], [-27, 130]], 2.4, lifeMix([228, 218, 196], o.dark, 0.3 * o.dim))
    fill(tint(o, [96, 62, 42]), [[16, 48], [16, 72], [54, 72], [54, 48]]); fill(tint(o, SUN), [[14, 70], [18, 82, 50, 82, 56, 70]]); line([[34, 58], [34, 66]], 5, tint(o, SUN))
    fill(W, [[-84, 58], [-72, 30, -44, 22, 0, 22], [44, 22, 72, 32, 92, 62], [50, 50, -40, 48, -84, 58]]); fill(w2, [[-76, 44], [-40, 24, 40, 24, 78, 44], [40, 34, -36, 34, -76, 44]]); line([[-84, 58], [-40, 50], [50, 52], [92, 62]], 3.6, tint(o, CREAM))
    for (const u of [-42, 44]) { disc(ctx, P, u, 17, 17 * k, w2); disc(ctx, P, u, 17, 12.5 * k, lifeMix(W, tint(o, CREAM), 0.3)); for (let i = 0; i < 3; i++) { const b = a + i * Math.PI / 3; line([[u - 15 * Math.cos(b), 17 + 15 * Math.sin(b)], [u + 15 * Math.cos(b), 17 - 15 * Math.sin(b)]], 2.8, w2) } }
    stroke(ctx, P, [[-70, 58], [-62, 70], [-58, 78]], 7 * k, tint(o, [70, 128, 74])); disc(ctx, P, -56, 81, 4.6 * k, tint(o, [70, 128, 74])); line([[-52, 81], [-49, 77]], 2.8, tint(o, SUN))      // the parrot
}
// ---- they ride, as far as they are concerned ----
function paintBriton(ctx, x, o, walked, e, seed) {
    const g = guest(ctx, x, o, walked, e, seed), { fill, line, dot, arm, sw, go, blow } = g, M = tint(o, [150, 152, 156]), W = tint(o, [232, 222, 200]), w2 = lifeMix(W, o.dark, 0.35), skin = tint(o, [196, 146, 114])
    if (e.page) {      // the hooves, and all the luggage
        const c = 5 * Math.abs(Math.sin(2 * Math.PI * g.phase)) * go, C = tint(o, [112, 88, 58]), n = tint(o, [96, 60, 40]); fill(tint(o, [128, 92, 58]), [[-8, 44], [-26, 44, -30, 60, -27, 84], [-22, 96, -10, 94, -6, 84]]); line([[-28, 66], [-8, 66]], 2.4, o.dark); line([[-24, 90], [-30, 104]], 3, n); g.legs(tint(o, [104, 82, 64]), o.dark, 7.6, 5.6)
        fill(C, [[-7, 30], [-9, 54, -8, 64, -5, 68], [5, 68], [9, 58, 9, 44, 9 + sw, 30]]); arm(17, 60 + c, 5, C); dot(20, 62 + c, 4.6, n); arm(18, 54 - c, 5, C); dot(21, 52 - c, 4.6, n); dot(22, 53.5 - c, 2.6, W); line([[1, 66], [2, 73]], 5, skin); dot(2.6, 77, 6.2, skin); fill(tint(o, [120, 74, 46]), [[8, 81], [6, 88, -7, 87, -6, 74], [-2, 72], [0, 80]]); return
    }
    g.legs(M, M, 8, 6.4); line([[-9, 48], [-26 + blow, 18]], 3, M); fill(w2, [[-6, 66], [-14, 46, -17 + blow, 28, -18 + 2 * blow, 16], [-6, 18], [0, 56]]); fill(W, [[-6, 68], [-8, 50, -9, 34, -10 + sw, 22], [11 + 2 * sw, 22], [10, 40, 9, 56, 6, 68]]); line([[-8, 45], [9, 45]], 3, o.dark); dot(1, 56, 5.4, tint(o, e.badge)); arm(21, 52 + 3 * sw * go, 5.6, M); arm(22, 50 + 3 * sw * go, 4.4, M)      // hands on reins that are not there
    fill(M, [[-7, 66], [-9, 80, -5, 87, 1, 87], [8, 87, 9, 80, 8, 74], [6, 66]]); fill(skin, [[4, 72], [3, 81], [8, 81], [8, 72]]); if (e.king) { fill(tint(o, [226, 176, 80]), [[-7, 84], [-8, 95], [-3.5, 90], [1, 97], [5.5, 90], [10, 95], [8.5, 84]]); fill(tint(o, [136, 104, 72]), [[3, 73], [4, 64], [9, 66], [9, 74]]) } else line([[-5, 84], [-14, 92 + blow]], 3.4, tint(o, e.badge))
}
function paintRabbit(ctx, x, o, walked, e) {      // that is no ordinary rabbit
    const k = o.k, a = 2 * Math.PI * walked / (62 * k), h = 9 * Math.max(0, Math.sin(a)), q = 0.2 * Math.cos(a), P = (u, v) => [x + o.dir * (u - v * q * 0.3) * k, o.ground(x) - (v + h + u * q) * k], W = lifeMix([244, 238, 228], o.dark, 0.1 + 0.4 * o.dim), w2 = lifeMix(W, o.dark, 0.3), fill = (c, p) => { ctx.fillStyle = lifeRgb(c); lifePath(ctx, P, p) }, s = 6 * Math.cos(a)
    stroke(ctx, P, [[-10, 8], [-16 - s, 1]], 5 * k, w2); stroke(ctx, P, [[10, 9], [14 + s, 1]], 4 * k, w2); disc(ctx, P, -21, 13, 4.6 * k, W); fill(W, [[-20, 6], [-22, 22, -8, 28, 4, 22], [14, 20, 18, 10, 14, 4], [4, 2, -12, 1, -20, 6]]); fill(W, [[8, 16], [8, 30, 16, 33, 24, 26], [28, 21, 24, 15, 16, 14]]); for (const u of [10, 14]) limb(ctx, P, [[u, 27], [u - 3, 38], [u - 8 - s * 0.4, 46]], 4.6, 3, k, u === 10 ? w2 : W); disc(ctx, P, 19, 24, 1.7 * k, [150, 34, 30])
}
// ---- rust, spikes and a tank of something ----
function wheelAt(ctx, P, u, r, k, a, o, M) { disc(ctx, P, u, r, r * k, lifeMix([38, 34, 36], o.dark, 0.4)); disc(ctx, P, u, r, r * 0.5 * k, M); for (let i = 0; i < 3; i++) { const b = a + i * Math.PI / 3; stroke(ctx, P, [[u - r * 0.8 * Math.cos(b), r + r * 0.8 * Math.sin(b)], [u + r * 0.8 * Math.cos(b), r - r * 0.8 * Math.sin(b)]], 2.4 * k, lifeMix(M, o.dark, 0.5)) } }
function wake(ctx, P, o, u, k, walked, n) { for (let i = 0; i < n; i++) { const q = (walked / (110 * o.k) + i / n) % 1; disc(ctx, P, u - 34 * q, 6 + 16 * q * (0.5 + 0.5 * Math.sin(i * 2.7)), (3 + 8 * Math.sin(Math.PI * q)) * k, lifeMix(tint(o, CREAM), o.haze, 0.5)) } }
function paintBuggy(ctx, x, o, walked, e) {
    const k = o.k, r = 14, a = walked / (r * k), P = (u, v) => [x + o.dir * u * k, o.ground(x) - (v + 1.2 * Math.sin(2 * Math.PI * walked / (88 * k)) * (v > 20 ? 1 : 0)) * k], M = tint(o, [142, 96, 66]), m2 = lifeMix(M, o.dark, 0.45), fill = (c, p) => { ctx.fillStyle = lifeRgb(c); lifePath(ctx, P, p) }, line = (p, w, c) => stroke(ctx, P, p, w * k, c), skin = tint(o, [206, 190, 170])
    wake(ctx, P, o, -46, k, walked, 5); if (e.pole) { const s = 14 * Math.sin(2 * Math.PI * walked / (88 * k)); line([[-26, 34], [-18 + s * 0.4, 90], [-6 + s, 138]], 3.4, m2); line([[-6 + s, 138], [-1 + s, 122]], 6, skin); line([[-1 + s, 122], [-10 + s, 108]], 5, o.dark); line([[-6 + s, 137], [8 + s, 134]], 4, skin); disc(ctx, P, 3 + s, 145 - 3, 5.4 * k, skin) }
    fill(m2, [[-54, 20], [-50, 36], [46, 32], [58, 18]]); fill(M, [[-56, 28], [-50, 44], [-14, 42], [6, 40], [44, 34], [62, 22]]); for (const p of [[[-34, 42], [-24, 68], [4, 68], [18, 38]], [[-24, 68], [-10, 42]], [[4, 68], [-10, 42]]]) line(p, 3.4, m2); for (const u of [-54, -46]) line([[u + 6, 38], [u - 6, 56]], 4, m2)      // pipes
    line([[-6, 42], [-4, 54]], 9, o.dark); disc(ctx, P, -2, 60, 5.4 * k, skin); for (const [u, v] of [[60, 22], [52, 28]]) line([[u, v], [u + 13, v + 5]], 2.8, m2); wheelAt(ctx, P, -38, 17, k, a * 14 / 17, o, M); wheelAt(ctx, P, 38, r, k, a, o, M)
}
function paintRig(ctx, x, o, walked, e) {
    const k = o.k, a = walked / (17.5 * k), j = Math.sin(4 * Math.PI * walked / (110 * k)), P = (u, v) => [x + o.dir * u * k, o.ground(x) - (v + (v > 30 ? 0.9 * j : 0)) * k], M = tint(o, [124, 82, 60]), m2 = lifeMix(M, o.dark, 0.45), T = tint(o, [150, 136, 118]), t2 = lifeMix(T, o.dark, 0.4), fill = (c, p) => { ctx.fillStyle = lifeRgb(c); lifePath(ctx, P, p) }, line = (p, w, c) => stroke(ctx, P, p, w * k, c), skin = tint(o, [206, 190, 170]), bone = tint(o, [232, 220, 196])
    wake(ctx, P, o, -104, k, walked, 6); line([[-122, 28], [104, 28]], 8, m2); fill(T, [[-126, 38], [-134, 52, -134, 74, -126, 88], [4, 88], [12, 74, 12, 52, 4, 38]]); fill(t2, [[-126, 38], [-131, 46, -132, 52, -132, 58], [10, 58], [10, 52, 8, 44, 4, 38]]); for (const u of [-92, -56, -20]) line([[u, 40], [u, 88]], 3, t2); for (let u = -118; u < 4; u += 15) fill(m2, [[u - 3, 88], [u, 99], [u + 3, 88]])
    // the band: drums would have been too much
    line([[-70, 92], [-67, 108], [-70, 122]], 8, tint(o, [146, 52, 40])); disc(ctx, P, -69, 131, 6 * k, skin); line([[-76, 115], [-44, 124]], 4.6, m2); fill(m2, [[-66, 112], [-72, 124], [-88, 126], [-82, 114], [-90, 104], [-74, 107]]); line([[-69, 120], [-60, 116 + 2 * j]], 4, skin); const f = 1 + 0.25 * Math.sin(turn(o, 13)), F = lifeMix(e.flame, [255, 190, 90], 0.25); fill(F, [[-45, 121], [-38, 122, -30, 128, -28 + 3 * f, 134], [-24, 138, -26, 144 + 5 * f, -30, 151 + 7 * f], [-32, 143, -40, 143, -41, 135], [-42, 130, -46, 128, -45, 121]])
    fill(M, [[18, 30], [18, 104], [50, 104], [60, 72], [104, 66], [112, 30]]); fill(m2, [[18, 30], [18, 48], [110, 44], [112, 30]]); fill(o.dark, [[32, 78], [32, 97], [47, 97], [53, 78]]); for (const u of [16, 24]) line([[u, 60], [u, 124]], 4.6, t2); fill(bone, [[104, 42], [99, 54, 105, 63, 112, 62], [120, 61, 123, 52, 118, 46], [117, 39, 108, 38, 104, 42]]); disc(ctx, P, 109, 53, 2.6 * k, o.dark); disc(ctx, P, 116, 53, 2.4 * k, o.dark); for (const v of [26, 34]) line([[106, v], [126, v - 3]], 3.2, t2)
    for (const u of [-106, -70, 26, 84]) wheelAt(ctx, P, u, 17.5, k, a, o, T)
}
// ---- everybody here? ----
function paintTourist(ctx, x, o, walked, e, seed) {
    const g = guest(ctx, x, o, walked, e, seed), { P, fill, line, dot, arm, sw, go } = g, skin = tint(o, [214, 156, 124]), T = tint(o, e.top), t2 = lifeMix(T, o.dark, 0.35), S = tint(o, [176, 150, 112]), hair = lifeMix([92, 62, 44], o.dark, 0.2)
    if (!e.umbrella) fill(tint(o, [84, 92, 84]), [[-5, 44], [-19, 44, -20, 60, -14, 68], [-6, 68]]); g.legs(skin, tint(o, CREAM), 7, 5.4); if (e.phone) arm(12, 64, 4.6, t2); else arm(-6 - 7 * sw * go, 42, 4.6, t2)
    fill(S, [[-7, 46], [-8, 36, -8 + sw, 30, -8 + 2 * sw, 26], [10 + 2 * sw, 26], [9, 36, 8, 40, 7, 46]]); fill(T, [[-7, 42], [-9, 54, -8, 64, -5, 68], [5, 68], [9, 58, 8, 48, 7, 42]]); line([[1, 66], [2, 73]], 4.8, skin); dot(2.6, 77.5, 6.2, skin); fill(hair, [[8.5, 81], [7, 88, -6, 87, -5, 76], [-3, 74], [-1, 80, 3, 82, 8.5, 81]])
    if (e.hat) { fill(tint(o, [232, 212, 166]), [[-10, 82], [-4, 84, 8, 84, 15, 81], [9, 85], [7, 93, -4, 93, -6, 86]]); arm(10 + 6 * sw * go, 42, 4.8, T) }
    else if (e.umbrella) { const U = tint(o, e.umbrella), w = 2 * Math.sin(turn(o, 2)); line([[14, 58], [15 + w, 124]], 2.6, o.dark); fill(U, [[-9 + w, 112], [-4 + w, 126, 8 + w, 132, 15 + w, 132], [23 + w, 132, 35 + w, 126, 40 + w, 112], [30 + w, 116, 22 + w, 112, 15 + w, 115], [8 + w, 112, 0 + w, 116, -9 + w, 112]]); arm(14, 64, 4.8, T) }
    else if (e.camera) { fill(lifeMix([40, 38, 42], o.dark, 0.3), [[9, 72], [9, 81], [18, 81], [18, 72]]); dot(20, 76.5, 3.2, lifeMix([70, 70, 80], o.dark, 0.3)); arm(13, 72, 4.8, T) }
    else { line([[12, 65], [19, 88]], 2.4, o.dark); fill(lifeMix([44, 46, 58], o.dark, 0.2), [[14, 87], [14, 97], [24, 97], [24, 87]]); arm(12, 64, 4.8, T) }      // themselves, with desert
    const snap = Math.sin((o.t || 0) * 6 + seed * 20); if (o.look > 0.25 && snap > 0.9) glowAt(ctx, ...P(e.camera ? 20 : 19, e.camera ? 76 : 92), 26 * o.k, "255,255,255", 0.9)      // and with whatever that was
}
function paintTortoise(ctx, x, o, walked, e) {
    const k = o.k * (e.size || 1), a = 2 * Math.PI * walked / (40 * o.k), s = Math.sin(a), P = (u, v) => [x + o.dir * u * k, o.ground(x) - (v + 0.7 * Math.cos(2 * a)) * k], S = tint(o, [142, 104, 58]), s2 = lifeMix(S, o.dark, 0.42), B = tint(o, [148, 132, 84]), b2 = lifeMix(B, o.dark, 0.4), fill = (c, p) => { ctx.fillStyle = lifeRgb(c); lifePath(ctx, P, p) }, n = 1.5 * Math.sin(a + 1), h = o.hide || 0      // in it goes
    for (const [u, d, c] of [[-20, s, b2], [22, -s, b2], [-26, -s, B], [28, s, B]]) limb(ctx, P, [[u, 16], [u + 2 + 3 * d, 8], [u + 6 * d, 2 + 9 * h]], 11, 9, k, c); fill(B, [[-36, 14], [-46, 10], [-34, 9]]); { const J = P, P2 = (u, v) => J(u - 26 * h, v - 6 * h); limb(ctx, P2, [[32, 17], [42, 21 + n], [50, 27 + n]], 9, 8, k, B); ctx.fillStyle = lifeRgb(B); lifePath(ctx, P2, [[45, 24 + n], [45, 34 + n, 54, 35 + n, 60, 30 + n], [63, 26 + n, 58, 22 + n, 50, 22 + n]]); disc(ctx, P2, 55, 29.5 + n, 1.6 * k, o.dark) }
    fill(S, [[-38, 12], [-38, 34, -20, 46, 0, 46], [20, 46, 36, 34, 38, 12]]); fill(s2, [[-40, 10], [-40, 17], [40, 17], [40, 10]]); for (const p of [[[-24, 17], [-15, 30], [-20, 39]], [[-15, 30], [0, 33], [15, 30], [24, 17]], [[0, 33], [0, 45]], [[15, 30], [21, 38]], [[0, 33], [0, 18]]]) stroke(ctx, P, p, 2.6 * k, s2)
    if (e.flower) { stroke(ctx, P, [[-6, 45], [-9, 58]], 3 * k, tint(o, OLIVE)); disc(ctx, P, -9, 62, 7 * k, tint(o, e.flower)) }
}
function merchants(n) { const m = CARAVANS[0].units; return Object.assign({}, CARAVANS[0], { units: m.slice(0, 5).concat(n > 3 ? m[5] : [], Array.from({ length: Math.max(0, n - 4) }, (_, i) => camel(i % 2 ? 164 : 140, i % 2 ? LOADS.bales : LOADS.jars, true, i % 2 ? 1 : 0.96)), m[6]) }) }
// ---- how many travel together: q = 1 as written above, less or more by the settings, the battery and chance ----
const same = (a, b) => Array.isArray(a) && a.join() === b.join(), hot = e => !!e && Object.keys(e).some(n => same(e[n], HOT))
function accents(u) { return [u.e, u.load && u.load.who, u.top && u.top.who].filter(hot).length + [u.load, u.top, u.e && u.e.top].filter(l => l && (l.hot || l === LOADS.litter || l === LOADS.rugs)).length }
// how close u may follow p
function room(p, u) {
    const z = u => u.t === "beast" ? BEASTS[u.kind].s : (u.t === "camel" ? u.size : u.e.size) || 1, L = { person: [13, 13], camel: [42, 62], beast: [44, 52], elephant: [62, 72], ostrich: [34, 34], cart: [40, 40] }
    return Math.round(L[p.t][0] * z(p) + L[u.t][1] * z(u))
}
// The leader, the accent and whoever is the only one of a kind always come; the others are left at home, or bring a twin (it shares their sheet)
function sized(c, q) {
    if (c.whole) return c
    const A = []      // a chariot and its horse, or a rank of soldiers, count as one
    c.units.forEach((u, i) => { const p = c.units[i - 1]; if (i && (u.t === "cart" || u.t === "person" && u.e.spear && p.t === "person" && p.e.spear && u.gap <= 32)) A[A.length - 1].push(u); else A.push([u]) })
    const loads = Object.keys(LOADS).map(n => LOADS[n]), kind = a => a.map(u => [u.t, u.kind, u.load && u.load.who ? "rider" : loads.indexOf(u.load), !!u.top, !!(u.e && u.e.size < 0.8), !!(u.e && u.e.banner)]).join("|")
    const want = Math.max(2, Math.round(A.length * q)), spare = () => A.map((a, i) => i).filter(i => i && !A[i].some(accents) && A.filter(a => kind(a) === kind(A[i])).length > 1)
    for (let s; A.length > want && (s = spare()).length;) A.splice(s[Math.floor(s.length * 0.6)], 1)
    for (let s, n = 0; A.length < want && n < 12 && A.reduce((n, a) => n + a.length, 0) < 26 && (s = spare()).length; n++) { const i = s[(n * 5 + 2) % s.length], twin = A[i].map(u => Object.assign({}, u)); twin[0].gap = -20 - (n * 17) % 30; A.splice(i + 1, 0, twin) }
    let was = null; const units = []
    for (const u of [].concat.apply([], A)) { const i = c.units.indexOf(u), near = was ? room(was, u) : 0; units.push(!was || i > 0 && c.units[i - 1] === was ? u : Object.assign({}, u, { gap: u.gap < 0 ? near - u.gap : Math.max(u.gap, near + 6) })); was = u }
    return Object.assign({}, c, { units: units })
}
// o = {x (leader), dir, k, walked, ground, dark, dim, haze, rim, rimK, lightX, wind, t, glow}
function paintTroop(ctx, o, c, hide) {
    let at = o.x; const pos = c.units.map(u => (at -= o.dir * u.gap * o.k)), ties = []
    for (let i = c.units.length - 1; i >= 0; i--) {
        const u = c.units[i], q = o.pose ? Object.assign({}, o, o.pose(i, u)) : o
        if (hide && hide(i, pos[i])) continue
        ties[i] = paintUnit(ctx, pos[i], q.wave && i && !o.pose ? Object.assign({}, q, { wave: false }) : q, u, unitSeed(u, i))
    }
    ctx.strokeStyle = lifeRgb(o.dark, 0.85); ctx.lineWidth = Math.max(0.6, 1.1 * o.k)
    c.units.forEach((u, i) => {
        if (u.t !== "camel" || !u.rope || !i || !ties[i] || !ties[i - 1]) return
        const a = ties[i].head, b = ties[i - 1].back
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo((a[0] + b[0]) / 2, Math.max(a[1], b[1]) + 9 * o.k, b[0], b[1]); ctx.stroke()
    })
}

// ======== encounters: two groups that notice each other ========
// Each scene is a little script over time: it moves actors {c, x, dir, walked, go, run, wave, lift, hide} (x in units, W = strip width in units)
const group = (id, units) => ({ id: id, units: units, speed: 1 }), byId = id => id === "merchants" ? TRADERS : CARAVANS.find(c => c.id === id)
// the merchants of the scenes: a plain line, the guide and four camels, because the scenes count on it
const TRADERS = group("merchants", [person(0, man([70, 44, 34], CREAM, { staff: true })), camel(100, LOADS.bales), camel(158, mounted({ robe: INDIGO, scarf: SUN }, true), true, 1.04), camel(158, LOADS.rugs, true, 0.96), camel(158, LOADS.bales)])
const PACE = STRIDE / 1.9                                         // units per second at speed 1
const gaitStep = (d, run) => d * (STANCE - 0.27 * run) / (STANCE * (1 + 0.55 * run))      // a gallop covers more ground per stride
// moves an actor towards the speed v (units/s), with the weight of a body: legs settle when it stops
function actor(a, v, dt) { a.v += (v - a.v) * Math.min(1, dt * (a.quick || 1.8)); a.x += a.dir * a.v * dt; a.walked += a.v * dt; a.r = a.r === undefined ? a.run || 0 : a.r + ((a.run || 0) - a.r) * Math.min(1, dt * 5); a.gait = (a.gait === undefined ? a.walked : a.gait) + gaitStep(a.v * dt, a.r); a.go = Math.min(1, a.v / (PACE * 0.6)); return a }
const newActor = (c, x, dir, more) => Object.assign({ c: c, x: x, dir: dir, walked: 900, v: 0, go: 1 }, more)
// ---- the visitors: they lift the goat that lags behind; the shepherd runs back, shouts, and gets it again. Or something like it (fake) ----
// spot: where the goat will stop. Known from the start, so that the ship has one course from the edge of the screen to there and back
function abduct(W, fake) {
    const v = PACE * 0.8, spot = W * 0.5 - 90, x = spot - v * (7 + 1 / 1.8), act = (id, u, x, more) => newActor(group(id, [u]), x, 1, Object.assign({ v: v }, more))
    const A = [act("shepherd", person(0, man([104, 70, 48], CREAM, { staff: true, paint: paintHerder })), x + 330, { quick: 3 }), act("mate", beast(0, "goat2"), x + 278, { quick: 3 }), act("borrowed", beast(0, "goat"), x), { prop: "saucer", x: W * 3, y: 465, beam: 0, tilt: 0, cover: 0, over: spot, hide: true }]
    if (fake) A.push(act("impostor", { t: "other", gap: 0, e: { paint: paintImpostor, box: { w: 120, h: 112, fx: 60, fy: 96, len: 30 } } }, spot, { hide: true, v: 0 })); A.spot = spot; return A
}
function visit(A, s, t, dt) {      // the course of the ship: every stretch starts and ends at rest
    const far = A.right + 260 - A.spot, come = 1 - lifeStep(t, 2, 11.5), away = lifeStep(t, 34.5, 43.5), was = s.x
    s.x = A.spot + far * come - (A.spot + 260 - A.left) * away; s.y = 255 + 170 * come + 210 * away + 3 * Math.sin(t * 1.3)
    const v = s.hide ? 0 : (s.x - was) / dt; s.hide = t < 2 || away >= 1; s.tilt += (Math.max(-5, Math.min(5, v * 0.02)) - s.tilt) * Math.min(1, dt * 1.6)      // it leans a little into its course, round its own middle
    s.beam = lifeStep(t, 12, 13) * (1 - lifeStep(t, 32.5, 33.5)); return s.cover = lifeStep(t, 14, 20) * (1 - lifeStep(t, 25.5, 31.5))
}
function abducted(A, t, dt) {
    const [m, b, g, s, f] = A, X = A.spot, up = visit(A, s, t, dt), W = (a, z) => lifeStep(t, a, a + z), win = (a, z, q) => W(a, q || 0.8) * (1 - W(z, q || 0.8)), off = t > 46, back = t > 53 && t < 55.5, last = f || g
    // the goat, then what comes down
    const still = t > 7 && !(off && m.x > g.x + 55), leave = PACE * 0.95
    if (!f || !A.kept) { actor(g, still ? 0 : t > 7 ? leave * (m.x - g.x > 80 ? 1.15 : 1) : PACE * 0.8, dt); if (t > 11 && t < 33) { g.x += (X - g.x) * Math.min(1, dt * 1.5); if (up > 0.02) { g.go = Math.min(1, up * 8) * 0.8; g.gait += 26 * dt } }
        g.lift = 236 * up; g.hide = up > 0.985; g.all = { neck: Math.min(1, up * 6) * (0.35 + 0.3 * Math.sin(t * 3)) + 0.3 * win(34.5, 38) } }
    if (f && up > 0.985) A.kept = true
    if (A.kept) { g.hide = true; f.hide = up > 0.985; f.lift = 236 * up; actor(f, off && !back && m.x > f.x + 95 ? leave : 0, dt); f.all = { tall: Math.max(1 - W(32.4, 0.7), win(48.5, 53.5, 0.7)) } }
    // the other one bolts, looks from afar, comes back to see. It does not trust the impostor
    const run = t > 12.2 && t < 17; if (t < 12.2) actor(b, t > 7 ? 0 : PACE * 0.8, dt); else if (off) { b.dir = 1; actor(b, leave, dt) } else { const there = walkTo(b, run || t < 35 ? X + 470 : X + (f ? 190 : 104), run ? PACE * 4.2 : PACE * 1.7, dt); if (there) b.dir = -1 }
    b.run = b.v > PACE * 2 ? 0.8 : 0; b.all = { neck: 0.3 * win(39, 42) * (f ? 0 : 1) }
    // the shepherd
    const x0 = m.x, on = (x, v) => { if (walkTo(m, x, v, dt)) m.dir = x > X ? -1 : 1 }
    if (t < 7) actor(m, PACE * 0.8, dt); else if (t < 13) { actor(m, 0, dt); if (t > 11.7) m.dir = -1 }
    else if (t < 20.6) on(X + 46, 128); else if (t < 23.4) on(X - 48, PACE * 2.4); else if (t < 33.4) on(X + 66, PACE * 2.4); else if (t < 39.2 || f && !off) on(X + (f ? 58 : 46), PACE * 1.5)
    else if (!off) on(X - 44, PACE * 1.5); else { m.dir = 1; actor(m, f && back ? 0 : m.x < last.x + 70 ? PACE * 1.5 : leave, dt) }
    m.run = m.v > 60 ? 0.9 : 0; m.walked -= Math.abs(m.x - x0) * (m.r || 0) * 0.68      // his stride is much longer when he runs
    const rage = win(12.6, 28.5, 1), joy = win(31.3, 33.2, 0.7), hop = 14 * win(16.8, 20, 0.6) * Math.abs(Math.sin(t * 4.4)) + 9 * joy * Math.abs(Math.sin(t * 5)); m.lift = hop
    const look = f ? win(34, 36.4, 1) : win(34, 38, 1), feel = !f && win(42.2, 45, 0.9)
    m.all = { rage: rage, joy: joy, kneel: look, bow: 0.55 * feel || 0.25 * look, reach: look > 0.8 || feel > 0.8, scratch: f ? win(37.4, 40.4, 0.6) : 0, shrug: f ? win(41.4, 43.6, 0.6) : 0, shake: Math.sin(t * (rage > 0.1 ? 11 : 6)) }
    if (f && t > 40.8 && t < 44.6) m.all.dir = 0; else if (f && back) m.all.dir = -1
}
const LANCER = seated({ robe: [58, 40, 36], scarf: [84, 40, 32], lance: RUST, veil: true })
const ENCOUNTERS = [
    { id: "greeting", name: "Two caravans meet", text: "They stop, the guides greet each other, then each goes its own way.", long: 58,
      start: W => [newActor(byId("wayfarer"), W * 0.5 + 470, -1, { lift: 9, v: PACE }), newActor(byId("merchants"), W * 0.5 - 470, 1, { v: PACE })],
      step: (A, t, dt, W) => { const d = A[0].x - A[1].x, met = A.met; if (!met && d < 118) A.met = t
          const stop = met && t - met < 8; for (const a of A) { actor(a, stop ? 0 : PACE * 0.95, dt); a.wave = stop && t - met > 1.2 && t - met < 5 } A[0].wave = stop && t - met > 2 && t - met < 6 } },
    { id: "overtaking", name: "The horsemen overtake", text: "The pilgrims step aside and wave as the cavalry goes by.", long: 44,
      start: W => [newActor(byId("pilgrims"), W * 0.72, 1, { lift: 9, v: PACE * 0.8 }), newActor(byId("horsemen"), -150, 1, { v: PACE * 3 })],
      step: (A, t, dt, W) => { const near = A[1].x > A[0].x - 620 && A[1].x < A[0].x + 640; actor(A[0], near ? 0 : PACE * 0.8, dt); A[0].wave = near; actor(A[1], PACE * 3, dt); A[1].run = 0.55 } },
    { id: "hunt", name: "The hunt", text: "Salukis let loose after the gazelles. The gazelles usually win.", long: 24,
      start: W => [newActor(byId("gazelles"), W * 0.42, 1, { quick: 3 }), newActor(group("dogs", [beast(0, "dog"), beast(48, "dog")]), -40, 1, { v: PACE * 5 }), newActor(group("f", [beast(0, "grey", seated({ robe: INDIGO, scarf: CREAM, falcon: true }))]), -330, 1, { v: PACE * 4 })],
      step: (A, t, dt) => { const alarm = A.alarm = A.alarm || A[1].x > A[0].x - 620; actor(A[0], alarm ? PACE * 6.2 : 0, dt); A[0].run = alarm ? 1 : 0; actor(A[1], PACE * 5.2, dt); A[1].run = 1; actor(A[2], PACE * 4.2, dt); A[2].run = 0.8 } },
    { id: "curious_fennec", name: "The curious fennec", text: "It runs, stops to look, runs again.", long: 40,
      start: W => [newActor(group("fennecs", [beast(0, "fennec")]), W * 0.4, 1, { quick: 6 }), newActor(byId("water_carriers"), W * 0.08, 1, { v: PACE })],
      step: (A, t, dt) => { const f = A[0], d = f.x - A[1].x; if (d < 95) f.flee = t; const off = f.flee !== undefined && t - f.flee < 1.5; actor(f, off ? PACE * 5 : 0, dt); f.run = off ? 1 : 0
          f.face = !off && f.v < 4 ? -1 : 1; actor(A[1], PACE * 0.9, dt) } },
    { id: "lost_goat", name: "The goat left behind", text: "The dog goes back for it and brings it to the flock.", long: 30,
      start: W => [newActor(group("flock", byId("shepherd").units.slice(0, 9)), W * 0.62, 1, { v: PACE * 0.7 }), newActor(group("lost_goat", [beast(0, "goat2")]), W * 0.62 - 420, 1, { v: PACE * 0.7, quick: 3 }), newActor(group("dog", [beast(0, "dog")]), W * 0.62 - 370, 1, { v: PACE * 0.7, quick: 4 })],
      step: (A, t, dt) => { const [h, g, d] = A; actor(h, PACE * 0.7, dt); const tail = h.x - 370
          if (t < 6) { actor(g, 0, dt); actor(d, PACE * 0.7, dt); return }
          if (!A.back) { d.dir = -1; actor(d, PACE * 3.4, dt); d.run = 0.8; actor(g, 0, dt); if (d.x < g.x - 48) { A.back = t; d.v = 0; d.dir = 1 } return }
          const gap = tail - g.x, v = gap > 10 ? PACE * 2.6 : PACE * 0.7; actor(g, v, dt); g.run = gap > 10 ? 0.8 : 0; actor(d, g.x - d.x > 52 ? v * 1.1 : v * 0.9, dt); d.run = g.run } },
    { id: "rescue", name: "The rescue", text: "A man collapses, exhausted. The water carriers see him in time.", long: 50,
      start: W => [newActor(byId("water_carriers"), W * 0.5 - 560, 1, { v: PACE }), newActor(LONE, W * 0.5 + 40, 1, { v: PACE * 0.6, lift: 5 })],
      step: (A, t, dt) => { const [g, m] = A, here = g.x > m.x - 62 || A.met !== undefined; if (here && A.met === undefined && t > 8) A.met = t
          const s = A.met === undefined ? -1 : t - A.met, stop = s >= 0 && s < 11
          actor(g, stop ? 0 : PACE * 1.05, dt); actor(m, t < 5 ? PACE * 0.5 : s > 10 ? PACE * 1.05 : 0, dt)
          const up = lifeStep(s, 4, 6), stand = lifeStep(s, 8, 10)
          m.all = { kneel: Math.max(lifeStep(t, 5, 6.5) * (1 - lifeStep(t, 7.5, 9)), up * (1 - stand)), lie: lifeStep(t, 7.5, 9) * (1 - up), bow: 0.35 * lifeStep(t, 0, 3) * (1 - stand) }
          g.pose = i => i ? {} : { kneel: lifeStep(s, 1, 2.2) * (1 - lifeStep(s, 8, 9.5)), reach: s > 2 && s < 8 } } },
    { id: "too_late", name: "Nobody came in time", text: "It happens rarely. Those who arrive later cover him with stones, one by one.", rare: true, long: 56,
      start: W => [newActor(LONE, W * 0.5 - 80, 1, { v: PACE * 0.6 }), { prop: "cairn", x: W * 0.5 + 30, k: 0, front: true }, { prop: "vulture", x: W * 0.5 + 60, hide: true }, newActor(group("p", byId("pilgrims").units.slice(0, 6)), W * 0.5 - 480, 1, { v: PACE, hide: true })],
      step: (A, t, dt) => { const [m, c, b, p] = A; actor(m, t < 5 ? PACE * 0.55 : 0, dt); m.all = { kneel: lifeStep(t, 5, 7) * (1 - lifeStep(t, 9, 11)), lie: lifeStep(t, 9, 11), bow: 0.5 * lifeStep(t, 3, 6) }
          if (A.seen === undefined && t > 14.5 && p.x > m.x - 640) A.seen = t; circle(A, b, t, 11, A.seen); p.hide = t < 14; c.x = m.x + 40; if (t < 14) { p.x = edge(A); return }
          if (p.met === undefined && p.x > c.x - 74) p.met = t; const s = p.met === undefined ? -1 : t - p.met      // they cover him, one stone at a time
          c.k = Math.max(0, Math.min(1, (s - 3) / 11)); m.hide = c.k === 1; c.cover = c.k
          actor(p, s >= 0 && s < 20 ? 0 : PACE, dt); p.pose = i => { const work = lifeStep(s, 1.5 + i * 0.2, 3 + i * 0.2) * (1 - lifeStep(s, 13, 14.5)), last = lifeStep(s, 15 + i * 0.2, 16 + i * 0.2) * (1 - lifeStep(s, 18, 19.3)), lift = 0.5 + 0.5 * Math.sin(s * 1.9 + i * 2.2)
              return { bow: i ? 0.75 * work * lift + 0.5 * last : 0.55 * last, kneel: i ? 0 : lifeStep(s, 14.5, 16) * (1 - lifeStep(s, 17.5, 19)), reach: i > 0 && work > 0.5 && lift > 0.4 } } } },
    { id: "fallen_camel", name: "The one that does not get up", text: "The camel sinks to the ground. Its owner stays as long as possible, then the sand comes.", rare: true, long: 62,
      start: W => [newActor(group("a", byId("merchants").units.slice(0, 3)), W * 0.5 + 210, 1, { v: PACE }), newActor(group("b", [camel(0, LOADS.bare, false)]), W * 0.5 - 215, 1, { v: PACE }), newActor(group("c", [person(0, man(INDIGO, CREAM, {}))]), W * 0.5 - 310, 1, { v: PACE, lift: 3 }), { prop: "bones", x: 0, hide: true }, newActor(group("f", [beast(0, "fennec")]), W * 0.5 - 520, 1, { hide: true }), drift(0, 140, 78)],
      step: (A, t, dt) => { const [a, b, m, o, f, d] = A, dead = t > 45      // the sand covers it, and gives back the bones
          actor(a, t < 8 || t > 27 ? PACE : 0, dt); actor(b, t < 4 ? PACE : t < 7 ? PACE * 0.45 : 0, dt)
          b.all = { sit: lifeStep(t, 7, 10), neck: 0.2 * lifeStep(t, 5, 7) * (1 - lifeStep(t, 10, 13)) + 0.45 * lifeStep(t, 13, 17) }
          if (t < 7) actor(m, PACE, dt); else walkTo(m, t < 25 ? b.x + 112 : a.x - 480, PACE * (t < 25 ? 1.6 : 1.2), dt); if (t > 12 && t < 24) m.dir = -1
          m.all = { kneel: lifeStep(t, 14, 15.5) * (1 - lifeStep(t, 22.5, 24)), bow: 0.6 * lifeStep(t, 14, 16) * (1 - lifeStep(t, 26, 29)) }
          o.x = b.x; d.x = b.x + 12; d.k = lifeStep(t, 34, 44) * (1 - lifeStep(t, 46, 56)); d.cover = d.k; b.hide = dead; o.hide = !dead; f.hide = t < 50
          if (f.hide) { f.x = edge(A); return }
          if (A.smell === undefined && f.x > b.x - 74) A.smell = t; const s = A.smell === undefined ? -1 : t - A.smell      // a fennec comes to look
          walkTo(f, s < 5.5 ? b.x - 62 : 1e5, PACE * (s < 0 ? 2.4 : 3), dt); f.all = { neck: 0.5 * lifeStep(s, 1, 2) * (1 - lifeStep(s, 4, 5)) } } },
    { id: "sandstorm", name: "The sandstorm", text: "They kneel against the wind and wait for it to pass.", long: 42,
      start: W => [newActor(byId("merchants"), W * 0.5 + 180, 1, { v: PACE })],
      step: (A, t, dt) => { A.storm = lifeStep(t, 3, 10) * (1 - lifeStep(t, 23, 31)); actor(A[0], t < 7 || t > 31 ? PACE : 0, dt)
          A[0].pose = i => { const q = lifeStep(t, 8 + i * 0.5, 10.5 + i * 0.5) * (1 - lifeStep(t, 27 + i * 0.4, 30 + i * 0.4)); return i ? { sit: q, neck: 0.42 * q } : { kneel: q, bow: 0.6 * q } } } },
    { id: "birth", name: "Born on the way", text: "The herd waits. Then there are four more legs, still unsteady.", long: 52,
      start: W => [newActor(group("h", [camel(0, LOADS.bare, false), camel(142, LOADS.bare, false, 0.95)]), W * 0.5 + 420, 1, { v: PACE }), newActor(group("c", [camel(0, LOADS.bare, false, 0.44)]), W * 0.5, 1, { hide: true, lift: -5 }), newActor(group("m", [camel(0, LOADS.bare, false)]), W * 0.5 - 60, 1, { v: PACE }), newActor(group("s", [person(0, man([104, 70, 48], CREAM, { staff: true }))]), W * 0.5 - 215, 1, { v: PACE })],
      step: (A, t, dt) => { const [h, c, m, s] = A, go = t < 4 || t > 39; for (const a of [h, m, s]) actor(a, go ? PACE * 0.85 : 0, dt)
          const down = lifeStep(t, 4.5, 7) * (1 - lifeStep(t, 17.5, 20)), push = [9, 11, 13, 15].reduce((q, a) => q + lifeStep(t, a, a + 0.9) * (1 - lifeStep(t, a + 0.9, a + 1.8)), 0); m.cover = down
          c.hide = t < 7.5; if (t < 36) c.x = m.x - 4 - 82 * (0.2 * lifeStep(t, 9.2, 10.6) + 0.25 * lifeStep(t, 11.2, 12.6) + 0.55 * lifeStep(t, 13.2, 16.5)); else actor(c, go ? PACE * 0.85 : 0, dt)      // it comes out from behind her, push by push
          const try1 = lifeStep(t, 24, 25.5) * (1 - lifeStep(t, 26, 26.6)), up = lifeStep(t, 29, 31.5)
          m.dir = t > 20.5 && t < 34.5 ? -1 : 1; m.all = { sit: down, neck: 0.16 * push + 0.6 * lifeStep(t, 22, 24) * (1 - lifeStep(t, 31.5, 33.5)) * (0.94 + 0.06 * Math.sin(t * 2.6)) }      // up again, she turns and licks it
          s.all = { kneel: lifeStep(t, 10, 11.5) * (1 - lifeStep(t, 18, 19.5)), reach: t > 12 && t < 17 }
          c.all = { sit: 1 - Math.max(0.55 * try1, up), neck: 0.3 * (1 - up) }; h.pose = i => ({ sit: i ? lifeStep(t, 6, 9) * (1 - lifeStep(t, 22, 25)) : 0 }) } },
    { id: "raiders", name: "The raiders think again", text: "Three riders cut across the merchants' path, then see the escort coming.", long: 46,
      start: W => [newActor(group("m", byId("camel_riders").units.slice(0, 4)), W * 0.5 - 1560, 1, { v: PACE * 2.4, lift: 10 }), newActor(byId("merchants"), W * 0.5 - 150, 1, { v: PACE }), newActor(group("p", [0, 104, 108].map(g => beast(g, "horse", LANCER))), W * 0.5 + 760, -1, { v: PACE * 3 })],
      step: (A, t, dt) => { const [g, m, p] = A; if (!A.flee && g.x > m.x - 540) { A.flee = t; p.x += 212; p.dir = 1; p.v = 0 }
          const d = Math.abs(p.x - m.x), fear = !A.flee && d < 520 || A.flee && t - A.flee < 3
          actor(p, A.flee ? PACE * 5 : d < 250 ? 0 : PACE * 3, dt); p.run = A.flee ? 0.9 : p.go > 0.9 ? 0.4 : 0; actor(m, fear ? 0 : PACE, dt)
          actor(g, g.x > m.x + 620 ? PACE * 1.05 : PACE * (A.flee ? 3 : 2.4), dt) } }
]

// ---- sand on the move: a small dune that comes over something, and goes on ----
const drift = (x, w, h) => prop(paintDrift, x, { k: 0, w: w, h: h, front: true })
function paintDrift(ctx, p, o) {
    if (p.k < 0.01) return
    const k = o.k, X = u => (p.x + u) * k, f = u => { const q = (u / p.w + 1) / 2; return q < 0.62 ? lifeStep(q, 0, 0.62) : 1 - lifeStep(q, 0.62, 1) }, top = u => o.ground(X(u)) - (p.h * p.k * f(u) - 2) * k, low = u => o.ground(X(u)) + (3 + (p.deep || 11) * Math.min(1, p.k * 1.6) * Math.sqrt(Math.max(0, 1 - u * u / p.w / p.w))) * k
    const face = (a, b, col) => { ctx.fillStyle = lifeRgb(col); ctx.beginPath(); for (let i = 0; i <= 24; i++) { const u = a + (b - a) * i / 24; if (i) ctx.lineTo(X(u), top(u)); else ctx.moveTo(X(u), top(u)) } for (let i = 24; i >= 0; i--) { const u = a + (b - a) * i / 24; ctx.lineTo(X(u), low(u)) } ctx.closePath(); ctx.fill() }
    const [lit, shade] = o.crest || [o.sand, lifeMix(o.sand, o.dark, 0.16)], away = o.lightX < p.x * k ? 1 : -1, peak = p.w * 0.24; face(-p.w, p.w, lit)
    // the side away from the light, from the brink down to its foot in a curve, as on the big ones
    const foot = away > 0 ? p.w : -p.w, turn = peak + (foot - peak) * 0.42; ctx.fillStyle = lifeRgb(shade); ctx.beginPath(); ctx.moveTo(X(peak), top(peak)); ctx.quadraticCurveTo(X(peak + (foot - peak) * 0.08), (top(peak) + low(turn)) / 2, X(turn), low(turn)); for (let i = 0; i <= 14; i++) ctx.lineTo(X(turn + (foot - turn) * i / 14), low(turn + (foot - turn) * i / 14)); for (let i = 0; i <= 20; i++) { const u = foot + (peak - foot) * i / 20; ctx.lineTo(X(u), top(u)) } ctx.closePath(); ctx.fill()
    const blow = Math.sin(Math.PI * p.k); ctx.strokeStyle = lifeRgb(lifeMix(lit, [255, 244, 220], 0.35), 0.7 * blow); ctx.lineCap = "round"; ctx.lineWidth = 1.6 * k; ctx.beginPath()      // grains over the brink
    for (let i = 0; i < 16; i++) { const q = (o.t * (0.5 + 0.3 * ((i * 0.37) % 1)) + i * 0.618) % 1, u = p.w * (q * 2.3 - 1.1), v = Math.max(0, p.h * p.k * f(u)) + 3 + 9 * ((i * 0.77) % 1), y = o.ground(X(u)) - v * k; ctx.moveTo(X(u), y); ctx.lineTo(X(u + 9), y + k) } ctx.stroke()
}
// vultures: they come from beyond the edge at t0, and leave the same way at t1
function circle(A, v, t, t0, t1) { const q = lifeStep(t, t0, t0 + 11) * (1 - (t1 === undefined ? 0 : lifeStep(t, t1, t1 + 11))); v.near = 0.25 + 0.75 * q; v.away = (1 - q) * (A.right + 400 - v.x); v.hide = q < 0.001 }

// ======== water, real and imagined ========
const LONE = group("man", [person(0, man([104, 74, 54], CREAM, { staff: true }))])
// walks a lone actor to x = tx and stops there
function walkTo(a, tx, v, dt) { const d = tx - a.x; if (Math.abs(d) > 7) a.dir = d > 0 ? 1 : -1; actor(a, Math.min(v, Math.max(0, Math.abs(d) - 3) * 1.4), dt); return Math.abs(d) < 9 }
// the life of a pool, by days since the rain: how much water, green, palms; mud = cracked bed left behind
function poolLife(day) {
    return { water: lifeStep(day, 0.2, 1.8) * (1 - 0.35 * lifeStep(day, 6, 15) - 0.65 * lifeStep(day, 14, 28)),
        green: lifeStep(day, 2, 9) * (1 - lifeStep(day, 32, 40)), palm: lifeStep(day, 5, 17), dry: lifeStep(day, 23, 33), mud: lifeStep(day, 9, 20) * (1 - lifeStep(day, 33, 41)) }
}
const ENOUGH = { water: 1, green: 1, palm: 1, dry: 0, mud: 0 }
const WATER = [
    { id: "watering", name: "The caravan finds water", text: "The oryx move off, the camels lower their necks all together.", long: 50,
      start: W => [{ prop: "pool", x: W * 0.5 + 60, r: 370, life: ENOUGH }, newActor(group("o", byId("oryx").units.slice(0, 4)), W * 0.5 + 330, 1, { quick: 3 }), newActor(byId("merchants"), W * 0.5 - 290, 1, { v: PACE })],
      step: (A, t, dt) => { const [w, o, m] = A; if (!A.flee && t > 9) A.flee = t; const s = A.flee ? t - A.flee : -1
          actor(o, s > 0.9 ? PACE * 4.6 : 0, dt); o.run = s > 0.9 ? 1 : 0; o.pose = i => ({ neck: sip(s < 0 ? t : A.flee, i) * (1 - lifeStep(s, 0, 0.4)) })
          if (A.met === undefined && m.x > w.x + 220) A.met = t; const d = A.met === undefined ? -1 : t - A.met; actor(m, d >= 0 && d < 17 ? 0 : PACE, dt)
          m.pose = i => { const q = lifeStep(d, 1.5 + i * 0.5, 3.5 + i * 0.5) * (1 - lifeStep(d, 13 + i * 0.3, 15 + i * 0.3)); return i ? { neck: q * (0.93 + 0.07 * Math.sin(t * 3 + i)) } : { kneel: q, reach: q > 0.8 } } } },
    { id: "mirage", name: "The mirage", text: "The little girl runs towards the water. The water moves away, then it is gone.", long: 50,
      start: W => [{ prop: "mirage", x: W * 0.5 + 200, k: 0 }, newActor(group("n", [person(0, man(INDIGO, INDIGO, { staff: true })), camel(100, LOADS.litter), camel(166, LOADS.tent), person(96, man(RUST, INDIGO, { veil: true, jar: true }))]), W * 0.5 - 330, 1, { v: PACE * 0.9 }), newActor(group("b", [person(0, man(OCHRE, CREAM, { size: 0.62 }))]), W * 0.5 - 270, 1, { v: PACE, quick: 3 }), newActor(group("d", [beast(0, "dog")]), W * 0.5 - 215, 1, { v: PACE })],
      step: (A, t, dt) => { const [g, n, b, d] = A; g.k = lifeStep(t, 1.5, 5) * (1 - lifeStep(t, 17, 20)); g.x = Math.max(g.x, b.x + 330)
          const near = n.x > b.x - 78, wait = t > 17 && t < 32; actor(b, t < 5 ? PACE * 0.9 : t < 16.5 ? PACE * 1.75 : wait ? 0 : PACE * 0.9, dt)
          actor(n, near && wait ? 0 : PACE * 0.9, dt); actor(d, t < 32 && d.x > b.x - 130 && t > 5 ? 0 : PACE * 0.9, dt)
          b.wave = t > 5.5 && t < 9; b.all = { bow: 0.5 * lifeStep(t, 19, 21) * (1 - lifeStep(t, 30, 32)), kneel: lifeStep(t, 21, 23) * (1 - lifeStep(t, 29, 31)), wave: b.wave }
          d.all = { sit: 0.9 * lifeStep(t, 9, 11) * (1 - lifeStep(t, 30, 32)) }; n.pose = i => i ? {} : { reach: t > 26 && t < 31, bow: 0.25 * lifeStep(t, 25, 27) * (1 - lifeStep(t, 30, 32)) } } },
    { id: "camel_knows", name: "The camel knows", text: "The man chases the mirage. The animal smells real water and turns back.", long: 48,
      start: W => [{ prop: "pool", x: W * 0.5 - 400, r: 210, life: ENOUGH }, { prop: "mirage", x: W * 0.5 + 330, k: 0 }, newActor(group("d", [camel(0, LOADS.tent, false)]), W * 0.5 - 120, 1, { v: PACE }), newActor(LONE, W * 0.5 - 10, 1, { v: PACE, lift: 4, quick: 3 })],
      step: (A, t, dt) => { const [w, g, d, m] = A; g.k = lifeStep(t, 1, 4) * (1 - lifeStep(t, 14, 17)); g.x = Math.max(g.x, m.x + 310); const s = A.met ? t - A.met : -1, off = s > 12.5      // both have drunk: on they go
          if (t < 5) actor(d, PACE, dt); else if (t < 8) actor(d, 0, dt); else if (!off) walkTo(d, w.x + 60, PACE * 1.3, dt); else { d.dir = 1; actor(d, s > 14 ? PACE : 0, dt) }
          if (t < 14.5) actor(m, PACE * (t < 5 ? 1 : 1.35), dt); else if (t < 20) actor(m, 0, dt); else if (!off) walkTo(m, w.x + 185, PACE * 2.6, dt); else { m.dir = 1; actor(m, s > 13.3 ? PACE : 0, dt) }
          if (t > 18.5 && t < 20) m.dir = -1; const at = t > 20 && Math.abs(m.x - w.x - 185) < 12; if (at && !A.met) A.met = t
          d.all = { neck: d.x < w.x + 72 ? sip(t - 27, 0) * (1 - lifeStep(s, 10.5, 12)) : 0 }
          m.all = { bow: 0.5 * lifeStep(t, 15.5, 17) * (1 - lifeStep(t, 18, 19)), kneel: lifeStep(s, 0.5, 2) * (1 - lifeStep(s, 10.5, 12)), reach: s > 2 && s < 10.5 } } }
]
// whoever comes by stops at a pool and drinks, in turns when the line is longer than the water
function halt(c, haste) {
    const pace = PACE * ((c.speed || 1) + (haste || 0)), len = caravanUnits(c) - 60; let off = 0; const at = c.units.map(u => off += u.gap)
    return { id: "halt", long: 40, enter: A => { A[1].x = edge(A); return 0 }, start: W => [{ prop: "pool", x: W * 0.5, r: 300, life: ENOUGH }, newActor(c, 0, 1, { v: pace, run: c.run || 0, quick: 2.4 })],
        step: (A, t, dt) => { const [w, m] = A, R = w.r * Math.sqrt(w.life.water) * 0.96, n = Math.ceil(len / (1.8 * R)) || 1, j = A.turn || 0
            if (A.met === undefined && j < n && m.x > w.x + (j + 0.5) * len / n - pace / m.quick) A.met = t; const s = A.met === undefined ? -1 : t - A.met; if (s > 15) { A.met = undefined; A.turn = j + 1 }
            actor(m, s >= 0 && s < 15 ? 0 : pace, dt); m.run = m.v > pace * 0.6 ? c.run || 0 : 0
            m.pose = s < 0 ? undefined : (i, u) => { if (Math.abs(m.x - at[i] - w.x) > R) return {}; const l = ((i * 0.37) % 1) * 1.3, q = lifeStep(s, 1.4 + l, 3.2 + l) * (1 - lifeStep(s, 11 + l, 12.6 + l)); return u.t === "person" ? { kneel: q, reach: q > 0.8 } : u.t === "cart" || u.t === "other" ? {} : { neck: q * (0.92 + 0.05 * Math.sin(t * 3 + i)) } } } }
}
// head down at the water, now and then up to look around
function sip(s, i) { const q = Math.sin(s * 0.55 + i * 2.1); return lifeStep(s, i * 0.35, 1.6 + i * 0.35) * (0.04 + 0.92 * lifeStep(q, -0.95, -0.55)) + 0.02 * Math.sin(s * 4 + i) * (s > 2 ? 1 : 0) }

// ---- plants ----
// blades that leave the ground together and bend downwind, thin at the tip; the middle ones are the tallest
function paintTuft(ctx, x, y, k, h, n, o, col, seed) {
    for (let i = 0; i < n; i++) {
        const c = i / (n - 1) - 0.5, r = Math.abs(Math.sin(seed * 37 + i * 12.9)), l = h * (0.55 + 0.45 * r) * (1.15 - 0.9 * Math.abs(c)), w = (0.05 + 0.004 * o.wind) * Math.sin(turn(o, 2.4) + seed * 7 + i * 0.6) + 0.006 * o.wind, a = c * 1.5 + 0.3 * (r - 0.5) + w
        const P = (u, v) => [x + u * k, y - v * k], b = c * h * 0.4, tip = [b + Math.sin(a) * l * 1.1, Math.cos(a) * l], mid = [b + Math.sin(a * 0.35) * l * 0.55, l * 0.62]
        ctx.fillStyle = lifeRgb(i % 3 ? col : lifeMix(col, o.dark, 0.35)); ctx.beginPath(); const [p0, p1, p2, p3, p4] = [P(b - 1.8, -1), P(mid[0] - 1.8, mid[1]), P(tip[0], tip[1]), P(mid[0] + 1.8, mid[1] - 2), P(b + 1.8, -1)]; ctx.moveTo(p0[0], p0[1]); ctx.quadraticCurveTo(p1[0], p1[1], p2[0], p2[1]); ctx.quadraticCurveTo(p3[0], p3[1], p4[0], p4[1]); ctx.closePath(); ctx.fill()
    }
}
// one leaf: a rib that rises and falls in an arc, a smooth back, and leaflets hanging from it. a = where it points, r = length, droop = how far it falls
function paintFrond(ctx, P, x, y, a, r, droop, width, col) {
    const c = Math.cos(a), s = Math.sin(a), side = c < 0 ? -1 : 1, at = f => [x + c * r * f * (1 - 0.12 * droop * f), y + s * r * f - droop * r * f * f], n = 7
    ctx.fillStyle = lifeRgb(col); ctx.beginPath(); let q = P(x, y); ctx.moveTo(q[0], q[1])
    const e = at(1), m = at(0.5), hump = [2 * m[0] - (x + e[0]) / 2, 2 * m[1] - (y + e[1]) / 2 + width * r * 0.45], h = P(hump[0], hump[1]); q = P(e[0], e[1]); ctx.quadraticCurveTo(h[0], h[1], q[0], q[1])
    for (let i = n; i > 0; i--) {      // back along the underside, a leaflet at a time
        const f = i / n, b = at(f * 0.94), d = at((i - 1) / n * 0.94), l = width * r * (0.35 + 1.3 * Math.sin(Math.PI * Math.min(1, f * 0.85 + 0.08))), t = P((b[0] + d[0]) / 2 + side * l * 0.4, (b[1] + d[1]) / 2 - l), g = P(d[0], d[1] - width * r * 0.12), v = P(b[0] + side * l * 0.12, b[1] - l * 0.55)
        ctx.quadraticCurveTo(v[0], v[1], t[0], t[1]); ctx.lineTo(g[0], g[1])
    }
    ctx.closePath(); ctx.fill()
}
// a date palm. P: units -> screen; grow 0..1 (a young one is all leaves), dry 0..1
function paintPalm(ctx, P, k, o, grow, dry, leaf, trunk, seed) {
    if (grow < 0.03) return
    const h = 205 * lifeStep(grow, 0.42, 0.85) * (0.72 + 0.4 * seed), bend = (seed - 0.45) * 95 * grow, R = 72 * (0.4 + 0.6 * grow), wind = 0.0035 * o.wind, T = f => [bend * (0.35 * f + 0.65 * f * f), h * f], top = T(1), old = lifeMix(tint(o, [150, 108, 62]), o.dark, 0.15), deep = lifeMix(leaf, o.dark, 0.42)
    const fan = (list, col, len, fall) => list.forEach((a, i) => { const sway = (0.025 + wind) * Math.sin(turn(o, 1.7) + i * 0.9 + a * 3) - wind * 2, r = R * len * (0.88 + 0.2 * Math.abs(Math.sin(i * 5 + seed * 8 + a))); paintFrond(ctx, P, top[0], top[1], a + sway, r, (fall + 0.45 * dry) * (0.35 + 0.65 * Math.min(1, h / 70)), 0.13 * (1 - 0.4 * dry), col) })
    lit(ctx, P(top[0], 0)[0], Object.assign({}, o, { k: k }), () => {
        fan([h < 40 ? 0.3 : -0.05, 0.62, 1.2, 1.9, 2.5, h < 40 ? 2.85 : 3.2], deep, 0.94, 0.5)
        if (h > 4) {
            if (grow > 0.8) for (const d of [-13, -7, 6, 12]) limb(ctx, P, [[top[0], top[1] + 2], [top[0] + d * 0.8, top[1] - 6], [top[0] + d, top[1] - 24 - Math.abs(Math.sin(d + seed * 9)) * 12]], 3.5, 2.2, k, old)      // last year's leaves, hanging against the trunk
            limb(ctx, P, [0, 0.12, 0.35, 0.6, 0.85, 1].map(T), 11 * grow, 6.5 * grow, k, trunk)
            limb(ctx, P, [0.02, 0.2, 0.5, 0.8, 0.97].map(f => { const p = T(f); return [p[0] - 2.3 * grow, p[1]] }), 4 * grow, 2 * grow, k, lifeMix(trunk, o.dark, 0.4))
        }
        if (grow > 0.9 && dry < 0.6) for (const d of [-1, 1]) limb(ctx, P, [[top[0] + d * 2, top[1] - 1], [top[0] + d * 9, top[1] - 7], [top[0] + d * 11, top[1] - 20]], 2.5, 7, k, tint(o, [178, 104, 44]))      // dates
        fan([0.22, 0.95, 1.55, 2.2, 2.9], leaf, 1.04, 0.62)
    })
}
function poolPlants(p) {      // [offset / r, kind, seed]: a tall palm with a leaning one and a young one beside it, another alone across the water
    return [[-0.84, "palm", 0.9], [-0.97, "palm", 0.1], [-1.2, "young", 0.6], [0.92, "palm", 0.5], [-1.07, "tuft", 0.3], [-0.91, "tuft", 0.8], [-0.74, "tuft", 0.1], [-0.69, "tuft", 0.62], [0.8, "tuft", 0.5], [0.99, "tuft", 0.9], [1.03, "tuft", 0.25]]
}
function paintPlants(ctx, p, o, grass) {      // the grass, or all the rest: the wind moves them in different ways
    if (!p.life) return      // asked to paint while the oasis is being taken away
    const l = p.life, leaf = lifeMix(tint(o, [86, 98, 52]), tint(o, [176, 140, 84]), l.dry), trunk = tint(o, [104, 72, 48]), k = o.k
    for (const [f, kind, seed] of poolPlants(p)) { const x = p.x * k + f * p.r * k, y = o.ground(x) + 1.5 * k
        if ((kind === "tuft") !== grass) continue
        if (!grass) paintPalm(ctx, (u, v) => [x + u * k, y - v * k], k, o, l.palm * (kind === "young" ? 0.5 : 1 - 0.12 * l.dry), l.dry, leaf, trunk, seed)
        else if (l.green > 0.02) paintTuft(ctx, x, y, k, 34 * l.green * (0.7 + 0.6 * seed), 9, o, leaf, seed) }
}
// The bed lies on the viewer's side of the crest line: y0 = far shore, R and D = half width and depth on screen
// an uneven shore, always the same for the same pool: the far side is seen edge on and is nearly straight, the near side has bays
function bedPath(ctx, x, y0, R, D) {
    ctx.beginPath()
    for (let i = 0; i <= 72; i++) {
        const a = Math.PI * (1 + i / 36), s = Math.sin(a), c = Math.cos(a), near = Math.max(0, s), w = 1 + 0.16 * Math.sin(3 * a + 0.7) + 0.07 * Math.sin(7 * a + 2.1)
        const X = x + R * c * (1 + 0.035 * near * Math.sin(5 * a)), Y = y0 + (s > 0 ? D * Math.pow(s, 1.45) * w : D * s * (0.1 + 0.04 * Math.sin(5 * a)))
        if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y)
    }
    ctx.closePath()
}
// where the water is: middle, far shore, half width, depth; axis = the line it mirrors about. y = the ground there
function waterline(p, k, y) { const w = p.life.water, D = p.r * 0.15 * k, d = D * Math.pow(w, 0.7), ys = y + 2 * k + (D - d) * 0.35; return { y: ys, r: p.r * k * Math.sqrt(w), d: d, axis: ys - k } }
// the picture pool.frag is made from: four bands one under the other (palms, grass, bed, water in white), in whole pixels. rows = where they start in it, tall = where they stand in the scene; ground = the shore
function pondBands(k) {
    const a = Math.ceil(400 * k), g0 = Math.floor(325 * k), g1 = g0 + Math.ceil(85 * k), b0 = Math.floor(370 * k), high = b0 + Math.ceil(150 * k), ground = Math.round(390 * k), r2 = a + g1 - g0, r3 = r2 + high - b0
    return { rows: [0, a, r2, r3], tall: [g0, g1, b0, ground], high: high, deep: r3 + high - b0, ground: ground }
}
function paintPond(ctx, p, o, sky, B) {
    const [, a, r2, r3] = B.rows, [g0, , b0] = B.tall, band = (row, from, f) => { ctx.save(); ctx.translate(0, row - from); f(); ctx.restore() }      // no clip: inside another one the canvas forgets it
    band(0, 0, () => paintPlants(ctx, p, o, false)); band(a, g0, () => paintPlants(ctx, p, o, true))
    band(r2, b0, () => paintBed(ctx, p, o, sky))
    if (p.life.water >= 0.02) band(r3, b0, () => { const w = waterline(p, o.k, o.ground(p.x * o.k)); bedPath(ctx, p.x * o.k, w.y, w.r, w.d); ctx.fillStyle = "#fff"; ctx.fill(); ctx.strokeStyle = "#000"; ctx.lineWidth = Math.max(0.7, 1.2 * o.k); ctx.stroke() })
}
function paintBed(ctx, p, o, sky) {
    const k = o.k, l = p.life, x = p.x * k, y0 = o.ground(x) + 2 * k, R = p.r * k, D = p.r * 0.15 * k, w = l.water, damp = Math.max(w, 0.9 * l.mud, w > 0.02 ? 0.4 : 0)
    // damp sand, darker towards the water, with no edge of its own
    if (damp > 0.02) for (const [f, g] of [[1.1, 1.3], [1.07, 1.2], [1.045, 1.12], [1.02, 1.05]]) { ctx.fillStyle = lifeRgb(lifeMix(o.sand, o.dark, 0.36), 0.15 * Math.min(1, damp * 1.4)); bedPath(ctx, x, y0 - 1.2 * k * (g - 1), R * f, D * g); ctx.fill() }
    if (l.mud > 0.05) {           // the bed cracks as the water draws back
        ctx.save(); bedPath(ctx, x, y0, R, D); ctx.clip(); ctx.fillStyle = lifeRgb(lifeMix(o.sand, [150, 118, 92], 0.5), 0.8 * l.mud); ctx.fillRect(x - R, y0 - D, 2 * R, 3 * D)
        ctx.strokeStyle = lifeRgb(lifeMix(o.sand, o.dark, 0.6), 0.6 * l.mud); ctx.lineWidth = Math.max(0.6, 1.1 * k); ctx.beginPath()
        const node = (i, j) => [x + (i - 14 + (j % 2) * 0.5 + 0.3 * Math.sin(i * 7 + j * 3)) * R / 13, y0 + (j + 0.32 * Math.sin(i * 5 + j * 9)) * D / 5]
        for (let j = 0; j <= 5; j++) for (let i = 0; i <= 28; i++) { const a = node(i, j), b = node(i + 1, j), c = node(i + (j % 2), j + 1); ctx.moveTo(b[0], b[1]); ctx.lineTo(a[0], a[1]); ctx.lineTo(c[0], c[1]) }
        ctx.stroke(); ctx.restore()
    }
    if (w < 0.02) return
    const { y: ys, r, d } = waterline(p, k, y0 - 2 * k)
    ctx.save(); bedPath(ctx, x, ys, r, d); ctx.clip()
    const g = ctx.createLinearGradient(0, ys, 0, ys + d); g.addColorStop(0, lifeRgb(lifeMix(sky[1], [120, 130, 128], 0.22))); g.addColorStop(1, lifeRgb(lifeMix(lifeMix(sky[0], sky[1], 0.35), [52, 84, 92], 0.4))); ctx.fillStyle = g; ctx.fillRect(x - r, ys - d, 2 * r, 3 * d)
    ctx.restore()
    ctx.strokeStyle = lifeRgb([255, 244, 220], 0.35 * (1 - o.dim)); ctx.lineWidth = Math.max(0.7, 1.2 * k); bedPath(ctx, x, ys, r, d); ctx.stroke()
}
// A mirage is a piece of sky lying on hot ground: it trembles in slices, has no shore and mirrors nobody
function paintMirage(ctx, p, o, sky) {
    if (p.k < 0.01) return
    const k = o.k, x = p.x * k, y = o.ground(x) - 3 * k, R = 210 * k, pale = lifeMix(sky[1], [255, 250, 236], 0.45), sheen = lifeMix(sky[1], [186, 200, 198], 0.62)
    const wob = v => (3.5 * Math.sin(v * 0.21 + turn(o, 3.1)) + 2.2 * Math.sin(v * 0.47 - turn(o, 4.3))) * k
    ctx.save(); ctx.globalAlpha = 0.5 * p.k
    const ghost = Object.assign({}, o, { dark: lifeMix(pale, [110, 112, 96], 0.6), wind: 0 }), leaf = lifeMix(pale, [104, 116, 92], 0.62), tr = lifeMix(pale, [130, 104, 88], 0.6)
    for (const [dx, seed, z] of [[-90, 0.7, 0.62], [-52, 0.2, 0.5], [70, 0.45, 0.66]]) paintPalm(ctx, (u, v) => [x + (dx + u * z) * k + wob(v * z), y - (v * z + 13) * k], k * z, Object.assign({}, ghost, { rimK: 0 }), 1, 0, leaf, tr, seed)
    ctx.restore()
    for (let i = 0; i < 9; i++) {
        const f = i / 8, yy = y - (22 - 24 * f) * k, half = R * (0.55 + 0.45 * Math.sin(Math.PI * (0.15 + 0.7 * f))) * (0.92 + 0.08 * Math.sin(turn(o, 2.7) + i * 1.9)), cx = x + wob(i * 9) * 1.6
        const g = ctx.createLinearGradient(cx - half, 0, cx + half, 0), a = p.k * (0.72 + 0.2 * Math.sin(turn(o, 3.6) + i * 2.2)), tone = i % 3 === 1 ? pale : sheen; g.addColorStop(0, lifeRgb(tone, 0)); g.addColorStop(0.25, lifeRgb(tone, a)); g.addColorStop(0.75, lifeRgb(tone, a)); g.addColorStop(1, lifeRgb(tone, 0))
        ctx.fillStyle = g; ctx.fillRect(cx - half, yy, 2 * half, 2.9 * k)
    }
}
// ---- what the desert keeps ----
function paintBones(ctx, p, o) {
    const k = o.k, x = p.x * k, y = o.ground(x), P = (u, v) => [x + u * k, y - v * k], c = tint(o, [232, 218, 192]), c2 = lifeMix(c, o.dark, 0.35)
    for (let i = 0; i < 8; i++) { const u = -24 + i * 6.4, h = 20 + 9 * Math.sin(Math.PI * (i + 1) / 9); stroke(ctx, P, [[u - 1, 5], [u - 5, h * 0.55], [u - 1, h * 0.9], [u + 5, h]], 1.7 * k, i % 2 ? c : c2) }
    stroke(ctx, P, [[-42, 7], [-24, 22], [-4, 30], [16, 29], [32, 17], [46, 7], [58, 4]], 2.8 * k, c)
    stroke(ctx, P, [[-40, 7], [-52, 3], [-66, 2]], 2.6 * k, c); stroke(ctx, P, [[24, 3], [40, 1]], 2.4 * k, c2)
    ctx.fillStyle = lifeRgb(c); lifePath(ctx, P, [[58, 1], [56, 9, 62, 14, 69, 12], [76, 10, 84, 7, 88, 4], [88, 1, 80, 0, 74, 0]]); disc(ctx, P, 68, 7.5, 1.9 * k, o.dark)
    ctx.fillStyle = lifeRgb(o.sand); lifePath(ctx, P, [[-72, -1], [-40, 5, -10, 8, 20, 4], [44, 1, 70, 3, 92, -1], [60, -6, -40, -6, -72, -1]])
}
function paintCairn(ctx, p, o) {      // k: how many of the stones are there, the last one still coming down
    const k = o.k, x = p.x * k, y = o.ground(x), P = (u, v) => [x + u * k, y - v * k], st = [], q = p.k === undefined ? 1 : p.k; if (q <= 0) return
    for (const [n, v, r, w] of [[10, 5, 9, 45], [8, 13, 8.5, 36], [5, 21, 8, 22], [3, 28, 7, 10], [1, 34, 5.5, 0]]) for (let i = 0; i < n; i++) st.push([n > 1 ? (((i * 3) % n) / (n - 1) * 2 - 1) * w : 1, v, r * (0.88 + 0.24 * ((i * 0.618) % 1))])
    const up = lifeStep(q, 0.93, 1); if (up > 0) { stroke(ctx, P, [[4, 6], [4 + 4 * up, 6 + 86 * up]], 2 * k, o.dark); if (up > 0.9) flag(ctx, P, o, 7.8, 88, 24, 9, tint(o, CREAM), false) }
    st.forEach(([u, v0, r], i) => { const f = q * 1.08 * st.length - i; if (f <= 0) return; const v = v0 + 26 * Math.pow(1 - Math.min(1, f), 2)
        ctx.fillStyle = lifeRgb(tint(o, lifeMix([176, 146, 124], [112, 88, 76], (i * 0.37) % 1))); lifePath(ctx, P, [[u - r, v - r * 0.5], [u - r, v + r * 0.5, u - r * 0.3, v + r * 0.75, u + r * 0.2, v + r * 0.65], [u + r * 0.9, v + r * 0.5, u + r * 1.05, v - r * 0.1, u + r * 0.8, v - r * 0.6]]) })
}
// A griffon seen in flight: drawn flat from above, then every point is bent into the curved wing, banked, turned and seen
// from the side, the same way bird.vert does it on the wallpaper. b = {x, y, k, a1, a2, fold, heading, bank}
function paintSoarer(ctx, b, c) {
    const E = 0.42, k = b.k, cb = Math.cos(b.bank), sb = Math.sin(b.bank), ch = Math.cos(b.heading), sh = Math.sin(b.heading), al = Math.max(0.3, Math.hypot(ch, sh * E))
    const P = (f, l) => {
        const lb = Math.max(-2.2, Math.min(2.2, l)), r = Math.abs(l - lb), s = l < 0 ? -1 : 1, t = r / 26; let lh = 0, z = 0
        for (let i = 0; i < 8; i++) { const a = b.a1 + (b.a2 - b.a1) * lifeStep(r * (i + 0.5) / 8 / 26, 0.15, 1); lh += Math.cos(a) * r / 8; z += Math.sin(a) * r / 8 }
        lh *= 1 - 0.22 * b.fold * t; f += b.fold * (3 * Math.sin(Math.min(t, 1) * 3.14) - 7 * t * t)
        const l2 = s * lh * cb - z * sb, u2 = s * lh * sb + z * cb
        return [b.x + (f * ch - l2 * sh - sh * E / al * lb) * k, b.y + ((f * sh + l2 * ch) * E - u2 * 0.92 + ch / al * lb) * k]
    }
    const pale = lifeMix(c.dark, c.light, 0.34), far = sh * Math.sign(ch || 1) > 0 ? 1 : -1
    for (const s of [far, -far]) {
        const W = (f, r) => P(f, s * (2.2 + r))
        ctx.fillStyle = lifeRgb(c.dark)
        for (let i = 0; i < 7; i++) {      // spread primaries
            const f0 = 3.6 - i * 1.25, tr = 26 - Math.pow(i, 1.55) * 0.6, tf = f0 + 1.6 - i * 0.62
            lifePath(ctx, W, [[f0 + 0.9, 13], [f0 + 1.2, 18, tf + 1.2, tr - 3, tf - 0.2, tr], [tf - 1, tr - 3, f0 - 0.9, 18, f0 - 0.9, 13]])
        }
        lifePath(ctx, W, [[4, -0.6], [6, 3, 7, 8, 6.4, 11], [6, 14, 5, 16, 4.4, 18.5], [2, 18.5, -2, 18, -4, 16.5], [-6, 13, -5, 10, -6.2, 7], [-6.8, 4, -6, 1, -5, -0.6]])
        ctx.fillStyle = lifeRgb(pale)
        lifePath(ctx, W, [[4, -0.6], [6, 3, 7, 8, 6.4, 11], [6, 14, 5, 15.5, 4.6, 17], [3, 14, 0.8, 11, 0.2, 8], [-0.6, 5, -1.6, 2, -1.8, -0.6]])
    }
    ctx.fillStyle = lifeRgb(c.dark); lifePath(ctx, P, [[-4, -1.6], [-7, -2.2, -10, -3.4, -11.5, -2.9], [-12.4, -1, -12.4, 1, -11.5, 2.9], [-10, 3.4, -7, 2.2, -4, 1.6]])
    ctx.fillStyle = lifeRgb(lifeMix(c.dark, c.light, 0.16)); lifePath(ctx, P, [[-7, -0.8], [-4, -2.2, 2, -2.2, 5, -1.9], [6.5, -1.6, 6.5, 1.6, 5, 1.9], [2, 2.2, -4, 2.2, -7, 0.8]])
    ctx.fillStyle = lifeRgb(lifeMix(c.dark, c.light, 0.65)); lifePath(ctx, P, [[4.6, -1.7], [6, -1.9, 7, -1, 8.4, -0.9], [10, -0.8, 10.4, -0.3, 10.6, 0], [10.4, 0.3, 10, 0.8, 8.4, 0.9], [7, 1, 6, 1.9, 4.6, 1.7]])
}
// three of them on one thermal, each at its own height and pace, mostly gliding
function paintCircling(ctx, p, o) {
    const k = o.k, c = { dark: lifeMix(o.dark, o.haze, 0.06), light: tint(o, [226, 204, 172]) }, birds = [], near = p.near === undefined ? 1 : p.near      // small = still far away
    for (const [r, h, w, ph, size] of [[165, 138, 0.36, 0.4, 1.4], [115, 166, -0.43, 2.9, 1.12], [205, 186, 0.29, 4.6, 0.88]]) {
        const z = size * (0.3 + 0.7 * near), a = o.t * w + ph, s = Math.sign(w), d = Math.sin(a), beat = Math.max(0, Math.sin(turn(o, 0.31) + ph * 3) - 0.86) / 0.14, q = turn(o, 6.4) + ph
        birds.push([d, { x: (p.x + (p.away || 0) + r * Math.cos(a)) * k, y: o.ground(p.x * k) - (h - r * 0.13 * d + 5 * Math.sin(turn(o, 0.5) + ph)) * k, k: k * z * (1 + 0.1 * d), heading: a + s * Math.PI / 2, bank: -s * 0.42 + 0.07 * Math.sin(turn(o, 1.3) + ph),
            a1: 0.2 + 0.04 * Math.sin(turn(o, 0.9) + ph) + 0.5 * beat * Math.sin(q), a2: 0.42 + 0.07 * Math.sin(turn(o, 1.7) + ph) + 0.65 * beat * Math.sin(q - 0.8), fold: 0.08 + 0.5 * beat * Math.max(0, Math.cos(q)) }])
    }
    birds.sort((a, b) => a[0] - b[0]).forEach(b => paintSoarer(ctx, b[1], c))
}
// flying sand: s 0..1
function paintStorm(ctx, W, H, o, s) {
    if (s < 0.01) return
    const c = lifeMix(o.sand, [222, 184, 132], 0.3 * (1 - o.dim))
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, lifeRgb(c, 0.55 * s)); g.addColorStop(1, lifeRgb(c, 0.86 * s)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H)
    for (let i = 0; i < 16; i++) { const r = H * (0.25 + 0.3 * ((i * 0.37) % 1)), x = W + r - ((o.t * W * (0.22 + 0.2 * ((i * 0.61) % 1)) + i * W * 0.29) % (W + 2 * r)), y = H * (0.25 + 0.75 * ((i * 0.53) % 1)), q = ctx.createRadialGradient(x, y, 0, x, y, r), d = i % 2 ? lifeMix(c, o.dark, 0.28) : lifeMix(c, [255, 236, 204], 0.25 * (1 - o.dim)); q.addColorStop(0, lifeRgb(d, 0.34 * s)); q.addColorStop(1, lifeRgb(d, 0)); ctx.fillStyle = q; ctx.fillRect(x - r, y - r, 2 * r, 2 * r) }
    ctx.strokeStyle = lifeRgb([255, 238, 208], 0.3 * s * (1 - 0.6 * o.dim)); ctx.lineWidth = 1.2 * o.k; ctx.beginPath()
    for (let i = 0; i < 70; i++) { const l = (30 + 70 * ((i * 0.41) % 1)) * o.k, x = W + l - ((o.t * W * (0.7 + 0.6 * ((i * 0.77) % 1)) + i * W * 0.137) % (W + 2 * l)), y = H * ((i * 0.618) % 1); ctx.moveTo(x, y); ctx.lineTo(x + l, y - l * 0.06) }
    ctx.stroke()
}
// ---- one frame of a scene ----
// A = actors and props; o = light and scale; sky = [top, horizon]
// layer: "back" or "front" of the actors, which the graphics chip moves (parts/Troop.qml); here only their reflections. Without it: everything
function paintScene(ctx, W, H, A, o, sky, layer) {
    const drawn = (a, on) => a.prop === "draw" && !a.hide && !!a.front === on && a.draw(ctx, a, o)
    if (layer !== "front") {
        for (const a of A.slice().sort((a, b) => (a.after ? 1 : 0) - (b.after ? 1 : 0))) drawn(a, false)
        for (const a of A) if (!a.hide) { if (a.prop === "mirage") paintMirage(ctx, a, o, sky); if (a.prop === "bones") paintBones(ctx, a, o); if (a.prop === "cairn" && !a.front) paintCairn(ctx, a, o) }
    }
    if (layer !== "back") for (const a of A) { drawn(a, true); if (!a.hide && a.prop === "cairn" && a.front) paintCairn(ctx, a, o); if (!a.hide && a.prop === "vulture") paintCircling(ctx, a, o) }
    paintStorm(ctx, W, H, o, A.storm || 0)
}

// is there anything to paint on that layer now?
function onStage(A, layer) { return A.some(a => a.prop && a.prop !== "pool" && !a.hide && (a.draw !== paintCave || glows(a)) && (a.draw !== paintCaveFront || smokes(a.cave)) && (!layer || (layer === "front") === (!!a.front || a.prop === "vulture"))) }
// ---- in from the side of the screen, and out again: nobody appears or vanishes in sight ----
// A.left, A.right = the edges of the screen, in units. Until t = 0 everyone walks to where the script wants them; whoever starts at rest slows down first
const WING = 150
const edge = A => A.left - WING
function begin(e, W, left, right) {
    const A = e.start(W); A.left = left; A.right = right; if (e.enter) { A.from = e.enter(A, W); return A }
    A.from = 0
    for (const a of A) { if (!a.c && !a.walks || a.hide) continue
        const v = a.v || 0, pace = Math.max(v, PACE), d = a.dir > 0 ? a.x - edge(A) : right + WING - a.x
        if (d > 0) { a.way = { x: a.x, v: v, pace: pace, secs: (d + pace - v) / pace }; A.from = Math.min(A.from, -a.way.secs) } }
    arrive(A, A.from); return A
}
function arrive(A, t) {
    for (const a of A) { const w = a.way; if (!w) continue
        const s = Math.max(0, Math.min(-t, w.secs)), x = w.x - a.dir * (w.v * s + (w.pace - w.v) * (s < 2 ? s * s / 4 : s - 1)), d = Math.abs(x - a.x); a.x = x; if (t === A.from) continue
        a.v = w.v + (w.pace - w.v) * Math.min(1, s / 2); a.walked += d; a.run = a.r = 0.9 * lifeStep(a.v, PACE * 1.9, PACE * 4.2); a.gait = (a.gait === undefined ? a.walked : a.gait) + gaitStep(d, a.r); a.go = Math.min(1, a.v / (PACE * 0.6)) }
}
function run(e, A, t, dt, W) { if (t < 0 && !e.enter) arrive(A, t); else e.step(A, t, dt, W) }
const dead = a => !!a.all && a.all.lie > 0.9
// has everyone who can walk or fly left the screen?
function gone(A) {
    return A.every(a => { if (!a.c && !a.walks && !a.flies || a.hide || dead(a)) return true
        const tail = a.x - a.dir * (a.c ? caravanUnits(a.c) : 0), lo = Math.min(a.x, tail), hi = Math.max(a.x, tail); return lo > Math.min(A.right + 110, a.until === undefined ? 1e9 : a.until) || hi < A.left - 110 })
}
// ---- when the last one has left: the wind takes back what lies on the sand, the vultures go. Stones and bones stay (parts/Still.qml) ----
// s = seconds since then; false when there is nothing more to see
function close(A, s) {
    if (A.last === undefined) { A.last = A.length; const spots = []
        for (const a of A.slice()) { const l = a.hide ? null : dead(a) ? [a.x - a.dir * 15, a.x + a.dir * 95] : a.draw === paintBlood && a.k > 0.01 ? [a.x - 150, a.x + 35 * a.k] : null; if (!l) continue
            const lo = Math.min(l[0], l[1]), hi = Math.max(l[0], l[1]), near = spots.find(q => q.lo < hi && q.hi > lo); if (near) { near.lo = Math.min(near.lo, lo); near.hi = Math.max(near.hi, hi); near.under.push(a) } else spots.push({ lo: lo, hi: hi, under: [a] }) }
        for (const q of spots) A.push(Object.assign(drift((q.lo + q.hi) / 2, (q.hi - q.lo) * 0.75, 34), { deep: 26, under: q.under })) }
    for (const d of A.slice(A.last)) { d.k = lifeStep(s, 0, 9) * (1 - lifeStep(s, 10, 19)); if (s > 9.4) for (const a of d.under) a.hide = true }
    const birds = A.filter(a => a.prop === "vulture" && (!a.hide || a.off)); for (const v of birds) { v.off = true; circle(A, v, s, -11, 0) }
    return A.length > A.last ? s < 19 : birds.length > 0 && s < 11
}
// from where to where the props reach now, in units; null when there is nothing to paint
function bounds(A) {
    let lo = 1e9, hi = -1e9
    for (const a of A) { if (!a.prop || a.prop === "pool" || a.hide || a.k === 0 || a.a === 0 || a.out === 0 || a.on && a.on.hide || a.s !== undefined && (a.s < 0 || a.s > 1.1)) continue
        const cave = a.rise !== undefined ? a : a.walks ? null : a.cave; if (cave && !cave.rise && !cave.pour) continue
        const x = (a.on || a).x, m = cave ? 660 : a.on ? 90 : a.flies ? 150 : 330; lo = Math.min(lo, x - m); hi = Math.max(hi, x + m + (a.away || 0)) }
    return hi > lo ? [lo, hi] : null
}

// ======== tales: rare, and not all of them serious ========
const SKIN = [164, 108, 74], TEAL = [58, 118, 116], PLUM = [96, 48, 78]
const spot = (p, o) => { const k = o.k * (p.size || 1), x = p.x * o.k, y = o.ground(x) - (p.up || 0) * o.k, d = p.dir || 1; return [(u, v) => [x + d * u * k, y - v * k], k] }
// ---- blood: a dark stain the sand drinks and the wind covers ----
function paintBlood(ctx, p, o) {
    if (p.k < 0.01) return
    const k = o.k, x = p.x * k, y = o.ground(x) + (2 + 3.6 * p.k) * k, c = lifeMix([124, 28, 20], o.dark, 0.5 * o.dim)
    ctx.fillStyle = lifeRgb(c, 0.85)
    ctx.beginPath(); for (let i = 0; i <= 26; i++) { const a = i / 26 * 6.283, r = (22 + 5 * Math.sin(a * 3 + 1) + 3 * Math.sin(a * 7)) * p.k * k; const X = x + Math.cos(a) * r * 1.35, Y = y + Math.sin(a) * r * 0.2; if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y) } ctx.fill()
    for (let i = 0; i < 9; i++) { const X = x - (34 + i * 13 + 5 * Math.sin(i * 9)) * k; ctx.beginPath(); oval(ctx, X, o.ground(X) + (4 + 4 * ((i * 0.37) % 1)) * k, (2.8 - i * 0.18) * k, (1 - i * 0.05) * k, 0, 0, 6.3); ctx.fill() }
}
// ---- the man with the deck chair ----
// p: walk (0 = settled), open (umbrella), chair, rest 0..1, wave, glass
function paintBather(ctx, p, o) { lit(ctx, p.x * o.k, o, () => bather(ctx, p, o)) }
function bather(ctx, p, o) {
    const [P, k] = spot(p, o), skin = tint(o, SKIN), skin2 = lifeMix(skin, o.dark, 0.3), red = tint(o, HOT), white = tint(o, SUN), wood = tint(o, [150, 98, 58])
    const canopy = (Q, r, up) => { const n = 7
        for (let i = 0; i < n; i++) { const a = i / n * 2 - 1, b = (i + 1) / n * 2 - 1, T = f => [Math.sin(f * 1.5708) * r, up * Math.cos(f * 1.5708)]; const s0 = T(a), s1 = T(b)
            ctx.fillStyle = lifeRgb(i % 2 ? white : red); lifePath(ctx, Q, [[0, up], [s0[0] * 0.55, up * 0.98, s0[0], s0[1] + up * 0.42, s0[0], 0], [(s0[0] + s1[0]) / 2, -5], [s1[0], 0], [s1[0], s1[1] + up * 0.42, s1[0] * 0.55, up * 0.98, 0, up]]) } }
    if (p.open > 0.02) {
        ctx.fillStyle = lifeRgb(o.dark, 0.22); const c = P(8, -6); ctx.beginPath(); oval(ctx, c[0], c[1], 74 * p.open * k, 6 * k, 0, 0, 6.3); ctx.fill()
        stroke(ctx, P, [[-34, 0], [-22, 128]], 2.2 * k, wood); const w = 0.02 * Math.sin(turn(o, 1.4))
        canopy((u, v) => P(-22 + u + v * (-0.09 + w), 116 + v + u * (0.09 + w)), 12 + 60 * p.open, 34 - 8 * p.open); disc(ctx, P, -22.6, 151 - 8 * p.open, 2.4 * k, wood)
    }
    if (p.chair > 0.02) { const c = p.chair, F = (u, v) => P(4 + (u - 4) * c, v * c)
        stroke(ctx, F, [[-32, 50], [26, 0]], 2.6 * k, wood); stroke(ctx, F, [[40, 24], [-22, 0]], 2.6 * k, wood)
        for (const [d, col] of [[0, white], [3.2, red]]) { ctx.strokeStyle = lifeRgb(col); ctx.lineWidth = (d ? 1.6 : 5) * k; ctx.beginPath(); const a = F(-32, 49 - d * 0.4), b = F(-10, 8), e = F(40, 24 - d * 0.4); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(b[0], b[1], e[0], e[1]); ctx.stroke() } }
    if (p.rest > 0.5) {
        stroke(ctx, P, [[5, 21], [27, 35], [46, 25], [52, 30]], 5 * k, skin2); stroke(ctx, P, [[4, 22], [22, 38], [42, 26], [47, 32]], 5.4 * k, skin)
        ctx.fillStyle = lifeRgb(skin); lifePath(ctx, P, [[-27, 47], [-21, 52, -12, 44, 3, 29], [10, 24, 8, 16, 0, 17], [-14, 20, -26, 34, -27, 47]])
        ctx.fillStyle = lifeRgb(red); lifePath(ctx, P, [[-5, 32], [2, 36, 14, 36, 17, 32], [15, 25, 8, 16, -1, 17], [-5, 20, -8, 27, -5, 32]])
        disc(ctx, P, -28, 55, 6.4 * k, skin); stroke(ctx, P, [[-27, 57], [-21.5, 56]], 2.8 * k, o.dark)
        ctx.fillStyle = lifeRgb(tint(o, [222, 188, 122])); lifePath(ctx, P, [[-43, 56], [-38, 60, -36, 68, -29, 68], [-22, 67, -23, 62, -19, 62], [-26, 61, -34, 58, -43, 56]])
        if (p.wave) { const w = 5 * Math.sin(turn(o, 9)); stroke(ctx, P, [[-16, 45], [-2, 58], [2 + w, 74]], 4 * k, skin2) } else stroke(ctx, P, [[-18, 45], [-30, 40], [-37, 52]], 4 * k, skin2)      // hand behind the head
    } else {
        const go = p.go, a = p.walked / 46 / 1, sw = Math.sin(6.283 * a) * go
        for (const s of [-1, 1]) stroke(ctx, P, [[0, 38], [6 * s * sw + 2, 20], [12 * s * sw, 1.5 + Math.max(0, s * Math.cos(6.283 * a)) * 4 * go], [12 * s * sw + 5, 1.5]], 4.8 * k, s < 0 ? skin2 : skin)
        ctx.fillStyle = lifeRgb(skin); lifePath(ctx, P, [[-6, 40], [-8, 52, -7, 64, -3, 67], [3, 68, 7, 64, 7, 54], [9, 48, 9, 42, 6, 38]])
        ctx.fillStyle = lifeRgb(red); lifePath(ctx, P, [[-7, 43], [-8, 34, -8, 28, -7, 25], [0, 26], [8, 24], [9, 32, 8, 38, 8, 42]]); disc(ctx, P, 1, 74, 6.4 * k, skin); stroke(ctx, P, [[2, 75.5], [7.5, 75]], 2.8 * k, o.dark)
        ctx.fillStyle = lifeRgb(tint(o, [222, 188, 122])); lifePath(ctx, P, [[-13, 77], [-6, 79, -6, 87, 1, 87], [8, 87, 7, 79, 15, 77], [6, 75, -4, 75, -13, 77]])
        if (p.open < 0.02) { stroke(ctx, P, [[24, 52], [-46, 88]], 2 * k, wood); ctx.fillStyle = lifeRgb(red); lifePath(ctx, P, [[-2, 64], [-14, 75, -36, 86, -44, 88], [-42, 82, -20, 68, -2, 64]]); stroke(ctx, P, [[-6, 66], [-38, 84]], 1.6 * k, white) }
        if (p.chair < 0.02) { stroke(ctx, P, [[-14, 20], [18, 58]], 2.6 * k, wood); stroke(ctx, P, [[-9, 17], [23, 55]], 2.6 * k, wood); stroke(ctx, P, [[-10, 22], [18, 54]], 3.4 * k, white) }
        stroke(ctx, P, [[2, 62], [8, 50], [15, 56]], 4 * k, skin2)
    }
    if (p.chair > 0.9) { ctx.fillStyle = lifeRgb(wood); lifePath(ctx, P, [[58, 24], [80, 24], [80, 21], [58, 21]]); stroke(ctx, P, [[62, 21], [59, 0]], 2 * k, wood); stroke(ctx, P, [[76, 21], [79, 0]], 2 * k, wood)
        ctx.fillStyle = lifeRgb(lifeMix(white, [255, 255, 255], 0.2), 0.75); lifePath(ctx, P, [[65, 24], [63, 37], [74, 37], [72, 24]])
        if (p.glass > 0.03) { ctx.fillStyle = lifeRgb(tint(o, [226, 138, 48])); lifePath(ctx, P, [[65.3, 24.6], [65 - 1.4 * p.glass, 24.6 + 10 * p.glass], [72 + 1.4 * p.glass, 24.6 + 10 * p.glass], [71.7, 24.6]]) } stroke(ctx, P, [[69, 26], [74, 45], [79, 46]], 1.3 * k, red) }
}
// ---- flying carpet with two people ----
function paintCarpet(ctx, p, o) { lit(ctx, p.x * o.k, o, () => carpet(ctx, p, o)) }
function carpet(ctx, p, o) {
    if (p.a < 0.01) return
    const night = Math.min(1, o.dim * 1.2); o = Object.assign({}, o, { dim: Math.min(o.dim, 0.3) })      // moonlight finds them
    // seen in perspective: turn = 1 flying right, -1 left; far = 1 flying away from us, -1 towards us
    const k = o.k * p.size, X = p.x * o.k, Y = (p.y + (o.y0 || 0)) * o.k, sq = p.turn, far = p.far || 0, wide = 20
    const w = u => 4.2 * Math.sin(u * 0.055 - turn(o, 4.2)) * (0.5 + Math.abs(u) / 90) + u * p.pitch
    const P = (u, s, v) => { const U = u - 4.5 - 4.5 * s / wide * sq; return [X + (U * sq + s * far) * k, Y - (v - 2 + w(u) + (U * far - s * sq) * 0.35) * k] }      // along, across, up
    ctx.save(); ctx.globalAlpha *= p.a
    const band = (a, b, m, col, v) => { ctx.fillStyle = lifeRgb(col); ctx.beginPath(); for (const e of [1, -1]) for (let i = 0; i <= 16; i++) { const f = e > 0 ? i / 16 : 1 - i / 16, q = P(a + (b - a) * f, e * m * wide, v || 0); if (i || e < 0) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]) } ctx.closePath(); ctx.fill() }
    const gold = tint(o, SUN)
    band(-50, 56, 1, tint(o, [70, 28, 34]), -2); band(-50, 56, 1, tint(o, PLUM)); band(-45, 51, 0.79, gold); band(-42, 48, 0.64, tint(o, HOT)); band(-14, 20, 0.47, gold); band(-8, 14, 0.34, tint(o, PLUM))
    for (const u of [-50, 56]) for (const e of [-1, 1]) { const sw = 3 * Math.sin(turn(o, 5) + u + e), d = u < 0 ? -1 : 1; stroke(ctx, (n, v) => P(n, e * wide, v), [[u, 0], [u + 6 * d, -4 + sw * 0.4], [u + 9 * d, -9 + sw]], 2.2 * k, gold) }
    const skin = tint(o, SKIN), sk2 = lifeMix(skin, o.dark, 0.28), hair = lifeMix([24, 16, 20], [58, 46, 56], night), blow = Math.sin(turn(o, 4)) * 3
    // who rides sits on one point of the rug and keeps its shape: the body narrows less than the rug in a turn, the head hardly at all.
    // Nearly end on (ahead = 1) they are drawn from behind or in the face, a little to each side of the rug
    const side = sq < 0 ? -1 : 1, slim = side * Math.max(0.6, Math.abs(sq)), round = side * Math.max(0.9, Math.abs(sq)), ahead = 1 - lifeStep(Math.abs(sq), 0.3, 0.5), back = far > 0
    const place = (seat, s) => { const n = 1 - Math.abs(sq); return [X + (seat * sq + s * n * far) * k, Y - (w(seat) + seat * far * 0.35) * k] }
    const rider = (seat, head, s) => { const [x, y] = place(seat, s), hx = x + slim * (head - seat) * k; return [(u, v) => [x + slim * (u - seat) * k, y - v * k], (u, v) => [hx + round * (u - head) * k, y - v * k]] }
    const straight = (seat, s, paint) => { const [x, y] = place(seat, s); ctx.save(); ctx.globalAlpha *= ahead; paint((u, v) => [x + u * k, y - v * k]); ctx.restore() }
    const fill = (Q, col, path) => { ctx.fillStyle = lifeRgb(col); lifePath(ctx, Q, path) }, teal = tint(o, TEAL), plum = tint(o, PLUM), rust = tint(o, HOT), white = tint(o, SUN)
    const legs = (Q, col, z) => fill(Q, col, [[-17 * z, 3], [-19 * z, 11, -10, 16, 0, 16], [10, 16, 19 * z, 11, 17 * z, 3], [9, -2, -9, -2, -17 * z, 3]])
    const herAhead = Q => {
        const strand = [[-6, 43], [-9, 34, -9 + blow * 0.4, 24, -4 + blow, 15], [1 + blow, 13, 8 + blow * 0.6, 22, 6, 43]]
        if (!back) fill(Q, hair, strand)
        legs(Q, teal, 0.95); fill(Q, skin, [[-5, 13], [-4.5, 22, -6, 28, -5, 33], [5, 33], [6, 28, 4.5, 22, 5, 13]]); fill(Q, teal, [[-6.5, 24], [-7, 31, -4, 34, 0, 33.5], [4, 34, 7, 31, 6.5, 24]])
        for (const e of [-1, 1]) stroke(ctx, Q, [[6 * e, 31], [10.5 * e, 24], [8 * e, 18]], 2.8 * k, sk2)
        if (back) { fill(Q, hair, strand); disc(ctx, Q, 0, 41.8, 6 * k, hair) }
        else { disc(ctx, Q, 0, 41, 5.4 * k, skin); fill(Q, hair, [[-6.2, 38], [-8, 50, 8, 50, 6.2, 38], [5, 43, 2, 45, 0, 46], [-2, 45, -5, 43, -6.2, 38]]) }
        disc(ctx, Q, 0, 47.4, 1.7 * k, gold)
    }
    const himAhead = Q => {
        legs(Q, white, 1.05); fill(Q, back ? plum : skin, [[-6, 14], [-6, 24, -8, 32, -6, 35.5], [-2, 37, 2, 37, 6, 35.5], [8, 32, 6, 24, 6, 14]])
        if (!back) for (const e of [-1, 1]) fill(Q, plum, [[6.5 * e, 14], [6.5 * e, 24, 8.5 * e, 32, 6 * e, 36], [3 * e, 36, 3 * e, 26, 3.5 * e, 14]])
        fill(Q, rust, [[-6.5, 13], [-6.5, 18.5], [6.5, 18.5], [6.5, 13]]); for (const e of [-1, 1]) stroke(ctx, Q, [[7 * e, 33], [13 * e, 26], [12 * e, 33 + blow * 0.2 * e]], 3.2 * k, sk2)
        disc(ctx, Q, 0, 43.5, 5.8 * k, back ? hair : skin); if (back) disc(ctx, Q, 0, 44.5, 6.2 * k, hair); else fill(Q, hair, [[-6.4, 42], [-7.5, 52, 7.5, 52, 6.4, 42], [5, 46, 2, 47, 0, 47], [-2, 47, -5, 46, -6.4, 42]])
        fill(Q, rust, [[-4.6, 49], [-3.9, 56.5], [3.9, 56.5], [4.6, 49]])
    }
    const her = () => {
        if (ahead < 1) { const [P, H] = rider(-8, -10.5, -9)      // she sits behind, hair in the wind
            ctx.fillStyle = lifeRgb(hair); lifePath(ctx, H, [[-13, 47], [-24, 50, -30, 38, -42, 34 + blow], [-36, 26 + blow, -22, 26, -14, 34]])
            ctx.fillStyle = lifeRgb(tint(o, TEAL)); lifePath(ctx, P, [[-24, 2], [-26, 12, -18, 16, -10, 15], [2, 15, 10, 10, 12, 4], [8, 0, -14, -2, -24, 2]])
            ctx.fillStyle = lifeRgb(skin); lifePath(ctx, P, [[-17, 13], [-17, 22, -17, 30, -13, 33], [-8, 33, -6, 28, -7, 14]]); ctx.fillStyle = lifeRgb(tint(o, TEAL)); lifePath(ctx, P, [[-18, 24], [-17, 31, -14, 33, -11, 33], [-7, 32, -6, 28, -6.5, 23]])
            stroke(ctx, P, [[-10, 30], [0, 24], [10, 27]], 3 * k, sk2); disc(ctx, H, -10.5, 41, 5.4 * k, skin); ctx.fillStyle = lifeRgb(hair); lifePath(ctx, H, [[-17, 38], [-19, 49, -9, 51, -5, 45], [-9, 45, -12, 43, -13, 36]]); disc(ctx, H, -9, 47.4, 1.7 * k, gold)
        }
        if (ahead > 0) straight(-8, -9, herAhead)
    }
    const him = () => {
        if (ahead < 1) { const [P, H] = rider(18, 18.5, 9)
            ctx.fillStyle = lifeRgb(tint(o, SUN)); lifePath(ctx, P, [[4, 2], [2, 13, 10, 17, 18, 16], [32, 15, 40, 9, 41, 4], [36, 0, 14, -2, 4, 2]])
            ctx.fillStyle = lifeRgb(skin); lifePath(ctx, P, [[11, 14], [11, 24, 11, 33, 15, 36], [21, 36, 23, 30, 22, 15]]); ctx.fillStyle = lifeRgb(tint(o, PLUM)); lifePath(ctx, P, [[10, 14], [9, 26, 10, 34, 15, 36.5], [18, 34, 15, 24, 15.5, 14]])
            ctx.fillStyle = lifeRgb(tint(o, HOT)); lifePath(ctx, P, [[10, 13], [10, 18], [23, 19], [23, 14]]); stroke(ctx, P, [[19, 33], [28, 27], [36, 31 + blow * 0.3]], 3.4 * k, sk2)
            disc(ctx, H, 18.5, 43.5, 5.8 * k, skin); ctx.fillStyle = lifeRgb(hair); lifePath(ctx, H, [[12, 41], [10, 51, 20, 54, 25, 48], [20, 47, 16, 46, 15, 39]]); ctx.fillStyle = lifeRgb(tint(o, HOT)); lifePath(ctx, H, [[14, 49], [15, 56], [22, 56.5], [23, 50]])
            if (p.lamp) { ctx.fillStyle = lifeRgb(gold); lifePath(ctx, P, [[32, 31], [34, 27, 42, 27, 44, 31], [48, 33], [44, 33.5], [40, 36], [36, 34]]); lamp(ctx, P, Object.assign({}, o, { k: k, glow: Math.max(0.6, o.glow) }), 39, 33) }
        }
        if (ahead > 0) straight(18, 9, himAhead)
    }
    for (const who of back && ahead > 0.5 ? [him, her] : [her, him]) if (who === him || p.two) who()      // the nearer one last
    ctx.restore()
}
function paintNightSky(ctx, p, o) {
    const k = o.k, W = p.W
    for (let i = 0; i < 90; i++) { const x = ((i * 0.6180) % 1) * W * k, h = 40 + 215 * ((i * 0.3719) % 1), y = o.ground(x) - h * k; ctx.fillStyle = "rgba(245,237,216," + (0.25 + 0.5 * ((i * 0.77) % 1)) * (0.8 + 0.2 * Math.sin(turn(o, 2) + i * 5)) * Math.min(1, h / 110) + ")"; ctx.fillRect(x, y, (i % 7 ? 1.2 : 2) * k, (i % 7 ? 1.2 : 2) * k) }
    const x = p.x * k, y = p.y * k, r = 46 * k, g = ctx.createRadialGradient(x, y, r * 0.9, x, y, r * 3); g.addColorStop(0, "rgba(240,222,190,.22)"); g.addColorStop(1, "rgba(240,222,190,0)"); ctx.fillStyle = g; ctx.fillRect(x - 3 * r, y - 3 * r, 6 * r, 6 * r)
    ctx.fillStyle = "#EBD9BA"; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); ctx.fill()
}
// ---- the cave: a tiger's head of sand, sculpted and lit beforehand, coloured here with the light of the hour ----
// TIGER = { px: ImageData-like atlas in grey, make(w, h) -> canvas }. Per mouth position six maps: light, ambient, fire, cover, near side, teeth
const TG = { w: 760, h: 350, sw: 260, sh: 210, sx: 140, ox: 330, ops: [0, 0.12, 0.3, 0.5, 0.7, 0.87, 1], size: 1.02 }
// the head itself is cave.frag; here only its glow on the sand
function paintCave(ctx, p, o) {
    const hot = p.glow * (0.86 + 0.14 * Math.sin(turn(o, 5)) * Math.sin(turn(o, 3.1))); if (!glows(p)) return
    const k = o.k, x = p.x * k, y = o.ground(x) + 5 * k, r = 260 * k
    ctx.save(); ctx.beginPath(); ctx.moveTo(x - 500 * k, y - 600 * k); for (let u = -500; u <= 640; u += 20) ctx.lineTo(x + u * k, o.ground(x + u * k) + 5 * k); ctx.lineTo(x + 640 * k, y - 600 * k); ctx.clip()
    ctx.translate(x - 90 * k, y); ctx.scale(1, 0.17); const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, "rgba(255,96,36," + 0.55 * hot * p.open + ")"); g.addColorStop(1, "rgba(220,30,10,0)"); ctx.fillStyle = g; ctx.fillRect(-r, 0, 2 * r, r); ctx.restore()
}
function glows(c) { return c.rise > 0.01 && c.glow > 0.01 && c.open > 0.05 }
function smokes(c) { return c.rise > 0.01 && c.pour > 0.01 }
// the dust where it breaks the ground
function paintCaveFront(ctx, p, o) {
    const c = p.cave, k = o.k; if (!smokes(c)) return
    for (let j = 0; j < 14; j++) { const x = (c.x - 300 + j * 50) * k, y = o.ground(x), r = (34 + 16 * Math.sin(j * 5 + turn(o, 2))) * k, g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, lifeRgb(o.sand, 0.6 * c.pour)); g.addColorStop(1, lifeRgb(o.sand, 0)); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, 2 * r, 2 * r) }
}
const INSIDE = 40      // past this point whoever walks in is hidden by the near cheek
const THIEF = [[58, 40, 36], [84, 40, 32], [70, 52, 44], [46, 44, 60], [96, 62, 42]]
const THIEVES = (() => {      // forty riders, two abreast; five kinds and the chief, so that few sheets are enough
    const kinds = THIEF.map((c, i) => [i === 4 ? "grey" : "horse", seated({ robe: c, scarf: THIEF[(i * 3 + 1) % 5], veil: true, shield: i === 2 ? CLAY : null })]), chief = seated({ robe: THIEF[0], scarf: OCHRE, veil: true })
    return group("thieves", Array.from({ length: 40 }, (_, i) => Object.assign(beast(!i ? 0 : i % 2 ? 47 : 57, kinds[i % 5][0], i ? kinds[i % 5][1] : chief), { up: i % 2 ? 8 : 0 })))
})()
function paintBoy(ctx, p, o) { lit(ctx, p.x * o.k, o, () => boy(ctx, p, o)) }
function boy(ctx, p, o) {      // on foot, vest and fez
    o = Object.assign({}, o, { dim: Math.min(o.dim, 0.35) })
    if (p.x > p.cave.x + INSIDE) return
    const q = o; {
        ctx.save(); const k = q.k, x = p.x * o.k, y = q.ground(x), g = p.go, f = p.walked / 44, sw = Math.sin(6.283 * f) * g, P = (u, v) => [x + (u - 5 * p.awe * v / 80) * k, y - v * k], skin = tint(q, SKIN), white = tint(q, SUN)
        for (const s of [-1, 1]) { ctx.fillStyle = lifeRgb(s < 0 ? lifeMix(white, q.dark, 0.25) : white); const X = 12 * s * sw + s * 3 * (1 - g); lifePath(ctx, P, [[-5, 40], [-8, 26, X - 8, 14, X - 3, 5], [X + 4, 5], [X + 8, 14, 9, 26, 6, 40]]); stroke(ctx, P, [[X - 1, 2], [X + 6, 2]], 3 * k, q.dark) }
        ctx.fillStyle = lifeRgb(skin); lifePath(ctx, P, [[-5, 38], [-7, 50, -7, 60, -3, 65], [3, 66, 7, 60, 6, 38]]); ctx.fillStyle = lifeRgb(tint(q, PLUM)); lifePath(ctx, P, [[-6, 40], [-8, 52, -7, 62, -3, 66], [1, 64, -1, 50, 0, 40]]); ctx.fillStyle = lifeRgb(tint(q, HOT)); lifePath(ctx, P, [[-6, 36], [-6, 41], [7, 41], [7, 36]])
        stroke(ctx, P, [[1, 61], [6 + 4 * p.awe, 50 + 8 * p.awe], [12 + 2 * p.awe, 47 + 26 * p.awe]], 3.6 * k, lifeMix(skin, q.dark, 0.25)); disc(ctx, P, 1, 73, 5.8 * k, skin); ctx.fillStyle = lifeRgb([26, 18, 20]); lifePath(ctx, P, [[-5.5, 71], [-7, 81, 3, 83, 7, 77], [2, 77, -2, 76, -3, 69]]); ctx.fillStyle = lifeRgb(tint(q, HOT)); lifePath(ctx, P, [[-4, 79], [-3, 86], [4, 86.5], [5, 80]]); ctx.restore()
    }
}
const prop = (draw, x, more) => Object.assign({ prop: "draw", draw: draw, x: x }, more)
const TALES = [
    { id: "sunbather", name: "The sunbather", text: "By day only. Nobody knows where he comes from, or where he expects to find the sea.", light: 0, long: 60,
      start: W => [prop(paintBather, W * 0.5 - 480, { front: true, walks: true, dir: 1, v: 52, walked: 0, go: 1, open: 0, chair: 0, rest: 0, glass: 1 }), newActor(byId("merchants"), -60, 1, { v: PACE, lift: 9, hide: true })],
      step: (A, t, dt, W) => { const [b, m] = A, late = A.met === undefined ? -1 : t - A.met - 26, home = W * 0.5 - 60, v = late > 5 ? PACE * 1.2 * lifeStep(late, 5, 6) : b.x < home && t < 14 ? Math.min(52, (home - b.x) * 1.5 + 2) : 0; b.x += v * dt; b.walked += v * dt; b.go = Math.min(1, v / 20)
          b.open = lifeStep(t, 15, 16.2) * (1 - lifeStep(late, 3, 4.2)); b.chair = lifeStep(t, 17, 18) * (1 - lifeStep(late, 1.5, 2.5)); b.rest = lifeStep(t, 19, 19.6) * (1 - lifeStep(late, 0, 0.6)); if (m.hide && t > 10) { m.hide = false; m.x = edge(A) }
          if (!m.hide) { if (A.met === undefined && m.x > b.x + 246) A.met = t; const s = A.met === undefined ? -1 : t - A.met, stop = s >= 0 && s < 10; actor(m, stop ? 0 : PACE * 1.35, dt)
              const q = lifeStep(s, 2.5, 4) * (1 - lifeStep(s, 7.5, 8.5)); b.glass = 1 - lifeStep(s, 4, 6.5); b.wave = s > 5.5 && s < 10
              m.pose = i => i === 0 ? { dir: stop && s > 0.6 && s < 9 ? -1 : 1 } : i === 2 ? { neck: 0.56 * q } : {} } } },
    { id: "flying_carpet", name: "The flying carpet", text: "On nights when the moon is up. Aladdin, the princess and a wide turn around the moon.", light: 2, long: 26, enter: (A, W) => 13 - (W * 0.55 - edge(A)) / (6.283 * 130 / 12),
      start: W => [prop(paintNightSky, W * 0.55, { W: W, y: 96 }), prop(paintCarpet, -90, { y: 150, a: 1, size: 1, turn: 1, pitch: 0, two: true, front: true, flies: true, dir: 1 })],
      step: (A, t, dt, W) => { const [n, c] = A, cx = W * 0.55, R = 130, T = 13, v = 6.283 * R / 12, t1 = T + 12, g = [118, 98][0]; let x, y, a = 0
          if (t < T) x = cx - (T - t) * v; else if (t < t1) { a = (t - T) / 12 * 6.283; x = cx + R * Math.sin(a) } else x = cx + (t - t1) * v
          const z = (1 - Math.cos(a)) / 2; y = g + 12 * Math.sin(t * 0.7) - 42 * z; c.x = x; c.y = y; c.size = (1 - 0.42 * z) * 1.15; const q = Math.cos(a); c.turn = q; c.far = Math.sin(a); c.pitch = 0.1 * Math.cos(t * 0.7) + 0.12 * Math.sin(a); c.behind = q < 0; c.front = !c.behind
          n.after = c.behind } },
    { id: "visitors", name: "The visitors", text: "By night. They borrow a goat, and its shepherd does not take it well. Then they put it back.", light: 2, long: 60, start: W => abduct(W), step: (A, t, dt) => abducted(A, t, dt) },
    { id: "impostor", name: "The impostor", text: "By night. What they put back is not quite a goat.", light: 2, long: 60, start: W => abduct(W, true), step: (A, t, dt) => abducted(A, t, dt) },
    { id: "forty_thieves", name: "The forty thieves", text: "There really are forty: you can count them. By day or by night.", zoom: 0.67, long: 54,
      start: W => { const c = prop(paintCave, W * 0.64, { rise: 0, open: 0, glow: 0, pour: 0 }); return [c, newActor(THIEVES, -120, 1, { gait: 900, r: 0.4, run: 0.75, v: 120, until: c.x + INSIDE }), prop(paintCaveFront, c.x, { cave: c, front: true })] },
      step: (A, t, dt) => { const [c, r] = A, hold = c.x - 290, wait = t < 13.5, v = wait ? Math.min(150, Math.max(0, (hold - r.x) * 1.6)) : 122; r.v += (v - r.v) * Math.min(1, dt * 3); r.x += r.v * dt; r.go = Math.min(1, r.v / 45); r.r += (0.75 * lifeStep(r.v, 60, 118) - r.r) * Math.min(1, dt * 4); r.gait += gaitStep(r.v * dt, r.r)
          const end = 35; c.rise = lifeStep(t, 6.5, 11) * (1 - lifeStep(t, end + 6, end + 12)); c.glow = lifeStep(t, 10, 12) * (1 - lifeStep(t, end + 3, end + 6)); c.open = lifeStep(t, 11.5, 13.5) * (1 - lifeStep(t, end + 1.5, end + 3))
          c.pour = Math.max(lifeStep(t, 6.5, 7.5) * (1 - lifeStep(t, 11, 14)), lifeStep(t, end + 5.5, end + 7) * (1 - lifeStep(t, end + 11, end + 14))); c.shake = c.pour } },
    { id: "cave_of_wonders", name: "Aladdin and the cave", text: "He walks in and flies out. With the lamp, and just in time.", zoom: 0.67, long: 48,
      start: W => { const c = prop(paintCave, W * 0.6, { rise: 0, open: 0, glow: 0, pour: 0 }); return [c, prop(paintBoy, W * 0.6 - 640, { cave: c, walks: true, dir: 1, v: 38, walked: 0, go: 1, awe: 0, front: true }), prop(paintCarpet, W * 0.6, { y: 0, a: 0, size: 0.4, turn: -1, pitch: 0, lamp: true, front: true, flies: true, dir: -1 }), prop(paintCaveFront, c.x, { cave: c, front: true })] },
      step: (A, t, dt, W) => { const [c, b, f] = A, stop = b.x > c.x - 330 && t < 17, v = stop ? 0 : t < 17 ? 38 : 44; b.v = (b.v || 38) + (v - (b.v || 38)) * Math.min(1, dt * 3); if (b.x < c.x + 40) { b.x += b.v * dt; b.walked += b.v * dt } b.hide = b.x >= c.x + 40; b.go = Math.min(1, b.v / 30); b.awe = lifeStep(t, 8.5, 10) * (1 - lifeStep(t, 15.5, 17))
          c.rise = lifeStep(t, 7.5, 12) * (1 - lifeStep(t, 34, 40)); const talk = t > 12.5 && t < 16 ? 0.16 * Math.abs(Math.sin(t * 4.3)) : 0; c.glow = lifeStep(t, 11, 12.5) * (1 - lifeStep(t, 32.5, 35)); c.open = Math.max(talk, lifeStep(t, 15.8, 17.5)) * (1 - lifeStep(t, 30.2, 31.2)); if (t > 28) c.glow *= 1 + 0.15 * Math.sin(t * 20)
          c.pour = Math.max(lifeStep(t, 7.5, 8.5) * (1 - lifeStep(t, 12, 15)), lifeStep(t, 27, 28.5) * (1 - lifeStep(t, 40, 43))); c.shake = c.pour
          const s = t - 28.6, q = lifeStep(s, 0, 2.2), H0 = 250; f.a = s > 0 ? 1 : 0; f.size = 0.02 + 0.38 * lifeStep(s, 0, 0.6) + 0.8 * q; f.x = c.x - 80 - 60 * q - Math.pow(Math.max(0, s), 1.55) * 26; f.y = H0 + 10 - 190 * lifeStep(s, 0.6, 5) + 8 * Math.sin(t * 2); f.pitch = 0.28 * lifeStep(s, 0.4, 1.4) * (1 - lifeStep(s, 3, 6)) } }
]

// ======== the hard side of the desert ========
const SABRE = [214, 214, 220]
// drops in the air for the first second, then only the stain below is left
function paintSpurt(ctx, p, o) {
    const s = p.s; if (s < 0 || s > 1.1) return
    ctx.fillStyle = lifeRgb(lifeMix([158, 24, 18], o.dark, 0.35 * o.dim))
    for (let i = 0; i < 26; i++) { const vx = p.dir * (30 + 150 * ((i * 0.618) % 1)), vy = 40 + 150 * ((i * 0.377) % 1), q = s - 0.012 * (i % 7), u = p.up + vy * q - 260 * q * q; if (q < 0 || u < 0) continue
        const x = (p.x + vx * q) * o.k, y = o.ground(x) - u * o.k, r = (1.2 + 1.7 * ((i * 0.77) % 1)) * o.k; ctx.beginPath(); oval(ctx, x, y, r * 1.5, r, Math.atan2(520 * q - vy, vx), 0, 6.3); ctx.fill() }
}
// a sabre in the hand of the rider p.on: swing 0 = raised, 1 = the blow has landed
function paintSabre(ctx, p, o) {
    const r = p.on; if (r.hide || p.hide || !p.out) return; const d = r.dir, ang = s => 2.1 - 2.5 * s, X = (r.x + d * 13) * o.k, Y = o.ground(r.x * o.k) - 90 * o.k, at = (a, l) => [X + d * Math.cos(a) * l * p.out * o.k, Y - Math.sin(a) * l * p.out * o.k]
    if (p.swing > 0.05 && p.swing < 0.98) { ctx.strokeStyle = lifeRgb(SABRE, 0.3); ctx.lineWidth = 7 * o.k; ctx.beginPath(); for (let i = 0; i <= 8; i++) { const q = at(ang(Math.max(0, p.swing - 0.4 + i * 0.05)), 32); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]) } ctx.stroke() }
    const a = ang(p.swing), h = at(a, 2), m = at(a - 0.1, 22), e = at(a + 0.12, 40); ctx.strokeStyle = lifeRgb(tint(o, SABRE)); ctx.lineCap = "round"; ctx.lineWidth = 2.2 * o.k; ctx.beginPath(); ctx.moveTo(h[0], h[1]); ctx.quadraticCurveTo(m[0], m[1], e[0], e[1]); ctx.stroke()
    stroke(ctx, (u, v) => [X + u * o.k, Y - v * o.k], [[-7 * d, 2], [2 * d, 1]], 4 * o.k, lifeMix(tint(o, [60, 44, 40]), o.dark, 0.2))
}
const RAIDER = { robe: [58, 40, 36], scarf: [112, 34, 26], veil: true }, WHITE = { robe: [214, 200, 176], scarf: [150, 48, 34] }
// a rider thrown from the saddle: s seconds after the blow
function thrown(b, s, dt) { b.hide = s < 0; if (s < 0) return; b.x += b.dir * b.push * Math.exp(-3 * s) * dt; b.lift = 46 * Math.max(0, 1 - s * s * 3.2); b.go = 0; b.all = { lie: lifeStep(s, 0, 0.55) } }
function stain(b, s, from, size) { b.k = size * (0.25 * lifeStep(s, 0.3, 0.8) + 0.75 * lifeStep(s, from, from + 9)); }
const CRUDE = [
    { id: "successful_hunt", name: "The hunt succeeds", text: "The last of the line is too slow. The dogs take it, the falconer lifts it onto the saddle.", rare: true, zoom: 1.55, long: 42,
      start: W => { const l = newActor(group("l", [beast(0, "gazelle")]), W * 0.5 - 190, 1, { quick: 3 }); return [prop(paintBlood, 0, { k: 0 }), newActor(group("g", byId("gazelles").units.slice(0, 5)), W * 0.5 + 60, 1, { quick: 3 }), l,
          newActor(group("dogs", [beast(0, "dog"), beast(52, "dog")]), W * 0.5 - 590, 1, { v: PACE * 5 }), newActor(group("f", [beast(0, "grey", seated({ robe: INDIGO, scarf: CREAM, falcon: true }))]), W * 0.5 - 860, 1, { v: PACE * 4 }),
          newActor(group("f2", [beast(0, "grey", c => { seated({ robe: INDIGO, scarf: CREAM, falcon: true })(c); const g = tint(c.o, [200, 148, 94]), l = tint(c.o, [150, 104, 66]); stroke(c.ctx, c.P, [[-27, 46], [-24, 27]], 2.4 * c.k, l); stroke(c.ctx, c.P, [[-31, 48], [-31, 29]], 2.4 * c.k, l); c.ctx.fillStyle = lifeRgb(g); lifePath(c.ctx, c.P, [[-14, 72], [-20, 79, -32, 76, -34, 62], [-35, 52, -32, 44, -27, 42], [-23, 48, -22, 58, -14, 66]]); c.ctx.fillStyle = lifeRgb(tint(c.o, [140, 22, 18])); lifePath(c.ctx, c.P, [[-30, 66], [-26, 67, -25, 60, -27, 50], [-30, 49, -33, 58, -30, 66]]) })]), 0, 1, { hide: true }),
          prop(paintSpurt, 0, { s: -1, up: 48, dir: 1, front: true })] },
      step: (A, t, dt) => { const [b, g, l, d, f, h, j] = A; if (d.x > l.x - 300) A.alarm = true; actor(g, A.alarm ? PACE * 6.4 : 0, dt); g.run = A.alarm ? 1 : 0
          if (A.hit === undefined && d.x > l.x - 40) A.hit = t; const s = A.hit === undefined ? -1 : t - A.hit, gone = s > 14
          actor(l, s >= 0 ? 0 : A.alarm ? PACE * 3.1 : 0, dt); l.run = s < 0 && A.alarm ? 1 : 0; l.all = { sit: lifeStep(s, 0, 0.45), neck: 0.5 * lifeStep(s, 0.1, 0.8) }; l.hide = gone
          j.s = s; j.x = l.x + 18; if (s < 1.5) b.x = l.x + 8; stain(b, s, 0.6, 1.5)
          actor(d, s < 0 ? PACE * 5.2 : gone ? PACE * 1.5 : d.x < l.x - 44 ? PACE : 0, dt); d.run = s < 0 ? 1 : 0; d.pose = i => ({ neck: s > 0.3 && s < 9 ? 0.45 * lifeStep(s, 0.3 + i * 0.5, 1 + i * 0.5) * (1 - lifeStep(s, 7, 8.5)) * (0.9 + 0.1 * Math.sin(s * 9 + i)) : 0, sit: 0.9 * lifeStep(s, 9, 10.5) * (1 - lifeStep(s, 13, 14)) })
          if (!gone) { actor(f, f.x > l.x - (s > 8.5 ? 20 : 170) && s > 0 ? 0 : PACE * (s > 8.5 ? 1.1 : s > 0 ? 2.6 : 4), dt); f.run = s > 0 ? 0 : 0.7; h.x = f.x; h.walked = f.walked; h.gait = f.gait } else actor(h, PACE * 1.4, dt); f.hide = gone; h.hide = !gone } },
    { id: "ambush", name: "The ambush", text: "This time the raiders do not think again. A guard falls, then one of them.", rare: true, zoom: 1.4, long: 46,
      start: W => { const c = W * 0.5, P = (x, dir, more) => newActor(group("r", [beast(0, "horse", seated(RAIDER))]), x, dir, Object.assign({ v: PACE * 5, quick: 3 }, more)), a = P(c + 560, -1), b = P(c + 830, -1)
          return [prop(paintBlood, 0, { k: 0 }), prop(paintBlood, 0, { k: 0 }), newActor(group("m", byId("merchants").units.slice(0, 3)), c - 330, 1, { v: PACE }), newActor(group("g1", [person(0, man(INDIGO, CREAM, { spear: true, shield: CLAY }))]), c - 170, 1, { v: PACE, quick: 4 }), newActor(group("g2", [person(0, man(INDIGO, RUST, { spear: true, shield: CLAY }))]), c - 262, 1, { v: PACE, quick: 4 }),
              a, b, newActor(group("h", [beast(0, "horse", () => {})]), 0, 1, { hide: true, quick: 3 }), newActor(group("z", [person(0, man(RAIDER.robe, RAIDER.scarf))]), 0, -1, { hide: true, push: 60 }),
              prop(paintSabre, 0, { on: a, swing: 0, out: 0, front: true }), prop(paintSabre, 0, { on: b, swing: 0, out: 0, front: true }), prop(paintSpurt, 0, { s: -1, up: 56, dir: -1, front: true }), prop(paintSpurt, 0, { s: -1, up: 84, dir: 1, front: true })] },
      step: (A, t, dt) => { const [b1, b2, m, g, q, r, e, h, z, s1, s2, j1, j2] = A
          const near = r.x < g.x + 480; if (A.hit === undefined && r.x < g.x + 46) { A.hit = t; b1.x = g.x + 30; j1.x = g.x } const s = A.hit === undefined ? -1 : t - A.hit
          if (A.kill === undefined && s > 4 && e.x < q.x + 74) { A.kill = t; h.x = z.x = e.x; h.dir = -1; h.v = 0; h.walked = e.walked; h.gait = e.gait; z.x += 10; j2.x = e.x; b2.x = e.x - 28 } const w = A.kill === undefined ? -1 : t - A.kill, over = w > 11
          actor(m, near && !over || s >= 0 && !over ? 0 : PACE, dt); actor(g, near || s >= 0 ? 0 : PACE, dt); g.all = { lie: lifeStep(s, 0.1, 0.8) }; if (s >= 0) g.dir = 1
          if (s < 0) actor(q, near ? 0 : PACE, dt); else if (w < 0) actor(q, q.x < g.x + 92 ? PACE * 3 : 0, dt); else actor(q, over && w > 12 ? PACE : 0, dt)
          q.all = over ? {} : { bow: 0.5 * lifeStep(w, 4, 6) * (1 - lifeStep(w, 9, 10.5)) }; if (w > 3.5 && w < 10.5) q.dir = -1; else if (w >= 10.5) q.dir = 1
          s1.swing = lifeStep(s, -0.01, 0.22) * (1 - lifeStep(s, 1, 1.6)); if (s < 0) { actor(r, PACE * 5, dt); r.run = 0.9; s1.swing = r.x < g.x + 70 ? 0.4 * lifeStep(g.x + 70 - r.x, 0, 24) : 0 } else { r.dir = 1; if (!r.turned) { r.turned = true; r.v = 30 } const far = r.x > g.x + 430; r.run = w > 0.8 ? 1 : far ? 0 : 0.6; actor(r, w > 0.8 ? PACE * 6 : far ? 0 : PACE * 3.6, dt) }
          const go = s > 3.6; if (w < 0) { actor(e, s < 0 ? (e.x > g.x + 520 ? PACE * 4.5 : 0) : go ? PACE * 5.4 : 0, dt); e.run = e.v > 60 ? 0.9 : 0 } e.hide = w >= 0; h.hide = w < 0; if (w >= 0) { if (w > 0.4) h.dir = 1; actor(h, w > 0.5 ? PACE * 6.4 : 0, dt); h.run = w > 0.5 ? 1 : 0; h.all = { neck: 0 } }
          s1.out = s < 0 ? lifeStep(900 - r.x + g.x, 0, 200) : 1 - lifeStep(s, 2, 3); s2.out = lifeStep(700 - e.x + q.x, 0, 200)
          s2.swing = 0; z.dir = -1; thrown(z, w, dt); j1.s = s; j2.s = w; stain(b1, s, 0.8, 1.7); stain(b2, w, 0.8, 1.6) } },
    { id: "duel", name: "The duel", text: "Two riders, a single pass. The horse comes back to look for its rider.", rare: true, zoom: 1.5, long: 38,
      start: W => { const c = W * 0.5, a = newActor(group("a", [beast(0, "grey", seated(WHITE))]), c - 640, 1, { v: PACE * 5.5, quick: 2 }), b = newActor(group("b", [beast(0, "horse", seated(RAIDER))]), c + 640, -1, { v: PACE * 5.5, quick: 2 })
          return [prop(paintBlood, 0, { k: 0 }), { prop: "vulture", x: c - 60, hide: true }, b, newActor(group("h", [beast(0, "horse", () => {})]), 0, -1, { hide: true, quick: 1.4 }), newActor(group("z", [person(0, man(RAIDER.robe, RAIDER.scarf))]), 0, -1, { hide: true, push: 210 }), a, prop(paintSabre, 0, { on: a, swing: 0, out: 0, front: true }), prop(paintSabre, 0, { on: b, swing: 0, out: 0, front: true }), prop(paintSpurt, 0, { s: -1, up: 88, dir: -1, front: true })] },
      step: (A, t, dt) => { const [bl, vu, b, h, z, a, s1, s2, j] = A
          if (A.hit === undefined && b.x < a.x + 34) { A.hit = t; h.x = b.x; h.v = b.v; h.walked = b.walked; h.gait = b.gait; h.run = 0.9; h.r = b.r; z.x = b.x; j.x = b.x } const s = A.hit === undefined ? -1 : t - A.hit
          actor(a, s < 0 ? PACE * 5.5 : s < 1 ? PACE * 4 : s < 8 ? 0 : PACE * (s < 14 ? 1 : 1.5), dt); a.run = s < 1 ? 0.9 : 0; if (s > 4.5 && s < 8) a.dir = -1; else a.dir = 1; if (s < 0) { actor(b, PACE * 5.5, dt); b.run = 0.9 } b.hide = s >= 0; h.hide = s < 0
          if (s >= 0) { if (s < 4.5) { actor(h, s < 1.6 ? PACE * 5 : 0, dt); h.run = s < 1.6 ? 0.9 : 0 } else if (s > 32) { h.dir = -1; actor(h, s > 32.7 ? PACE : 0, dt) } else { h.run = 0; walkTo(h, z.x - 138, PACE * 1.1, dt); if (Math.abs(h.x - z.x + 138) < 25) h.dir = 1 } h.all = { neck: 0.5 * lifeStep(s, 13, 15) * (1 - lifeStep(s, 30, 31.5)) * (0.94 + 0.06 * Math.sin(t * 1.3)) } }
          const near = lifeStep(120 - (b.x - a.x), 0, 90); s1.swing = s < 0 ? near * 0.5 : Math.min(1, 0.5 + s * 4); s2.swing = near * 0.3; s1.out = lifeStep(900 - b.x + a.x, 0, 200) * (1 - lifeStep(s, 3.4, 4.2)); s2.out = s1.out
          thrown(z, s, dt); if (s < 1.2) bl.x = z.x - 40; j.s = s; stain(bl, s, 1, 1.9); circle(A, vu, s, 14) } }
]

// Qt's own ellipse() takes a box and no rotation
function oval(ctx, x, y, rx, ry, a) { ctx.save(); ctx.translate(x, y); if (a) ctx.rotate(a); ctx.scale(Math.max(0.001, rx), Math.max(0.001, ry)); ctx.moveTo(1, 0); ctx.arc(0, 0, 1, 0, 6.2832); ctx.restore() }
// what Scene.qml may use: constants of a library are not visible from outside
// open: the wings, 0 folded, 1 straight up as it lands or takes off
function paintWader(ctx, x, y, k, dir, o, down, seed, open) {
    const P = (u, v) => [x + dir * u * k, y - v * k], W = lifeMix([244, 236, 220], o.dark, 0.1 + 0.4 * (o.dim || 0)), B = lifeMix([40, 32, 34], o.dark, 0.3), R = [186, 74, 44], fill = (c, p) => { ctx.fillStyle = lifeRgb(c); lifePath(ctx, P, p) }, m = (a, b) => a + (b - a) * down
    const wing = (u, c, d) => { const h = 50 * open; fill(c, [[u - 9, 33], [u - 16, 33 + h * 0.5, u - 14, 33 + h * 0.8, u - 9, 33 + h], [u + 2, 33 + h * 0.8, u + 8, 33 + h * 0.4, u + 7, 34]]); fill(d, [[u - 14, 33 + h * 0.55], [u - 15, 33 + h * 0.8, u - 12, 33 + h * 0.95, u - 9, 33 + h], [u - 4, 33 + h * 0.9, u - 1, 33 + h * 0.78, u + 1, 33 + h * 0.66], [u - 4, 33 + h * 0.66, u - 9, 33 + h * 0.62, u - 14, 33 + h * 0.55]]) }
    if (open > 0.03) wing(4, lifeMix(W, o.dark, 0.3), B)
    stroke(ctx, P, [[-1, 26], [1, 14], [-1, 0]], 2 * k, R); stroke(ctx, P, seed % 2 ? [[1, 26], [6, 17], [2, 14]] : [[2, 26], [4, 13], [3, 0]], 2 * k, R)
    const n = [[9, 34], [m(17, 21), m(42, 27)], [m(13, 25), m(50, 18)], [m(17, 27), m(57, 11)]]; stroke(ctx, P, [n[3], [m(31, 29), m(54, -1)]], 2.4 * k, R)
    ctx.strokeStyle = lifeRgb(W); ctx.lineWidth = 4 * k; ctx.lineCap = "round"; ctx.beginPath(); soft(ctx, P, n, true); ctx.stroke(); disc(ctx, P, n[3][0], n[3][1], 3.4 * k, W)
    fill(W, [[-13, 30], [-8, 39, 6, 41, 12, 35], [11, 27, 2, 23, -5, 25], [-9, 26, -12, 28, -13, 30]]); if (open > 0.03) wing(-1, W, B); if (open < 0.6) fill(B, [[-21, 25], [-14, 33, -4, 36, 2, 33], [-2, 28, -10, 26, -21, 25]])
}
// insects, seen from very near
function paintBug(ctx, x, y, k, o, kind, f) {      // f: which of its four poses
    const dim = 0.6 * (o.dim || 0), g = [0, 1, 0, -1][f] * 1.6, shade = (c, m) => lifeMix(c, o.dark, Math.min(1, m + dim)); ctx.save(); ctx.translate(x, y); const P = (u, v) => [u * k, -v * k], D = shade([34, 24, 26], 0.3), S = shade([60, 66, 84], 0), fill = (c, p) => { ctx.fillStyle = lifeRgb(c); lifePath(ctx, P, p) }
    if (kind !== "ball" && !(kind === "hopper" && f > 1)) { ctx.fillStyle = "rgba(40,20,16,.22)"; ctx.beginPath(); oval(ctx, 0, 1.2 * k, (kind === "ants" ? 3.4 : 13) * k, (kind === "ants" ? 0.8 : 1.8) * k); ctx.fill() }
    if (kind === "scarab") { for (const [u, d, s] of [[-6, -5, 1], [0, 2, -1], [5, 6, 1]]) stroke(ctx, P, [[u, 4], [u + d * 0.7, 4], [u + d + g * s, 0]], 1.5 * k, D); fill(D, [[-9, 3], [-10, 10, -2, 13, 3, 12], [9, 11, 11, 7, 11, 4], [6, 1.5, -6, 1.5, -9, 3]]); fill(S, [[-7, 7], [-5, 11, 0, 12, 3, 11.4], [0, 9.6, -4, 9, -7, 7]]); stroke(ctx, P, [[4, 11.6], [5, 3]], 1 * k, [16, 12, 14]); stroke(ctx, P, [[10, 6], [13, 9]], 1.6 * k, D) }
    if (kind === "ball") { disc(ctx, P, 0, 10.5, 10.5 * k, shade([124, 84, 54], 0.2)); for (const [u, v, r] of [[-4, 14, 3], [4, 7, 3.4], [3, 15, 1.8], [-4, 6, 2]]) disc(ctx, P, u, v, r * k, shade([98, 64, 42], 0.2)) }
    if (kind === "scorpion") { const C = shade([150, 96, 48], 0.25), d = lifeMix(C, o.dark, 0.4); for (const u of [-5, -1, 3, 7]) stroke(ctx, P, [[u, 4], [u + (u - 1) * 0.5, 7], [u + (u - 1) * 0.9 + g * (u % 4 === 3 ? 1 : -1), 0]], 1.5 * k, d); fill(C, [[-9, 3], [-8, 8, 4, 9, 10, 6], [11, 4, 6, 2, 0, 2], [-4, 2, -7, 2, -9, 3]]); limb(ctx, P, [[-7, 5], [-22, 8], [-19, 21], [-8, 22]], 4.6, 2.6, k, C); fill(d, [[-10, 24], [-7, 24, -3, 21, -2, 17], [-5, 19, -8, 20, -10, 21]]); stroke(ctx, P, [[9, 5], [16, 9], [20, 6]], 2 * k, C); fill(C, [[19, 8], [23, 11, 28, 8, 28, 5], [24, 6], [27, 3], [23, 2, 19, 4, 19, 8]]) }
    if (kind === "ants") { for (const u of [-1.5, 0, 1.5]) stroke(ctx, P, [[u, 1.5], [u * 2.2 + g * (u ? 0.5 : -0.5), 0]], 0.7 * k, D); for (const [u, r] of [[-2.6, 1.7], [0, 1.1], [2.2, 1.3]]) disc(ctx, P, u, 2, r * k, D) }
    if (kind === "hopper") { const C = shade([128, 132, 66], 0.2), d = lifeMix(C, o.dark, 0.4); fill(C, [[-13, 5], [-6, 8, 5, 9, 9, 7], [11, 5, 9, 2, 5, 2], [-2, 2, -8, 3, -13, 5]]); stroke(ctx, P, f > 1 ? [[0, 5], [-10, 3], [-23, 0]] : [[0, 5], [-7, 14], [-11, 0]], 2 * k, d); stroke(ctx, P, f > 1 ? [[4, 3], [0, 0]] : [[4, 3], [6, 0]], 1.4 * k, d); if (f > 1) fill(shade([196, 176, 120], 0.1), [[4, 8], [0, 20, -10, 24, -18, 20], [-10, 14, -4, 10, 4, 8]]); stroke(ctx, P, [[9, 7], [15, 12]], 0.9 * k, d) }
    ctx.restore()
}
function glowAt(ctx, x, y, r, c, a) { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, "rgba(" + c + "," + a + ")"); g.addColorStop(0.35, "rgba(" + c + "," + a * 0.35 + ")"); g.addColorStop(1, "rgba(" + c + ",0)"); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, 2 * r, 2 * r) }
// the great worm, t seconds after the first tremor: the head runs along an arch out of the sand and back into it, the rings follow. x, y: where it comes out
function paintWorm(ctx, x, y, o, k, t) {
    const c = lifeMix(tint(o, [150, 112, 88]), o.haze, 0.42), d = lifeMix(c, o.dark, 0.4), l = lifeMix(c, o.light, 0.35), sand = lifeMix(o.sand, o.light, 0.25), END = 330, puff = (u, v, r, a) => { const q = [x + u * k, y - v * k], g = ctx.createRadialGradient(q[0], q[1], 0, q[0], q[1], r * k), n = sand.map(Math.round).join(); g.addColorStop(0, "rgba(" + n + "," + a + ")"); g.addColorStop(1, "rgba(" + n + ",0)"); ctx.fillStyle = g; ctx.fillRect(q[0] - r * k, q[1] - r * k, 2 * r * k, 2 * r * k) }
    const s = Math.max(0, t - 3.5), h = s < 5 ? 0.62 * lifeStep(s, -1.5, 5) - 0.13 : s < 7 ? 0.49 + 0.012 * Math.sin((s - 5) * 2.2) * Math.min(1, (7 - s) * 2) : 0.49 + 1.5 * Math.pow((s - 7) / 7, 1.5), LEN = 1.05
    const B = q => { const a = Math.PI * q; return [END / 2 * (1 - Math.cos(a)), 262 * Math.sin(a) - 26] }, N = 56, from = Math.max(-0.12, h - LEN), to = Math.min(1.12, h)
    const R = q => 41 * Math.min(1, 0.3 + (q - (h - LEN)) * 2.2) * (1 + 0.1 * Math.max(0, 1 - (h - q) * 14))
    const at = q => { const a = B(q), b = B(q + 0.004), n = Math.atan2(b[1] - a[1], b[0] - a[0]); return [a[0], a[1], n] }, side = (q, w) => { const [u, v, n] = at(q), r = R(q) * w; return [x + (u - Math.sin(n) * r) * k, y - (v + Math.cos(n) * r) * k] }
    if (s > 0 && to > from) {
        const body = (a, b, col) => { ctx.fillStyle = lifeRgb(col); ctx.beginPath(); for (let i = 0; i <= N; i++) { const p = side(from + (to - from) * i / N, b); if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]) } for (let i = N; i >= 0; i--) { const p = side(from + (to - from) * i / N, a); ctx.lineTo(p[0], p[1]) } ctx.closePath(); ctx.fill() }
        body(-1, 1, c); body(-1, -0.25, d); body(0.72, 1, l)
        ctx.strokeStyle = lifeRgb(d); ctx.lineWidth = 2.2 * k; for (let i = 1; i < 26; i++) { const q = h - i * 0.04; if (q < from || q > to) continue; const a = side(q, 0.98), b = side(q, -0.98), m = side(q + 0.022, 0); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(m[0], m[1], b[0], b[1]); ctx.stroke() }
        if (h < 1.1) { const [u, v, n] = at(h), r = R(h) * k; ctx.save(); ctx.translate(x + u * k, y - v * k); ctx.rotate(-n); ctx.fillStyle = lifeRgb(l); ctx.beginPath(); oval(ctx, 0, 0, r * 0.42, r * 1.04); ctx.fill(); ctx.fillStyle = lifeRgb(lifeMix(o.dark, [70, 24, 16], 0.4)); ctx.beginPath(); oval(ctx, r * 0.04, 0, r * 0.33, r * 0.88); ctx.fill()
            ctx.strokeStyle = lifeRgb(lifeMix(l, o.dark, 0.15)); ctx.lineWidth = 1.5 * k; for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283; ctx.beginPath(); ctx.moveTo(r * 0.04 + Math.cos(a) * r * 0.32, Math.sin(a) * r * 0.86); ctx.lineTo(r * 0.04 + Math.cos(a) * r * 0.17, Math.sin(a) * r * 0.46); ctx.stroke() } ctx.restore()
            for (let i = 0; i < 12; i++) { const f = (t * 0.7 + i * 0.29) % 1, p = B(h - 0.02 - i * 0.03); if (p[1] > 30) stroke(ctx, (a, b) => [x + a * k, y - b * k], [[p[0] + 30 * Math.sin(i * 5), p[1] - 30 - 190 * f * f], [p[0] + 30 * Math.sin(i * 5), p[1] - 36 - 200 * f * f - 12 * f]], 1.8 * k, sand) } }
    }
    // the swelling before, the dust while it comes out and where it goes in again
    const swell = lifeStep(t, 0, 3) * (1 - lifeStep(t, 15, 20)), dip = lifeStep(h, 0.86, 1) * (1 - lifeStep(t, 17, 21))
    for (let i = 0; i < 18; i++) { const f = (t * 0.33 + i * 0.618) % 1, a = Math.sin(f * Math.PI) * 0.5; puff(-70 + 140 * ((i * 0.377) % 1) - 25 * f, -8 + 58 * f * (0.4 + (i * 0.29) % 1), 22 + 34 * f, a * swell); if (dip > 0) puff(END - 70 + 140 * ((i * 0.377) % 1) + 25 * f, -8 + 80 * f * (0.4 + (i * 0.29) % 1), 24 + 40 * f, a * dip) }
}
// flying machines; night: 0-1; f: which beat of the wings
function paintShip(ctx, x, y, k, o, night, kind, f) {
    const P = (u, v) => [x + u * k, y - v * k], hull = lifeMix(lifeMix([170, 160, 148], o.haze, kind === "carrier" ? 0.55 : 0.2), [16, 14, 22], 0.78 * night), dk = lifeMix(hull, [18, 14, 20], 0.45), lt = lifeMix(hull, [255, 240, 214], 0.35 * (1 - night)), fill = (c, p) => { ctx.fillStyle = lifeRgb(c); lifePath(ctx, P, p) }, on = (u, v, r, c) => { const q = P(u, v); glowAt(ctx, q[0], q[1], r * 5 * k, c, 0.15 + 0.6 * night); disc(ctx, P, u, v, r * k, c.split(",").map(Number)) }
    if (kind === "scout") {      // twin booms, a glass nose, a blue-white tail of fire
        const e = P(-46, 1); ctx.save(); ctx.translate(e[0], e[1]); ctx.scale(4.2, 1); glowAt(ctx, 0, 0, (10 + 7 * night) * k, "150,206,255", 0.5 + 0.4 * night); ctx.restore()
        fill(dk, [[-40, 6], [-30, 20], [-14, 24], [6, 8]]); fill(hull, [[-46, -4], [-46, 7], [-20, 11, 10, 12, 30, 6], [42, 3, 50, 0, 54, -2], [40, -6, 0, -9, -46, -4]]); fill(lt, [[-44, 6], [-20, 10.5, 10, 11.5, 30, 6], [10, 7.5, -20, 7, -44, 3]])
        fill(lifeMix([70, 110, 130], [255, 206, 130], night), [[18, 8.6], [26, 9.4, 34, 6, 40, 3], [32, 2.4, 24, 3, 18, 8.6]]); fill(dk, [[-34, -3], [-46, -16], [-22, -14], [8, -6]]); on(-14, 23, 1.6, "120,255,150")
    } else if (kind === "carrier") {      // long, far and slow: rows of windows
        for (const v of [4, -4]) { const e = P(-150, v); ctx.save(); ctx.translate(e[0], e[1]); ctx.scale(3, 1); glowAt(ctx, 0, 0, 13 * k, "255,176,96", 0.35 + 0.45 * night); ctx.restore() }
        const win = (u, v) => disc(ctx, P, u, v, 1.2 * k, lifeMix(dk, [255, 214, 150], 0.25 + 0.75 * night)), box = (u, v, w, h, c) => fill(c, [[u, v], [u, v + h], [u + w, v + h], [u + w, v]])
        box(-128, -3, 236, 6, dk); fill(hull, [[-150, -15], [-150, 15], [-126, 19], [-108, 12], [-108, -12], [-126, -19]]); fill(dk, [[-150, -15], [-150, -2], [-108, -2], [-108, -12], [-126, -19]])      // a spine, engines behind
        for (let i = 0; i < 6; i++) { const u = -98 + i * 27, h = [17, 17, 12, 17, 17, 12][i], c = i === 2 ? lifeMix(hull, [168, 74, 48], 0.5 * (1 - night)) : hull; box(u, 2, 23, h, c); box(u, -2 - h, 23, h, lifeMix(c, dk, 0.6)); stroke(ctx, P, [[u + 11.5, 3], [u + 11.5, h + 1]], 1.2 * k, dk) }      // what it carries
        fill(hull, [[68, -14], [68, 15], [84, 20], [104, 19], [122, 8], [132, -2], [118, -11], [90, -16]]); fill(dk, [[68, -14], [68, -2], [132, -2], [118, -11], [90, -16]]); fill(hull, [[86, 19], [90, 31], [101, 31], [104, 19]]); stroke(ctx, P, [[95, 31], [95, 43]], 1.4 * k, dk)
        for (let i = 0; i < 6; i++) win(76 + i * 7, 9); for (let i = 0; i < 5; i++) win(76 + i * 7, 3); for (let i = 0; i < 3; i++) win(92 + i * 4, 26); on(-126, 20, 1.6, "120,255,150"); on(130, -2, 1.8, "255,255,255")
    } else {      // the insect-winged flyer of the deep desert
        ctx.save(); for (const [a0, s] of [[0.5, 1], [0.2, 0.8], [-0.12, 0.6], [2.7, 0.9], [2.95, 0.7]]) { const a = a0 + [0, 0.13, 0, -0.13][f] * (a0 > 1.6 ? -1 : 1); ctx.fillStyle = lifeRgb(dk, 0.5 * s); lifePath(ctx, P, [[2, 7], [40 * Math.cos(a), 7 + 34 * Math.sin(a) + 4, 62 * Math.cos(a), 7 + 62 * Math.sin(a) + 3, 74 * Math.cos(a), 7 + 74 * Math.sin(a)], [60 * Math.cos(a), 7 + 60 * Math.sin(a) - 4, 34 * Math.cos(a), 7 + 34 * Math.sin(a) - 5, 2, 7]]) } ctx.restore()
        fill(hull, [[-52, 4], [-30, 4, -20, 8, -8, 10], [6, 13, 20, 11, 28, 3], [30, -2, 22, -8, 10, -9], [-10, -9, -24, -2, -52, 1]]); fill(lifeMix([60, 90, 104], [255, 206, 130], night), [[14, 9.6], [22, 8.6, 27, 4, 28, 0], [22, 0, 16, 2, 14, 9.6]]);
        stroke(ctx, P, [[4, -8], [8, -16], [16, -16]], 2 * k, dk); stroke(ctx, P, [[-6, -8], [-6, -16], [2, -16]], 2 * k, dk); on(26, -5, 1.6, "255,240,200")
    }
}
// the visitors
function paintSaucer(ctx, x, y, k, f) {
    const P = (u, v) => [x + u * k, y - v * k], fill = (c, p) => { ctx.fillStyle = lifeRgb(c); lifePath(ctx, P, p) }
    glowAt(ctx, x, y, 115 * k, "150,240,200", 0.22); fill([78, 128, 122], [[-28, 10], [-26, 34, 26, 34, 28, 10]]); fill([150, 214, 196], [[-20, 16], [-18, 29, -6, 31, 0, 31], [-8, 27, -14, 22, -16, 14]]); disc(ctx, P, 6, 17, 5.4 * k, [24, 34, 36]); stroke(ctx, P, [[6, 12], [6, 8]], 3 * k, [24, 34, 36])
    fill([44, 42, 54], [[-84, 2], [-60, 14, -30, 15, 0, 15], [30, 15, 60, 14, 84, 2], [60, -9, 30, -12, 0, -12], [-30, -12, -60, -9, -84, 2]]); fill([92, 94, 108], [[-84, 2], [-60, 14, -30, 15, 0, 15], [30, 15, 60, 14, 84, 2], [50, 7, -50, 7, -84, 2]])
    // it turns on its own axis: the seams and the lamps go round the rim. f, from 0 to 1: as far as the next lamp of the same colour
    for (let i = 0; i < 14; i++) { const a = (i + 2 * f) / 7 * Math.PI, c = Math.cos(a), n = Math.sin(a); if (n < 0.05) continue; if (i % 2) stroke(ctx, P, [[34 * c, 14.5 - 3 * n], [66 * c, 7 - 4 * n]], 1.2 * k, [70, 70, 84])
        const q = i % 2 ? "255,196,110" : "150,255,206", p = P(78 * c, 2 - 5 * n); glowAt(ctx, p[0], p[1], (6 + 6 * n) * k, q, 0.7); disc(ctx, P, 78 * c, 2 - 5 * n, (1.2 + 1.5 * n) * k, q.split(",").map(Number)) }
}
function paintBeam(ctx, x, y, k, tall) {
    const P = (u, v) => [x + u * k, y + v * k], b = ctx.createLinearGradient(0, y, 0, y + tall * k); b.addColorStop(0, "rgba(190,255,214,.55)"); b.addColorStop(1, "rgba(190,255,214,.12)"); ctx.fillStyle = b; lifePath(ctx, P, [[-22, 0], [22, 0], [74, tall], [40, tall + 7, -40, tall + 7, -74, tall]])
    ctx.save(); const q = P(0, tall); ctx.translate(q[0], q[1]); ctx.scale(1, 0.16); glowAt(ctx, 0, 0, 120 * k, "190,255,214", 0.5); ctx.restore()
}
// the same medjay on another day: no hood, a shaved head and a short beard, bare chest and leather, a badge, the curved sword at his side
function paintWarden(ctx, x, o, walked, e, seed) {
    const g = guest(ctx, x, o, walked, e, seed), S = tint(o, [118, 74, 50]), s2 = lifeMix(S, o.dark, 0.4), W = tint(o, SALT), w2 = lifeMix(W, o.dark, 0.26), L = tint(o, [104, 68, 44]), gold = tint(o, [206, 150, 66]), { fill, sw, blow } = g
    g.arm(-9 - 5 * sw, 41, 5, s2, -3)
    g.legs(S, o.dark, 8.5, 5.5)
    fill(w2, [[-5, 48], [-10, 38, -12 + blow, 28, -13 + blow * 1.6, 19], [-5, 17, 0, 19, 3, 22], [4, 34, 4, 42, 4, 48]])
    fill(S, [[-7.5, 66], [-8.5, 57, -6.5, 49, -6, 43], [6.5, 43], [7, 51, 9.5, 58, 7.5, 66], [3, 70, -3, 70, -7.5, 66]])
    fill(W, [[-6.5, 48], [-8.5, 40, -9, 31, -9 + blow * 0.5, 24], [-2, 22, 5, 22, 11 + sw, 24], [10, 34, 8.5, 42, 7, 48]])
    fill(tint(o, e.sash), [[-7.4, 50], [-3, 47.5, 4, 47.5, 7.8, 49.5], [8, 45.5], [4, 43.5, -3, 43.5, -7.6, 46]]); fill(tint(o, e.sash), [[1, 46], [6, 46], [8 + sw, 22], [3 + sw, 23]])
    ctx.strokeStyle = lifeRgb(gold); ctx.lineWidth = 3 * g.k; ctx.beginPath(); soft(ctx, g.P, [[-6, 46], [-11, 38], [-9, 31], [-14, 26], [-19, 29]], true); ctx.stroke()      // the sword: straight, then a sickle
    g.dot(-11, 57, 13, L); g.dot(-11, 57, 10, tint(o, RUST)); g.dot(-11, 57, 3.4, gold)
    g.line([[6.5, 66], [-6, 50]], 3, L); g.line([[-6, 66], [7, 52]], 2.6, L); g.dot(1.4, 59, 3.4, gold)
    fill(S, [[-3.5, 66], [-3.5, 73, -6, 78, -4.5, 83], [-2, 88, 5, 88.5, 8, 84], [9.5, 81, 9, 77, 8, 74], [5, 70, 3.5, 70, 3.5, 66]])
    fill(lifeMix(s2, o.dark, 0.55), [[-0.5, 78], [2, 75, 5, 77, 8.8, 77.5], [9.5, 73, 7, 69.5, 4, 69.5], [1, 70, -0.5, 73, -0.5, 78]])      // the beard
    g.arm(21, 48, 5.2, S, 1); g.line([[16, 51], [20.5, 48.4]], 5.6, L); if (o.reach) g.arm(18, 34, 5, S, 1)
    ctx.strokeStyle = lifeRgb(L); ctx.lineWidth = 2.8 * g.k; ctx.beginPath(); soft(ctx, g.P, [[17, 74], [27, 65], [22, 48], [27, 30], [17, 20]], true); ctx.stroke(); g.line([[17, 74], [17, 20]], 1.3, o.dark)
}
// ---- the pilot: he pulls and grumbles, stops, goes back, kicks, shouts, gets his breath back, and pulls again ----
// o.pull 0-1: bent over the cords; o.steps, o.stride: how far his own legs have gone, and whether they go; o.leg: the kicking leg, in radians; o.shout, o.rant (one arm in the air while he pulls), o.puff (bent, hands on his knees) 0-1
function paintPilot(ctx, x, o, walked, e) {
    const pull = o.pull || 0, stride = o.stride || 0, kick = o.leg || 0, shout = o.shout || 0, rant = o.rant || 0, puff = o.puff || 0, back = Math.max(0, -kick), fore = Math.max(0, kick), k = o.k * 0.96, y = o.ground(x), beat = Math.sin(o.t * 11), nod = Math.sin(o.t * 7.3)
    const S = tint(o, [112, 110, 66]), s2 = lifeMix(S, o.dark, 0.38), skin = tint(o, [122, 78, 54]), mix = (a, b, q) => a + (b - a) * q, G = (u, v) => [x + o.dir * u * k, y - v * k]
    // legs: the foot on the ground stays where it is while the body goes by, then the heel comes up and it swings ahead
    const L = 66, D = 0.6, ph = (o.steps || 0) / L, foot = (p, rest) => {
        p -= Math.floor(p); const a = L * D / 2 - 8 * pull, q = (p - D) / (1 - D), w = q > 0 ? q * q * (3 - 2 * q) : 0, u = q > 0 ? a - L * D * (1 - w) : a - L * p, heel = q > 0 ? 0.75 * (1 - w) - 0.2 * Math.sin(Math.PI * q) * w : 0.75 * lifeStep(p, D * 0.55, D), up = q > 0 ? 6.5 * Math.sin(Math.PI * q) : 0
        return [mix(rest, u, stride), 3.5 + (up + 8 * Math.sin(Math.max(0, heel))) * stride, -heel * stride] }      // ankle u, v; how the sole is turned
    const hip = [2 * pull * stride - 3 * fore, mix(mix(42.8, 40, stride), 34.8, pull) - mix(1.2, 2.4, pull) * Math.cos(4 * Math.PI * (ph - 0.05)) * stride], legs = [foot(ph + 0.5, -4), foot(ph, 3)]
    if (kick) { const A = kick < 0 ? 0.8 * kick : kick, B = A - 1.25 * back, w = Math.min(1, Math.abs(kick) / 0.15), f = legs[1]; f[0] = mix(f[0], hip[0] + 20 * (Math.sin(A) + Math.sin(B)), w); f[1] = mix(f[1], hip[1] - 20 * (Math.cos(A) + Math.cos(B)), w); f[2] = mix(f[2], B, w) }
    const leg = (f, col) => { const dx = f[0] - hip[0], dy = f[1] - hip[1], d = Math.min(39.9, Math.hypot(dx, dy)), a = Math.atan2(dx, -dy) + Math.acos(d / 40), K = [hip[0] + 20 * Math.sin(a), hip[1] - 20 * Math.cos(a)]
        limb(ctx, G, [hip, K], 10.5, 8.4, k, col); limb(ctx, G, [K, f], 8.4, 6, k, col); const c = Math.cos(f[2]), n = Math.sin(f[2]); stroke(ctx, G, [[f[0] - 1.5 * c, f[1] - 1.5 * n - 0.8], [f[0] + 7 * c, f[1] + 7 * n - 0.8]], 5 * k, o.dark) }
    // the trunk turns about the hips, all in one piece; the head sits on it and turns by itself
    const turned = (at, a) => (u, v) => G(at[0] + u * Math.cos(a) + v * Math.sin(a), at[1] - u * Math.sin(a) + v * Math.cos(a)), th = 0.04 + 0.62 * pull + 0.03 * pull * stride * Math.cos(4 * Math.PI * ph) + (0.26 + 0.05 * beat) * shout + 0.22 * back - 0.42 * fore + (0.62 + 0.07 * Math.sin(o.t * 5.5)) * puff - 0.1 * rant, P = turned(hip, th)
    const neck = [hip[0] + 28 * Math.sin(th), hip[1] + 28 * Math.cos(th)], H = turned(neck, 0.3 * th + 0.14 * pull + (0.1 + 0.16 * nod) * shout + (0.12 * nod - 0.25) * rant), fill = (Q, col, path) => { ctx.fillStyle = lifeRgb(col); lifePath(ctx, Q, path) }
    // arms: upper and lower angle, from hanging down; at rest, on the cord, in the air
    const free = Math.max(0, 1 - pull - shout - puff), grip = pull * (1 - rant), sw = Math.sin(2 * Math.PI * ph) * stride, hand = (a, b) => [[13 * Math.sin(a), 23 - 13 * Math.cos(a)], [13 * Math.sin(a) + 12 * Math.sin(b), 23 - 13 * Math.cos(a) - 12 * Math.cos(b)]], arm = (h, col) => { limb(ctx, P, [[0, 23], h[0]], 6.6, 5.6, k, col); limb(ctx, P, [h[0], h[1]], 5.6, 4.4, k, col); disc(ctx, P, h[1][0], h[1][1], 2.9 * k, skin) }
    const far = hand((0.15 + 0.3 * sw + 0.7 * back) * free + 0.8 * pull + (1.75 - 0.5 * beat) * shout + 0.75 * puff, (0.5 + 0.3 * sw + 0.7 * back) * free + 2.3 * pull + (2.5 - 0.75 * beat) * shout + 0.35 * puff), near = hand((0.05 - 0.35 * sw - 0.9 * fore) * free + 0.5 * grip + (2.2 + 0.6 * beat) * shout + 0.6 * puff + (1.5 + 0.35 * nod) * rant * pull, (0.35 - 0.35 * sw - 0.6 * fore) * free + 2.55 * grip + (2.8 + 0.7 * beat) * shout + 0.2 * puff + (2.3 + 0.7 * beat) * rant * pull)
    const from = [mix(far[1][0], -2, shout), mix(far[1][1], 4, shout)], hold = P(mix(from[0], -6, pull), mix(from[1], 22, pull))      // the cord: over the shoulder, in the far hand, or in the belt while he shouts
    arm(far, s2); leg(legs[0], s2); leg(legs[1], S)
    fill(P, S, [[-7, 26], [-8.8, 17, -7.4, 8, -7, -2], [-2, -5, 3, -5, 6.8, -2], [7.2, 8, 9.2, 18, 7, 26], [3, 30, -3, 30, -7, 26]])
    fill(P, s2, [[-7, 26], [-8.8, 17, -7.4, 8, -7, -2], [-3.5, -2], [-3.8, 10, -4.2, 20, -2, 28.5]]); stroke(ctx, P, [[-6.6, 4], [6.8, 4]], 2.6 * k, o.dark); stroke(ctx, P, [[4.6, 26], [6, 6]], 2.2 * k, tint(o, SALT))
    fill(H, skin, [[-3.6, -3], [-3.6, 3, -5, 7, -4.6, 15], [8, 15], [9.4, 11, 9.4, 6, 7.6, 3], [5.5, 1.4, 3.8, 1.6, 3.8, -3]]); fill(H, o.dark, [[-5.2, 9], [-5.8, 14], [-5.2, 19], [8, 19.6], [8.8, 15.2], [1, 14.4], [-1.5, 11]])
    if (pull > 0.4) { const n = far[1], a = P(n[0], n[1]), b = P(-1, 31), c = hold; ctx.strokeStyle = lifeRgb(o.dark); ctx.lineWidth = 1.8 * k; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(b[0], b[1], c[0], c[1]); ctx.stroke() }
    arm(near, S)
    return { head: hold, back: hold }
}
function pilotAhead(ctx, P, o, k) {
    const S = tint(o, [112, 110, 66]), fill = (col, path) => { ctx.fillStyle = lifeRgb(col); lifePath(ctx, P, path) }
    for (const d of [-1, 1]) { stroke(ctx, P, [[4 * d, 40], [4.6 * d, 6]], 7.6 * k, S); stroke(ctx, P, [[4.8 * d, 3], [5.6 * d, 2.4]], 6 * k, o.dark); stroke(ctx, P, [[8 * d, 63], [11.5 * d, 52], [10 * d, 42]], 5.4 * k, lifeMix(S, o.dark, 0.3)) }
    fill(S, [[-9, 66], [-8.5, 54, -7.5, 46, -8, 38], [8, 38], [7.5, 46, 8.5, 54, 9, 66], [4, 70, -4, 70, -9, 66]]); stroke(ctx, P, [[-7.4, 45], [7.4, 45]], 2.6 * k, o.dark)
    fill(tint(o, [122, 78, 54]), [[-5, 82], [-5.4, 74, -3, 70, 0, 69.5], [3, 70, 5.4, 74, 5, 82]]); fill(o.dark, [[-6, 79], [-6, 87], [6, 87], [6, 79]])
}
// the prisoner in its parachute: a long head in front, what it has for arms trailing behind. o.drag: how fast it goes; o.jolt 0-1: it has just been kicked
function paintCaptive(ctx, x, o, walked, e) {
    const k = o.k, j = o.jolt || 0, drag = o.drag === undefined ? 1 : o.drag, y = o.ground(x), bump = (1.2 * Math.sin(walked / (15 * k)) + 0.8 * Math.sin(walked / (6.3 * k))) * drag + 6 * j, P = (u, v) => [x + o.dir * (u - 5 * j) * k, y - (v + bump * Math.min(1, v / 12)) * k], fill = (col, path) => { ctx.fillStyle = lifeRgb(col); lifePath(ctx, P, path) }
    const W = tint(o, SALT), w2 = lifeMix(W, o.dark, 0.3), A = tint(o, [92, 116, 112]), a2 = lifeMix(A, o.dark, 0.42), wind = Math.sin(o.t * 2.3)
    if (drag > 0.05 || j > 0.05) kick(ctx, x - o.dir * 24 * k, o, 10, 70, 16, 17 * Math.min(1, Math.max(drag, j)))
    for (let i = 0; i < 4; i++) { const w = o.t * (3 + 16 * j) + i * 1.9, h = 2.4 + (1 + 1.4 * i % 3) + (3 + 13 * j) * Math.max(0, Math.sin(w)) * (0.25 + j), n = 1 + 3 * j; limb(ctx, P, [[-30, 8 + i * 2], [-46 - 3 * i, 4 + h * 0.8], [-62 - 6 * i, 3 + n * Math.sin(w + 1) + h * 0.5], [-78 - 9 * (i % 3) , 2.5 + h * (0.4 + j)]], 5, 2.4, k, i % 2 ? A : a2) }
    fill(w2, [[-26, 14], [-42, 13, -52, 6 + wind, -66, 5 + 2 * wind], [-72, 2, -60, 0, -50, 0], [-30, 0], [-26, 14]])
    // the head: a crest that sweeps back over the shoulders
    fill(A, [[8, 20], [6, 33 + 3 * j, 16, 43 + 6 * j, 30, 42 + 6 * j], [47, 40 + 5 * j, 62, 30, 66, 17], [65, 7, 55, 3, 45, 6], [32, 8, 20, 10, 8, 20]]); fill(a2, [[66, 17], [65, 7, 55, 3, 45, 6], [36, 7, 26, 8, 18, 13], [34, 15, 44, 19, 52, 17], [58, 15, 62, 18, 66, 17]]); stroke(ctx, P, [[45, 23], [54, 19.5]], 4.4 * k, o.dark); stroke(ctx, P, [[16, 30], [28, 32], [40, 29]], 2.4 * k, a2)
    fill(W, [[-32, 1], [-37, 11, -31, 20, -20, 22], [-10, 27, 4, 28, 14, 25], [24, 22, 30, 15, 27, 7], [26, 2, 20, 0, 12, 0], [-20, 0], [-32, 1]])
    fill(tint(o, e.stripe), [[-13, 24.5], [-7, 26.3, -4, 26.6, 0, 26.6], [4, 18, 4, 8, 1, 0], [-11, 0], [-8, 8, -9, 17, -13, 24.5]])
    fill(w2, [[-32, 1], [-36, 9, -33, 15, -29, 18], [-24, 11, -10, 7, 6, 6], [16, 6, 24, 6, 27, 6], [25, 0, 18, 0, 12, 0], [-20, 0], [-32, 1]])
    for (const u of [-20, 14]) stroke(ctx, P, [[u - 1, u < 0 ? 22 : 25], [u + 3, 12], [u + 1, 1]], 2.2 * k, o.dark)
    // three cords come together in the one he holds
    const T = P(74, 13); for (const p of [[14, 17], [25, 12], [17, 5]]) { const q = P(p[0], p[1]); ctx.strokeStyle = lifeRgb(o.dark); ctx.lineWidth = 1.6 * k; ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(T[0], T[1]); ctx.stroke() }
    return { head: T, back: T }
}
// the walk of the two. He grumbles as he pulls, and once, a third of the way across, he has had enough. FIT: how that goes, in seconds from when he stops
// go: [from, to, where he is then: 0 at his end of the cord, 1 beside it]; turn: when he looks the other way; kick: [when, how long]; shout, puff: [from, to]
const FIT = { go: [[2.6, 3.7, 1], [9.5, 10.3, 0.5], [10.9, 11.6, 1], [13.6, 15, 0]], turn: [0.8, 9.2, 10.5, 13.3], kick: [[3.9, 1], [5.1, 0.8], [11.8, 1]], shout: [[1.3, 2.7], [6, 7.3], [12.8, 13.5]], puff: [[7.4, 9.1]], end: 15 }
function haul(c) {
    const V = PACE * 1.25, F = FIT, sum = (L, f) => L.reduce((a, q) => a + f(q), 0), hold = (s, r, a, b) => lifeStep(s, a, a + r) * (1 - lifeStep(s, b - r, b))
    const swing = (s, at, d) => { const q = (s - at) / d; return q < 0 || q > 1.2 ? 0 : q < 0.45 ? -lifeStep(q, 0, 0.45) : q < 0.8 ? -1 + 2.05 * lifeStep(q, 0.45, 0.64) : 1.05 * (1 - lifeStep(q, 0.8, 1.2)) }
    return { id: c.id, long: 40, enter: A => { A[0].x = edge(A); return 0 },
        start: W => { const a = newActor(c, 0, 1, { v: V, quick: 2.6, steps: 0 }); a.me = { pull: 1, stride: 1, steps: 0 }; a.it = { drag: 1 }; a.pose = i => i ? a.it : a.me; return [a] },
        step: (A, t, dt) => { const a = A[0]; if (A.stop === undefined) { A.stop = A.left + 0.35 * (A.right - A.left); A.done = false; A.s = -1 }
            if (!A.done && a.x > A.stop) { A.s = 0; A.done = true }
            const s = A.s, busy = s >= 0, was = a.x; let off = 0, at = 0
            actor(a, busy ? 0 : V, dt); if (busy && (A.s += dt) > F.end + 0.5) A.s = -1
            if (busy) for (const [p, q, to] of F.go) { off += (to - at) * BACK * lifeStep(s, p, q); at = to }
            const walk = Math.abs(off - (a.off || 0)), last = busy ? F.kick.map(q => q[0] + 0.58 * q[1]).filter(h => s > h).pop() : undefined; a.off = off
            a.steps += walk + a.x - was; const pace = Math.min(1, walk / dt / 14 + a.go), gone = a.x - A.stop, far = gone < 0 ? gone + 260 : gone > 180 ? (gone - 180) % 420 : 0      // the grumbling: not just before the fit, nor right after
            a.me = { dir: busy && F.turn.filter(q => s > q).length % 2 ? -1 : 1, dx: -off, steps: a.steps, stride: (a.me.stride || 0) + (pace - (a.me.stride || 0)) * Math.min(1, dt * 7), pull: busy ? 1 - lifeStep(s, 0.1, 0.7) + lifeStep(s, F.end - 0.3, F.end + 0.5) : 1,
                rant: busy ? 0 : lifeStep(far, 0, 14) * (1 - lifeStep(far, 90, 104)) + lifeStep(far, 170, 184) * (1 - lifeStep(far, 230, 244)),
                leg: busy ? sum(F.kick, q => swing(s, q[0], q[1])) : 0, shout: busy ? sum(F.shout, q => hold(s, 0.3, q[0], q[1])) : 0, puff: busy ? sum(F.puff, q => hold(s, 0.45, q[0], q[1])) : 0 }
            a.it = { drag: Math.max(0.01, a.go), jolt: last === undefined ? 0 : lifeStep(s, last, last + 0.08) * Math.exp(-(s - last) * 2.6) } } }
}
// what hangs from the eagle's claws; x, y: where the claws hold it
function paintPrey(ctx, x, y, k, o) {
    const P = (u, v) => [x + u * k, y - (v + 14) * k], f = tint(o, [206, 160, 104]), fill = (col, p) => { ctx.fillStyle = lifeRgb(col); lifePath(ctx, P, p) }
    fill(f, [[-12, -14], [-8, -9, 6, -9, 11, -13], [13, -18, 8, -21, 2, -20], [-4, -19, -10, -19, -12, -14]]); fill(f, [[10, -12], [14, -10, 19, -13, 21, -17], [17, -19, 12, -18, 10, -12]]); fill(f, [[12, -12], [10, -3], [16, -11]]); limb(ctx, P, [[-11, -15], [-20, -17], [-23, -28]], 6, 3, k, f); for (const u of [-7, -4, 6, 9]) stroke(ctx, P, [[u, -18], [u - 2, -27]], 2.2 * k, lifeMix(f, o.dark, 0.3))
}
const LITTLE = { id: "fennec", speed: 1, units: [beast(0, "fennec")] }
function little() { return LITTLE }
function stepping(d, run) { return gaitStep(d, run) }
function pace() { return PACE }
function groups() { return CARAVANS }
function scenes() { return [].concat(ENCOUNTERS, WATER, TALES, CRUDE) }
function stride() { return STRIDE }
function standing(q) { return { water: q, green: q, palm: q, dry: 0, mud: 0 } }
// jaw position -> the two frames to blend
function jaw(open) { const L = TG.ops; let i = 0; while (i < L.length - 2 && L[i + 1] <= open) i++; return [i, i + 1, Math.max(0, Math.min(1, (open - L[i]) / (L[i + 1] - L[i])))] }
// the light of the page's three hours, in between by the height of the sun
function hourLight(elev) { const f = (a, b, x) => Math.max(0, Math.min(1, (x - a) / (b - a))), d = f(3, 20, elev), n = f(1, -8, elev); return { dim: 0.26 - 0.14 * d + 0.36 * n, glow: 0.8 - 0.55 * d + 0.2 * n } }
// the last heavy rain (>= mm) that may have left an oasis: days = [[ms, mm]...] oldest first; since = when the present one began. It lasts 41 days, then the sand rests two weeks
// (the first time ever: the latest such rain)
function oasisStart(days, since, mm) { const first = !(since > 0); for (const [t, r] of days) if (r >= mm && (first || t > since + 55 * 86400000)) since = t; return since }

// ======== by night: everybody with a light of their own (caravans_at_night in the settings) ========
// a light = [kind, colour, [[u, v]...]]: where it hangs, in units of its bearer from the feet. Painted on the sheets with them: it costs nothing while they walk
const AMBER = "255,190,104", FIRE = "255,150,64", GOLD = "255,214,120", ROSE = "255,150,118", TEALS = "120,226,206", PALE = "255,236,190", BLUE = "110,176,255", GREEN = "150,255,170", RED = "255,96,72", VIOLET = "206,150,255", PUMPKIN = "255,140,48"
// where a lantern hangs, or a torch burns, on whoever carries it
function hook(u, torch) {
    const e = u.e || {}, who = (u.load || u.top || {}).who
    if (u.t === "person") return torch ? e.spear ? [11, 128] : [16, 92] : e.banner ? [8, 128] : e.staff ? [19, 74] : [16, 38]
    if (u.t === "camel") return who ? torch ? [who.lance ? 12 : 25, who.lance ? 184 : 142] : [25, 110] : [-26, 104]
    if (u.t === "cart") return torch ? [8, 144] : [20, 62]
    if (u.t === "beast") return who ? torch ? [who.lance ? 10 : 23, who.lance ? 155 : 112] : [23, 80] : [-20, 92]
    return [0, 60]
}
const hung = (hue, some) => (u, i) => !some || some(u, i) ? ["lantern", hue, [hook(u)]] : null, torch = some => (u, i) => some(u, i) ? ["torch", FIRE, [hook(u, true)]] : null
const wild = (hue, at) => (u, i) => ["wild", hue, [at], i % 2 ? 0 : 4]      // no lamps for the animals: their eyes shine, and fireflies go with them
const people = u => u.t === "person", laden = u => u.t === "camel", ridden = u => !!(u.load || u.top || {}).who, litter = u => u.load === LOADS.litter ? ["glow", ROSE, [[-3, 114]]] : null
const FEAST = [ROSE, GOLD, TEALS, VIOLET, GREEN], paper = (u, i) => ["paper", FEAST[i % 5], [u.t === "person" && !(u.e.banner || u.e.staff) ? [17, 96] : hook(u)]]
const NIGHT = {
    merchants: hung(AMBER, (u, i) => i % 2 === 0),
    salt: (u, i) => u.load === LOADS.salt ? ["glow", ROSE, [[-6, 74]]] : hung(AMBER)(u, i),                                  // lamps of salt, lit from within
    nomads: (u, i) => litter(u) || (u.e && (u.e.staff || u.e.jar) || laden(u) ? hung(AMBER)(u, i) : u.kind === "dog" ? ["lantern", AMBER, [[44, 58]]] : null),
    camel_riders: torch((u, i) => i % 2 === 0), horsemen: torch((u, i) => i % 2 === 0),
    pilgrims: (u, i) => ["candle", GOLD, [ridden(u) ? hook(u) : u.e.staff ? [-1, 50] : [16, 46]]],                             // a candle each
    shepherd: (u, i) => people(u) ? hung(AMBER)(u, i) : ["wild", GREEN, [], u.kind === "dog" ? 0 : 3],
    wayfarer: hung(PALE, laden),                                                                                         // one, and a small one
    royal_procession: (u, i) => litter(u) || (people(u) && !u.e.banner ? ["paper", GOLD, [u.e.parasol ? [28, 116] : [19, 78]]] : ["lantern", GOLD, [hook(u)]]),
    water_carriers: hung(TEALS, (u, i) => u.kind || i === 0 || u.e.jar),
    manuscripts: hung(PALE),
    lanterns: () => null,                                                                                                // they have had theirs all along
    oryx: wild(GREEN, [57, 87]), ostriches: wild(GOLD, [35, 119]), gazelles: wild(GREEN, [56, 88]), fennecs: wild(GREEN, [56, 61]),
    camel_herd: (u, i) => people(u) ? hung(AMBER)(u, i) : ["wild", GOLD, [], 4],
    wedding: (u, i) => litter(u) || paper(u, i), birthday: (u, i) => u.load === LOADS.cake ? null : paper(u, i),
    halloween: (u, i) => u.t === "person" ? u.e.headless ? null : ["jack", PUMPKIN, [u.e.banner ? [-13, 44] : [17, 36]]] : u.e.paint === paintBoneCamel ? u.e.crown ? ["glow", GREEN, [[2, 62]]] : ["jack", PUMPKIN, [[-20, 98], [3, 104], [19, 92]]] : ["glow", GREEN, [[2, 28]]],
    army: torch((u, i) => i % 3 === 0 && !laden(u)),
    falconer: (u, i) => ridden(u) ? ["torch", FIRE, [hook(u, true)]] : ["lantern", RED, [[44, 58]]],                            // the hounds with a lamp at the collar
    elephants: (u, i) => u.t !== "elephant" ? hung(GOLD)(u, i) : ["string", GOLD, [[-46, 78], [-33, 72], [-20, 70], [-7, 72], [5, 78], [59, 112]]],
    chariots: torch(u => u.t === "cart"),
    archaeologist: (u, i) => i ? null : ["glow", GOLD, [[14, 60]]],                                                             // what he took shines
    gods: (u, i) => ["glow", [VIOLET, TEALS, GOLD, GREEN, ROSE][i % 5], [[4, 82]]],
    medjay: hung(BLUE), medjay_shield: (u, i) => people(u) ? ["glow", BLUE, [[8, 48]]] : hung(BLUE)(u, i),
    deep_desert: (u, i) => ["globe", BLUE, [[-15, 92]]],                                                                 // they float behind the shoulder
    pilot: (u, i) => i ? ["blink", RED, [[-20, 34]]] : ["beam", PALE, [[14, 44]]],
    coconut_knights: (u, i) => u.t === "other" ? ["wild", RED, [[19, 24]], 0] : u.e.page ? ["lantern", AMBER, [[-24, 62]]] : null,
    road_warriors: (u, i) => ["beam", GOLD, [u.e.flame ? [122, 48] : [62, 28]]],
    tourists: (u, i) => u.e.phone ? ["glow", BLUE, [[19, 92]]] : u.e.umbrella ? ["blink", RED, [[15, 134]]] : ["beam", PALE, [[17, 50]]],
    tortoises: (u, i) => ["candle", AMBER, [[0, 48]]],
    block_haulers: (u, i) => i % 3 || u.t === "other" ? null : ["torch", FIRE, [[18, 88]]],
    sacred_barque: (u, i) => u.t === "other" ? ["glow", GOLD, [[0, 112]]] : ["candle", GOLD, [[16, 46]]],
    crocodile_keeper: (u, i) => u.t === "other" ? ["glow", GREEN, [[61, 28]]] : ["lantern", TEALS, [[16, 38]]],
    last_journey: (u, i) => u.t === "other" ? ["glow", VIOLET, [[0, 62]]] : u.e.jackal ? ["lantern", VIOLET, [[19, 74]]] : null,
    gate_team: (u, i) => i ? ["beam", PALE, [[20, 52]]] : ["blink", RED, [[-42, 78]]],
    treasure_hunters: (u, i) => u.t === "camel" ? hung(AMBER)(u, i) : u.e.who === "mummy" ? ["glow", GREEN, [[8, 78]]] : u.e.who === "librarian" ? ["lantern", AMBER, [[16, 36]]] : ["torch", FIRE, [[18, 90]]],
    grail_riders: u => ["torch", GOLD, [hook(u, true)]],
    scrap_traders: (u, i) => u.t === "other" ? u.e.panel ? ["blink", BLUE, [[7, 64]]] : null : ["glow", AMBER, [[9, 80]]],
    pirates: (u, i) => u.t === "other" ? ["lantern", GREEN, [[-80, 74]]] : i ? null : ["lantern", GREEN, [[22, 44]]],
    stardust_crusaders: (u, i) => u.t === "other" ? ["glow", AMBER, [[-10, 12]]] : ["spirit", [VIOLET, GOLD, FIRE, GREEN, PALE][i % 5], [[-23, 106]]]      // whoever stands behind them
}
// the same group, each with a light
function lamps(c) { const f = NIGHT[c.id]; return f ? Object.assign({}, c, { units: c.units.map((u, i) => { const l = f(u, i); return l ? Object.assign({}, u, { light: l }) : u }) }) : c }
function unitSize(u) { return u.t === "beast" ? BEASTS[u.kind].s : (u.t === "camel" ? u.size : u.e && u.e.size) || 1 }
function paintLight(ctx, x, o, u) {
    if (!u.light) return
    const [kind, hue, at, flies] = u.light, z = unitSize(u), k = o.k * z, y = o.ground(x), low = 1 - 0.3 * (o.kneel || 0), P = (a, b) => [x + o.dir * a * k, y - b * low * k], core = lifeMix(hue.split(",").map(Number), [255, 250, 232], 0.6)
    const halo = (p, r, a) => { const q = P(p[0], p[1]); glowAt(ctx, q[0], q[1], r * k, hue, a) }
    const sand = (u, r, a) => { const q = P(u, 1); ctx.save(); ctx.translate(q[0], q[1]); ctx.scale(1, 0.19); glowAt(ctx, 0, 0, r * k, hue, a); ctx.restore() }      // what falls on the ground
    if (kind === "wild") {
        for (const p of at) { halo(p, 9, 0.5); disc(ctx, P, p[0], p[1], 1.9 * k, core) }
        for (let i = 0; i < flies; i++) { const a = turn(o, 1.6) + i * 2.4, on = 0.5 + 0.5 * Math.sin(turn(o, 3) + i * 1.9), p = [-34 + i * 25 + 9 * Math.cos(a), (u.t === "camel" ? 132 : 112) + 16 * Math.sin(i * 2.1) + 7 * Math.sin(2 * a)], q = P(p[0], p[1]); glowAt(ctx, q[0], q[1], 7 * o.k, "220,255,130", 0.75 * on); disc(ctx, P, p[0], p[1], 0.9 * o.k * on, [240, 255, 190]) }
        return
    }
    at.forEach((p, i) => {
        const f = 0.88 + 0.12 * Math.sin(turn(o, kind === "torch" ? 11 : 6) + i * 2.3), w = kind === "lantern" || kind === "paper" ? 1.2 * Math.sin(turn(o, 2.6)) : 0, q = [p[0] + w, p[1]]
        if (kind === "beam") {      // an electric torch, on the sand ahead
            const a = P(q[0], q[1]), b = P(58, 2), g = ctx.createLinearGradient(a[0], a[1], b[0], b[1]); g.addColorStop(0, "rgba(" + hue + ",0.6)"); g.addColorStop(1, "rgba(" + hue + ",0)")
            ctx.fillStyle = g; lifePath(ctx, P, [[q[0], q[1] + 1], [66, 14], [54, -4], [q[0], q[1] - 1]]); disc(ctx, P, q[0], q[1], 2.2 * k, core); return halo(q, 14, 0.6)
        }
        if (kind === "blink") { const on = Math.sin(turn(o, 4)) > 0 ? 1 : 0.2; halo(q, 24, 0.7 * on); return disc(ctx, P, q[0], q[1], 2.4 * k, lifeMix(o.dark, core, on)) }
        if (kind === "string") { halo(q, 18, 0.6 * f); return disc(ctx, P, q[0], q[1], 2.2 * k, core) }
        if (kind === "spirit") {      // a pale giant of light, from the waist up, that fades where it should have legs
            const S = (a, b) => P(q[0] + a, q[1] + b + 1.5 * Math.sin(turn(o, 2))), a = S(0, 14), b = S(0, -58), n = ctx.createLinearGradient(0, a[1], 0, b[1]); halo(q, 46, 0.42 * f); halo([q[0] + 4, q[1] - 26], 44, 0.3 * f); sand(-4, 54, 0.3 * f)
            n.addColorStop(0, "rgba(" + hue + "," + 0.7 * f + ")"); n.addColorStop(0.45, "rgba(" + hue + "," + 0.42 * f + ")"); n.addColorStop(1, "rgba(" + hue + ",0)"); ctx.fillStyle = n
            lifePath(ctx, S, [[-3, -6], [-4, -2, -5, 2, -5, 6], [-9, 9, -13, 9, -16, 7], [-13, 13, -7, 16, -1, 14], [5, 15, 8, 10, 7, 4], [7, -1, 5, -4, 3, -6], [10, -8, 16, -10, 18, -15], [19, -20, 16, -24, 14, -27], [10, -34, 9, -46, 6, -56], [2, -58, -4, -58, -8, -56], [-10, -46, -11, -38, -14, -30], [-20, -24, -23, -18, -20, -12], [-16, -8, -9, -8, -3, -6]])
            lifePath(ctx, S, [[-19, -14], [-26, -18, -30, -26, -29, -34], [-26, -40, -19, -42, -14, -40], [-15, -36, -21, -34, -22, -31], [-21, -26, -17, -22, -13, -20]])      // an arm, bent at the elbow
            const c = core.map(Math.round).join(); ctx.fillStyle = "rgba(" + c + ",0.9)"; for (const u of [1.6, 5.2]) { const p = S(u, 4); ctx.beginPath(); ctx.arc(p[0], p[1], 1.3 * k, 0, 6.3); ctx.fill() }
            return
        }
        const big = kind === "torch" ? 48 : kind === "candle" ? 26 : kind === "glow" ? 44 : 42
        sand(q[0] * 0.3, 54, (kind === "candle" ? 0.16 : 0.34) * f); halo(q, big, 0.62 * f)
        if (kind === "lantern") { stroke(ctx, P, [[p[0], p[1] + 11], [q[0], q[1] + 4]], 1.1 * k, o.dark); ctx.fillStyle = lifeRgb(core); lifePath(ctx, P, [[q[0] - 2.5, q[1] - 4], [q[0] - 2.5, q[1] + 4], [q[0] + 2.5, q[1] + 4], [q[0] + 2.5, q[1] - 4]]); for (const v of [-4.4, 4.4]) stroke(ctx, P, [[q[0] - 2.8, q[1] + v], [q[0] + 2.8, q[1] + v]], 1.4 * k, o.dark) }
        else if (kind === "paper") { if (u.t === "person" && !u.e.banner && !u.e.staff && !u.e.parasol) stroke(ctx, P, [[10, 52], [p[0], p[1] + 14]], 1.6 * k, o.dark); stroke(ctx, P, [[p[0], p[1] + 14], [q[0], q[1] + 6]], 1 * k, o.dark); disc(ctx, P, q[0], q[1], 6 * k, lifeMix(core, hue.split(",").map(Number), 0.75)); disc(ctx, P, q[0], q[1] - 1, 2.6 * k, core) }
        else if (kind === "jack") {      // a pumpkin with a face
            const c = lifeMix([246, 124, 36], [255, 190, 90], 0.4 * f), D = [92, 34, 14]; if (u.t === "person") stroke(ctx, P, [[p[0], p[1] + 11], [q[0], q[1] + 5]], 1.2 * k, o.dark)
            for (const d of [-3.4, 3.4, 0]) { const s = P(q[0] + d, q[1]); ctx.fillStyle = lifeRgb(d ? lifeMix(c, D, 0.22) : c); ctx.beginPath(); oval(ctx, s[0], s[1], 4.6 * k, 6 * k); ctx.fill() } stroke(ctx, P, [[q[0], q[1] + 5.6], [q[0] - 1.6, q[1] + 8.6]], 1.8 * k, [80, 96, 50])
            ctx.fillStyle = lifeRgb([255, 240, 170]); lifePath(ctx, P, [[q[0] - 4, q[1] + 0.6], [q[0] - 2.6, q[1] + 3.2], [q[0] - 1.2, q[1] + 0.6]]); lifePath(ctx, P, [[q[0] + 1.2, q[1] + 0.6], [q[0] + 2.6, q[1] + 3.2], [q[0] + 4, q[1] + 0.6]]); lifePath(ctx, P, [[q[0] - 4.6, q[1] - 1.2], [q[0], q[1] - 2.4], [q[0] + 4.6, q[1] - 1.2], [q[0] + 2.4, q[1] - 4.2], [q[0] - 2.4, q[1] - 4.2]])
        }
        else if (kind === "globe") { const b = 2 * Math.sin(turn(o, 2)); disc(ctx, P, q[0], q[1] + b, 3.4 * k, core) }
        else if (kind === "candle") { stroke(ctx, P, [[q[0], q[1] - 7], [q[0], q[1] - 1]], 2 * k, lifeMix(CREAM, o.dark, 0.3)); disc(ctx, P, q[0], q[1] + 1, 1.5 * k, core) }
        else if (kind === "torch") {
            const s = 2 * Math.sin(turn(o, 9)) - 0.1 * o.wind, h = 13 + 3 * Math.sin(turn(o, 13)); if (u.t === "person" ? !u.e.spear : !((u.load || u.top || u.e || {}).who || u.e || {}).lance) stroke(ctx, P, [[q[0] - 3, q[1] - 34], [q[0], q[1]]], 2.4 * k, o.dark)
            ctx.fillStyle = lifeRgb([255, 140, 50]); lifePath(ctx, P, [[q[0] - 4, q[1]], [q[0] - 6, q[1] + 6, q[0] - 2 + s, q[1] + 9, q[0] + s, q[1] + h], [q[0] + 2, q[1] + 9, q[0] + 6, q[1] + 5, q[0] + 4, q[1]]]); disc(ctx, P, q[0], q[1] + 3, 2.6 * k, [255, 236, 170])
        }
    })
}

// ======== the calendar: the three kings and the birthday ========
LOADS.cake = c => {                                     // three tiers, icing, and candles that are really lit
    const { ctx, P, o, k } = c, Q = (u, v) => P(u - 3 + (v - 90) * 0.03 * c.sway, v)
    stroke(ctx, Q, [[-34, 91], [34, 91]], 4 * k, tint(o, OCHRE))
    for (const [w, y, h, col, ice] of [[29, 92, 20, [150, 92, 60], SUN], [21, 112, 17, SUN, HOT], [13, 129, 14, [150, 92, 60], SUN]]) {
        ctx.fillStyle = lifeRgb(tint(o, col)); lifePath(ctx, Q, [[-w, y], [-w, y + h], [w, y + h], [w, y]])
        ctx.fillStyle = lifeRgb(tint(o, ice)); const path = [[-w - 1, y + h + 2], [w + 1, y + h + 2], [w + 1, y + h - 4]]
        for (let i = 0, n = Math.round(w / 4); i < n; i++) { const a = w + 1 - i * 2 * (w + 1) / n, b = a - 2 * (w + 1) / n; path.push([a - 0.5, y + h - 10 - i % 2 * 2, b + 0.5, y + h - 10 - i % 2 * 2, b, y + h - 4]) }
        lifePath(ctx, Q, path)
    }
    for (const x of [-9, -3, 3, 9]) { stroke(ctx, Q, [[x, 145], [x, 154]], 2.2 * k, tint(o, x % 2 ? HOT : TEAL)); lamp(ctx, Q, Object.assign({}, o, { k: k * 0.45 }), x, 157.5 + 0.5 * Math.sin(turn(o, 9) + x)) }
}
LOADS.gifts = c => { LOADS.chests(c); const { ctx, P, o, k } = c; for (const [x, col] of [[-8, OCHRE], [5, PLUM]]) disc(ctx, P, x, 109, 5 * k, tint(o, col)) }
// ---- the night of Halloween: bones, rags, and pumpkins with a light inside ----
const BONE = [236, 226, 200], BONES = { w: 250, h: 268, fx: 122, fy: 246, len: STRIDE, lean: 28 }
const bone = o => lifeMix(BONE, o.dark, 0.12 + 0.42 * o.dim)
function skull(ctx, P, o, u, v, r, k, jaw) {      // seen from the side: the dome, the face, the jaw that chatters, the hollow of the eye
    const c = bone(o), S = (a, b) => P(u + a * r, v + b * r); ctx.fillStyle = lifeRgb(c)
    lifePath(ctx, S, [[-0.5, -0.75], [-1.35, -0.4, -1.3, 1.05, 0.05, 1.05], [0.95, 1.05, 1.2, 0.3, 0.98, -0.1], [1.05, -0.4, 0.95, -0.62, 0.72, -0.66]])
    lifePath(ctx, S, [[-0.3, -0.72], [0.72, -0.8 - jaw], [0.68, -1.12 - jaw], [0.1, -1.2 - jaw]]); disc(ctx, S, 0.5, 0.1, 0.34 * r * k, lifeMix(o.dark, [0, 0, 0], 0.3))
}
function paintSkeleton(ctx, x, o, walked, e, seed) {
    const g = guest(ctx, x, o, walked, e, seed), { P, k, sw, go, fill, legs, line } = g, c = bone(o), far = lifeMix(c, o.dark, 0.4), rag = tint(o, e.cloak), w = g.blow, jaw = 0.12 * Math.max(0, Math.sin(turn(o, 6) + seed * 9))
    if (e.cloak) fill(rag, [[4, 70], [-2, 75, -9, 71, -10, 62], [-14, 46, -17, 36, -22 + sw * 2 + w * 1.6, 20], [-17 + w, 25], [-15 + w, 13], [-10 + w * 0.6, 22], [-6, 12], [-3, 30], [2, 50, 6, 60, 4, 70]])
    if (e.banner) { line([[12, 22], [8, 142]], 2, o.dark); flag(ctx, P, o, 8.3, 139, 42, 30, tint(o, e.banner), false) }
    g.arm(-6 - 7 * sw * go, 38, 3, far, -3); legs(c, c, 4, 2.8)
    fill(c, [[-7, 43], [-8, 37, 0, 34, 7, 38], [8, 43, 2, 45, -7, 43]]); line([[0, 40], [-1, 54], [1, 68]], 3, c)
    for (const [v, r] of [[64, 6.5], [58.5, 8], [53, 7.6], [48, 6]]) { ctx.strokeStyle = lifeRgb(c); ctx.lineWidth = 2.1 * k; ctx.lineCap = "round"; ctx.beginPath(); soft(ctx, P, [[-1, v + 1], [r * 0.7, v + 1.5], [r, v - 1.5], [r * 0.55, v - 4]], true); soft(ctx, P, [[-1, v + 1], [-r * 0.8, v], [-r * 0.6, v - 3.5]], true); ctx.stroke() }
    if (e.headless) { line([[1, 68], [1, 71]], 3, c); skull(ctx, P, o, 13, 50, 6.6, k, jaw * 2); line([[2, 64], [9, 54], [11, 43], [18, 46]], 3, c) }      // it keeps falling off: under the arm it is safe
    else { skull(ctx, P, o, 2, 78, 6.9, k, jaw); if (e.banner) line([[2, 64], [8, 55], [10.5, 56]], 3, c); else line([[2, 64], [8, 53], [16, 47 + sw]], 3, c) }
}
function paintBoneCamel(ctx, x, o, walked, e, seed) {
    const k = o.k, dir = o.dir, go = o.go === undefined ? 1 : o.go, ph = walked / (STRIDE * k) + seed, a = o.ground(x - dir * 28 * k), b = o.ground(x + dir * 28 * k), nod = 3 * Math.sin(4 * Math.PI * ph + 0.9), c = bone(o), far = lifeMix(c, o.dark, 0.45)
    const P = (u, v) => [x + dir * u * k, a + (b - a) * (u + 28) / 56 - (v + 1.3 * Math.sin(4 * Math.PI * ph) + Math.max(0, (u - 42) / 40) * nod) * k], line = (p, w, q) => stroke(ctx, P, p, w * k, q || c), fill = (q, p) => { ctx.fillStyle = lifeRgb(q); lifePath(ctx, P, p) }
    const leg = (u, v, l1, l2, bend, p, q) => { const f = gaitFoot(ph + p), X = x + dir * (u + f[0] * go) * k; ctx.fillStyle = lifeRgb(q); lifeLeg(ctx, P(u, v), [X, o.ground(X) - f[1] * go * k], l1 * k, l2 * k, bend * dir, 3.4, k) }
    leg(-27, 64, 34, 33, -1, 0.5, far); leg(29, 60, 32, 31, 1, 0.38, far)
    for (let i = 0; i < 8; i++) { const u = -15 + i * 5.6, d = 26 + 9 * Math.sin(Math.PI * (i + 1.5) / 10); ctx.strokeStyle = lifeRgb(c); ctx.lineWidth = 2.3 * k; ctx.beginPath(); soft(ctx, P, [[u, 82], [u - 5, 80 - d * 0.35], [u - 5, 82 - d * 0.8], [u + 1, 80 - d]], true); ctx.stroke() }
    line([[-37, 70], [-28, 78], [-16, 83], [0, 85], [16, 83], [30, 77], [40, 68], [49, 61], [56, 65], [60, 77], [63, 92]], 4.4)
    for (const [u, v, h] of [[-12, 83, 6], [-6, 84, 11], [0, 85, 14], [6, 84.5, 12], [12, 83.5, 7]]) line([[u, v], [u - 2, v + h]], 2.6)      // where the hump was
    fill(c, [[-38, 72], [-36, 82, -24, 84, -20, 78], [-22, 68, -28, 60, -34, 62], [-38, 64, -39, 68, -38, 72]]); fill(c, [[26, 80], [34, 78, 36, 66, 32, 58], [27, 58, 23, 70, 26, 80]]); line([[-37, 72], [-42, 62], [-41 + 2 * Math.sin(2 * Math.PI * ph), 52]], 2.2)
    fill(c, [[60, 92], [58, 101, 66, 105, 72, 101], [79, 99, 86, 96, 88, 93], [88, 90, 82, 90, 77, 91], [70, 91, 66, 88, 60, 92]]); line([[66, 89], [84, 86.5 - Math.max(0, 2 * Math.sin(turn(o, 5) + seed * 5))]], 2.4); disc(ctx, P, 69, 97.5, 2.3 * k, o.dark)
    leg(-29, 64, 34, 33, -1, 0, c); leg(27, 60, 32, 31, 1, 0.88, c)
    if (!e.crown) { fill(tint(o, RUST), [[-18, 84], [-13, 91, 8, 92, 16, 82], [16, 74], [9, 78], [4, 70], [-3, 78], [-10, 71], [-15, 79]]); return }
    // whoever rides it: the king of them all
    const S = (u, v) => P(u - 1 + v * 0.02 * Math.sin(2 * Math.PI * ph) * 1.6, v + 94), rag = tint(o, e.cloak); ctx.fillStyle = lifeRgb(rag); const w = 0.25 * o.wind
    lifePath(ctx, S, [[4, 36], [-4, 39, -10, 30, -12, 16], [-16, 4, -22 - w, 2, -27 - w, -10], [-20 - w, -7], [-17, -18], [-10, -8], [-5, -14], [0, 6, 6, 24, 4, 36]])
    stroke(ctx, S, [[0, 0], [-1, 18], [1, 34]], 3 * k, c); stroke(ctx, S, [[0, 1], [14, -3], [16, -26]], 3.6 * k, c); for (const v of [28, 22, 16]) stroke(ctx, S, [[-5, v - 2], [0, v + 1], [7, v], [8, v - 3]], 2.2 * k, c); stroke(ctx, S, [[2, 29], [11, 17], [20, 13]], 3 * k, c)
    skull(ctx, S, o, 2, 44, 7.2, k, 0.1 * Math.max(0, Math.sin(turn(o, 5)))); ctx.fillStyle = lifeRgb(lifeMix(SUN, o.dark, 0.35 * o.dim)); lifePath(ctx, S, [[-6, 49], [-8, 60], [-3, 55.5], [1.5, 63], [6, 55.5], [10, 60], [9, 49]])
}
function paintBoneDog(ctx, x, o, walked, e, seed) {
    const k = o.k, y = o.ground(x), go = o.go === undefined ? 1 : o.go, a = 2 * Math.PI * (walked / (e.box.len * k) + (seed || 0)), c = bone(o), far = lifeMix(c, o.dark, 0.45), P = (u, v) => [x + o.dir * u * k, y - (v + 1.4 * Math.abs(Math.sin(a)) * go) * k], line = (p, w, q) => stroke(ctx, P, p, w * k, q || c)
    const leg = (u, q, col) => line([[u, 30], [u + 3 + 3 * Math.sin(a + q) * go, 16], [u + 8 * Math.sin(a + q) * go, 2 + 5 * Math.max(0, Math.cos(a + q)) * go]], 2.8, col); leg(-17, 3.4, far); leg(15, 0.4, far)
    for (let i = 0; i < 5; i++) line([[-8 + i * 5, 35], [-11 + i * 5, 27], [-7 + i * 5, 21]], 2)
    line([[-36, 46 + 3 * Math.sin(turn(o, 9))], [-26, 38], [-18, 34], [0, 36], [16, 36], [25, 45]], 3.4); leg(-19, 0, c); leg(17, 3.7, c)
    ctx.fillStyle = lifeRgb(c); lifePath(ctx, P, [[21, 44], [20, 54, 30, 57, 35, 52], [42, 51, 47, 48, 47, 45], [38, 44, 28, 41, 21, 44]]); lifePath(ctx, P, [[22, 51], [22, 60], [28, 54]]); line([[29, 42], [43, 40]], 2.2); disc(ctx, P, 32, 49.5, 1.9 * k, o.dark)
    line([[46, 46], [52, 38]], 2.6, lifeMix(HOT, o.dark, 0.3)); // its lead, in its own mouth
}
// ---- what the wind uncovers ----
// the sand moves on (age: see chainLayer in dunes.js), and every now and then something old comes out, stays for a while and goes under again. { kind, out 0-1, spot: share of the width, plane } or null
const RUINS = ["colossus", "temple", "arch"]
function ruins() { return RUINS }
function ruinAt(age, only) {
    const P = 14, n = Math.floor(age / P), f = age / P - n, h = k => { const x = Math.sin((n + 3) * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x) }, out = only !== undefined ? 1 : lifeStep(f, 0.2, 0.38) * (1 - lifeStep(f, 0.72, 0.92)); if (out < 0.03) return null
    return { kind: RUINS[only !== undefined ? only : Math.floor(h(1) * 3)], out: Math.round(out * 50) / 50, spot: only !== undefined ? 0.4 : [0.15, 0.3, 0.44, 0.58, 0.8][Math.floor(h(2) * 5)], plane: only !== undefined ? 1 : h(3) < 0.6 ? 1 : 2 }
}
// stone in the light of the hour: [lit, shaded, deep, where the light comes from: 1 = the right]
function stones(o, x) { const [a, b] = o.crest || [o.sand, lifeMix(o.sand, o.dark, 0.3)]; return [lifeMix(a, tint(o, [214, 176, 136]), 0.5), lifeMix(lifeMix(b, tint(o, [150, 104, 88]), 0.5), o.dark, 0.18), lifeMix(b, o.dark, 0.62), o.lightX > x ? 1 : -1] }
function paintRuin(ctx, p, o) {
    const k = o.k * 1.5, x = p.x * o.k, R = { colossus: [150, 232], temple: [330, 262], arch: [210, 250] }[p.kind], w = R[0], y = o.ground(x), sink = (1 - p.out) * (R[1] + 20) + 14, heap = u => { const q = Math.max(0, 1 - Math.pow(u / w, 2)); return (10 + 9 * Math.sin(u * 0.021 + 1) + 7 * Math.sin(u * 0.047)) * Math.sqrt(q) * Math.min(1, 0.4 + p.out) }
    const top = u => o.ground(x + u * k) - heap(u) * k, P = (u, v) => [x + u * k, y - (v - sink) * k], [a, b] = o.crest || [o.sand, o.sand]
    ctx.save(); ctx.beginPath(); ctx.moveTo(x - w * k, y - 600 * k); for (let u = -w; u <= w; u += 10) ctx.lineTo(x + u * k, top(u) + 2 * k); ctx.lineTo(x + w * k, y - 600 * k); ctx.closePath(); ctx.clip()
    ;({ colossus: paintColossus, temple: paintTemple, arch: paintArch })[p.kind](ctx, P, o, k, stones(o, x)); ctx.restore()
    // the sand heaped against it
    ctx.fillStyle = lifeRgb(a); ctx.beginPath(); for (let u = -w; u <= w; u += 10) { if (u > -w) ctx.lineTo(x + u * k, top(u)); else ctx.moveTo(x + u * k, top(u)) } for (let u = w; u >= -w; u -= 10) ctx.lineTo(x + u * k, o.ground(x + u * k) + 3 * k); ctx.closePath(); ctx.fill()
    const s = o.lightX > x ? -1 : 1; ctx.fillStyle = lifeRgb(b, 0.55); ctx.beginPath(); ctx.moveTo(x + s * w * 0.1 * k, top(s * w * 0.1)); for (let i = 1; i <= 20; i++) { const u = s * w * (0.1 + 0.9 * i / 20); ctx.lineTo(x + u * k, top(u)) } ctx.lineTo(x + s * w * 0.35 * k, o.ground(x + s * w * 0.35 * k) + 2 * k); ctx.closePath(); ctx.fill()
}
// a face of stone as tall as two men, fallen a little to one side: Ozymandias
function paintColossus(ctx, P0, o, k, [L, S, D, sun]) {
    const c = Math.cos(0.16), s = Math.sin(0.16), P = (u, v) => P0(u * c + v * s - 14, v * c - u * s), M = (u, v) => P(u * sun, v), fill = (col, p, Q) => { ctx.fillStyle = lifeRgb(col); lifePath(ctx, Q || P, p) }, line = (p, w, col) => stroke(ctx, P, p, w * k, col), mid = lifeMix(L, S, 0.5)
    fill(L, [[-96, -40], [-98, 30, -90, 92, -72, 150], [-60, 188, -34, 208, 0, 208], [34, 208, 60, 188, 72, 150], [90, 92, 98, 30, 96, -40]])                   // the headdress
    fill(S, [[4, 208], [-34, 208, -60, 188, -72, 150], [-90, 92, -98, 30, -96, -40], [-46, -40], [-50, 60, -52, 120, -44, 168], [-30, 188, -12, 196, 4, 208]], M)
    for (let i = 0; i < 7; i++) for (const d of [-1, 1]) line([[d * (55 + i * 0.6), 18 + i * 21], [d * (91 - i * 3.1), 6 + i * 21]], 3.4, d === sun ? mid : D)
    fill(mid, [[-50, 60], [-54, 110, -50, 158, 0, 160], [50, 158, 54, 110, 50, 60], [46, 26, 24, 8, 0, 8], [-24, 8, -46, 26, -50, 60]])                          // the face
    fill(S, [[-3, 160], [-50, 158, -54, 110, -50, 60], [-46, 26, -24, 8, 0, 8], [-8, 40, -10, 60, -3, 78], [-12, 100, -8, 130, -3, 160]], M)
    fill(L, [[-58, 156], [-40, 172, 40, 172, 58, 156], [58, 148], [36, 160, -36, 160, -58, 148]]); line([[0, 160], [0, 186]], 9, S); disc(ctx, P, 0, 188, 7 * k, L)     // band and cobra
    for (const d of [-1, 1]) { fill(D, [[d * 12, 116], [d * 18, 125, d * 34, 126, d * 42, 117], [d * 34, 109, d * 20, 109, d * 12, 116]]); line([[d * 9, 132], [d * 26, 137], [d * 45, 129]], 4, D); fill(S, [[d * 52, 88], [d * 62, 96, d * 62, 122, d * 52, 122]]) }
    fill(L, [[-5, 128], [5, 128], [8, 100, 13, 88, 13, 82], [6, 76, -6, 76, -13, 82], [-13, 88, -8, 100, -5, 128]]); fill(D, [[-13, 82], [-6, 74, 6, 74, 13, 82], [6, 79, -6, 79, -13, 82]])
    fill(D, [[-22, 55], [-10, 63, -3, 60, 0, 61], [3, 60, 10, 63, 22, 55], [8, 53, -8, 53, -22, 55]]); fill(S, [[-17, 52], [-8, 42, 8, 42, 17, 52], [6, 50, -6, 50, -17, 52]])
    fill(S, [[-13, 9], [13, 9], [17, -40], [-17, -40]]); line([[60, 182], [48, 160], [55, 140], [44, 118]], 2.6, D); line([[-30, 204], [-26, 190], [-34, 178]], 2.4, D)     // the beard, and the cracks
}
// a column of papyrus stalks; h: how much of it still stands; whole: with its capital
function paintColumn(ctx, P, k, u, h, whole, [L, S, D, sun], w) {
    const fill = (col, p) => { ctx.fillStyle = lifeRgb(col); lifePath(ctx, P, p) }, m = lifeMix(L, S, 0.45), W = w || 19, x = d => u + sun * d
    fill(L, [[u - W - 7, -30], [u - W - 7, 10], [u + W + 7, 10], [u + W + 7, -30]]); fill(L, whole ? [[u - W, 8], [u - W * 1.06, 60, u - W * 0.94, h * 0.7, u - W * 0.86, h], [u + W * 0.86, h], [u + W * 0.94, h * 0.7, u + W * 1.06, 60, u + W, 8]] : [[u - W, 8], [u - W * 0.95, h - 12], [u - W * 0.4, h], [u - W * 0.1, h - 9], [u + W * 0.5, h - 3], [u + W * 0.95, h - 22], [u + W, 8]])
    const top = whole ? h : h - 16; fill(S, [[x(-W), 8], [x(-W * 0.9), top], [x(-W * 0.15), top], [x(-W * 0.1), 8]]); fill(m, [[x(-W * 0.1), 8], [x(-W * 0.15), top], [x(W * 0.3), top], [x(W * 0.32), 8]])
    for (const v of [0.34, 0.66]) stroke(ctx, P, [[u - W * 0.95, h * v], [u + W * 0.95, h * v]], 2.4 * k, D)
    if (!whole) return
    fill(L, [[u - W * 0.86, h], [u - W * 0.9, h + 12, u - W * 1.75, h + 20, u - W * 1.8, h + 31], [u + W * 1.8, h + 31], [u + W * 1.75, h + 20, u + W * 0.9, h + 12, u + W * 0.86, h]])
    fill(S, [[x(-W * 0.86), h], [x(-W * 0.9), h + 12, x(-W * 1.75), h + 20, x(-W * 1.8), h + 31], [x(-W * 0.2), h + 31], [x(-W * 0.15), h]]); fill(m, [[u - W, h + 31], [u - W, h + 39], [u + W, h + 39], [u + W, h + 31]])
}
function paintTemple(ctx, P, o, k, st) {
    const [L, S, D, sun] = st, fill = (col, p) => { ctx.fillStyle = lifeRgb(col); lifePath(ctx, P, p) }
    paintColumn(ctx, P, k, -262, 74, false, st); paintColumn(ctx, P, k, -150, 186, true, st); paintColumn(ctx, P, k, -62, 186, true, st); paintColumn(ctx, P, k, 26, 186, true, st); paintColumn(ctx, P, k, 118, 128, false, st)
    fill(L, [[-184, 225], [-184, 250], [-178, 262], [-60, 262], [-52, 256], [-20, 258], [10, 246], [40, 247], [56, 225]]); fill(S, [[-184, 225], [-184, 236], [48, 236], [56, 225]]); stroke(ctx, P, [[-106, 226], [-104, 260]], 2.2 * k, D)      // what is left of the roof
    const drum = (u, v, r, a) => { const q = P(u, v); ctx.fillStyle = lifeRgb(S); ctx.beginPath(); oval(ctx, q[0], q[1], r * k, r * k, 0); ctx.fill(); ctx.fillStyle = lifeRgb(L); ctx.beginPath(); oval(ctx, q[0] + a * k, q[1], r * 0.72 * k, r * 0.86 * k, 0); ctx.fill() }      // pieces of the last one, lying about
    drum(196, 21, 20, 3 * sun); drum(243, 18, 19, 3 * sun); fill(L, [[284, 0], [278, 26], [306, 34], [322, 14], [318, 0]]); fill(S, [[284, 0], [278, 26], [290, 20], [296, 0]])
}
function paintArch(ctx, P, o, k, [L, S, D, sun]) {
    const fill = (col, p) => { ctx.fillStyle = lifeRgb(col); lifePath(ctx, P, p) }, line = (p, w, c) => stroke(ctx, P, p, w * k, c), m = lifeMix(L, S, 0.5)
    // the wall with its gate, in one outline: the inside of the vault shows on the side away from the sun
    fill(D, [[sun * -54, -30], [sun * -54, 118], [sun * -54, 152, sun * -30, 176, 0, 176], [sun * -20, 160, sun * -36, 140, sun * -36, 112], [sun * -36, -30]])
    ctx.save(); ctx.beginPath(); const Q = (u, v) => P(u, v); let q = Q(-128, -30); ctx.moveTo(q[0], q[1]); for (const [u, v] of [[-128, 196], [-136, 200], [-136, 214], [-120, 216], [-120, 246], [-70, 250], [-40, 240], [-22, 247], [18, 236], [34, 218], [70, 214], [86, 200], [120, 196], [128, 170], [128, -30]]) { q = Q(u, v); ctx.lineTo(q[0], q[1]) }
    q = Q(54, -30); ctx.lineTo(q[0], q[1]); q = Q(54, 118); ctx.lineTo(q[0], q[1]); let a = Q(54, 152), b = Q(30, 176), c = Q(0, 176); ctx.bezierCurveTo(a[0], a[1], b[0], b[1], c[0], c[1]); a = Q(-30, 176); b = Q(-54, 152); c = Q(-54, 118); ctx.bezierCurveTo(a[0], a[1], b[0], b[1], c[0], c[1]); q = Q(-54, -30); ctx.lineTo(q[0], q[1]); ctx.closePath(); ctx.fillStyle = lifeRgb(m); ctx.fill(); ctx.restore()
    for (let i = 0; i < 9; i++) { const t = Math.PI * i / 8, r = (n) => [n * Math.cos(t), 118 + n * 1.06 * Math.sin(t)]; line([r(57), r(76)], 2.2, S) }                                        // the wedges of the vault
    for (const u of [-112, -72, 72, 112]) { fill(L, [[u - 9, 0], [u - 8, 162], [u + 8, 162], [u + 9, 0]]); fill(S, [[u - sun * 9, 0], [u - sun * 8, 162], [u - sun * 1, 162], [u - sun * 1, 0]]); fill(L, [[u - 9, 160], [u - 14, 176], [u + 14, 176], [u + 9, 160]]); fill(m, [[u - 13, -30], [u - 13, 12], [u + 13, 12], [u + 13, -30]]) }
    fill(L, [[-138, 178], [-138, 194], [108, 194], [120, 178]]); fill(S, [[-138, 178], [-134, 184], [112, 184], [120, 178]]); for (const [u, v] of [[-92, 40], [-92, 90], [-92, 138], [92, 60], [92, 120]]) line([[u - 9, v], [u + 9, v]], 2, S)
    fill(L, [[150, 0], [146, 24], [176, 30], [186, 8], [184, 0]]); fill(S, [[150, 0], [146, 24], [158, 18], [162, 0]])
}
const king = (robe, scarf, gift) => mounted({ robe: robe, scarf: scarf, crown: true, gift: gift })
const FEASTS = [
    { id: "magi", speed: 0.6, units: [person(0, man([84, 54, 42], CREAM, { staff: true, lamp: true })), camel(104, king(PLUM, CREAM, RUST), false), camel(150, king(TEAL, OCHRE, CREAM), false), camel(150, king(HOT, CREAM, INDIGO), false), person(98, man(INDIGO, CREAM, { lamp: true })), camel(100, LOADS.gifts)] },
    { id: "birthday", speed: 0.75, dusk: true, units: [person(0, man(RUST, OCHRE, { banner: HOT })), person(62, man(OCHRE, SUN, { veil: true, tambourine: true, dance: true })), person(44, man(TEAL, CREAM, { flute: true, dance: true })), camel(108, LOADS.cake), person(98, man(CREAM, RUST, { dance: true, wave: true })), person(36, man(HOT, CREAM, { size: 0.6, dance: true, wave: true })), person(30, man(TEAL, OCHRE, { size: 0.52, dance: true, wave: true })), camel(100, LOADS.drums, false), beast(130, "dog"), person(50, man(PLUM, CREAM, { lamp: true, wave: true }))] },
    { id: "halloween", speed: 0.95, whole: true, units: [person(0, { paint: paintSkeleton, banner: HOT, cloak: PLUM }), person(74, { paint: paintSkeleton, cloak: INDIGO, size: 0.97 }), other(128, { paint: paintBoneCamel, crown: true, cloak: RUST, box: BONES }), person(116, { paint: paintSkeleton, cloak: OLIVE, headless: true, size: 1.05 }),
        person(46, { paint: paintSkeleton, cloak: RUST, size: 0.62 }), other(126, { paint: paintBoneCamel, box: BONES }), person(104, { paint: paintSkeleton, cloak: PLUM, size: 0.94 }), other(66, { paint: paintBoneDog, box: { w: 140, h: 130, fx: 66, fy: 98, len: 30 } })] }
]
function feast(id) { return FEASTS.find(g => g.id === id) }
// how far the kings have come: 0 on the evening of 24 December, 13 on 6 January, null in the rest of the year. d: local time, in its UTC fields
function magiNight(d) {
    const e = new Date(d.getTime() - 43200000), m = e.getUTCMonth(), n = m === 11 ? e.getUTCDate() - 24 : m === 0 ? e.getUTCDate() + 7 : -1
    return n < 0 || n > 13 ? null : n + Math.max(0, Math.min(0.99, ((e.getUTCHours() + e.getUTCMinutes() / 60) - 5) / 14))
}
// New Year: seconds since midnight, from a minute and a half before to a quarter of an hour after; null in the rest of the year. d: local time, in its UTC fields
function newYear(d) { const y = d.getUTCFullYear() + (d.getUTCMonth() === 11 ? 1 : 0), s = (d.getTime() - Date.UTC(y, 0, 1)) / 1000; return s >= -90 && s < 900 ? s : null }
// the night between 31 October and 1 November
function halloween(d) { const e = new Date(d.getTime() - 43200000); return e.getUTCMonth() === 9 && e.getUTCDate() === 31 }
// the hut under the star: palm poles, a thatched roof, and a light inside
function hut() { return { prop: "draw", draw: (ctx, p, o) => {
    const [P] = spot(p, o), G = u => (P(u, 0)[1] - o.ground(P(u, 0)[0])) / o.k - 2
    ctx.fillStyle = lifeRgb(lifeMix([232, 158, 84], o.dark, 0.25)); lifePath(ctx, P, [[-50, G(-50)], [-50, 64], [50, 64], [50, G(50)]])
    lamp(ctx, P, Object.assign({}, o, { k: o.k * 2.6 }), 4, 34)
    ctx.fillStyle = lifeRgb(o.dark); lifePath(ctx, P, [[-26, G(-26)], [-30, 16, -28, 30, -22, 34], [-14, 32, -12, 14, -10, G(-10)]]); disc(ctx, P, -20, 40, 5.4 * o.k, o.dark)
    lifePath(ctx, P, [[-2, G(-2)], [-4, 12], [18, 12], [16, G(16)]]); disc(ctx, P, 9, 14, 4 * o.k, lifeMix(CREAM, o.dark, 0.2))
    lifePath(ctx, P, [[26, G(26)], [25, 26, 27, 44, 33, 46], [40, 44, 40, 20, 41, G(41)]]); disc(ctx, P, 33, 52, 5.4 * o.k, o.dark)
    for (const x of [-52, 52]) stroke(ctx, P, [[x, G(x)], [x * 0.97, 70]], 5 * o.k, o.dark)
    lifePath(ctx, P, [[-70, 60], [-40, 84, -16, 96, 0, 100], [18, 95, 44, 82, 70, 60], [40, 68, -40, 68, -70, 60]])
} } }
// the comet of the kings: head at (x, y), tail blown back and up
function paintComet(ctx, x, y, s) {
    for (const [a, l, w, f] of [[-2.45, 1, 0.13, 0.34], [-2.3, 0.72, 0.2, 0.2], [-2.56, 0.6, 0.05, 0.4]]) {
        const X = x + Math.cos(a) * l * s, Y = y + Math.sin(a) * l * s, g = ctx.createLinearGradient(x, y, X, Y), nx = -Math.sin(a) * w * s / 2, ny = Math.cos(a) * w * s / 2
        g.addColorStop(0, "rgba(255,236,196," + f + ")"); g.addColorStop(0.35, "rgba(250,220,176," + f * 0.4 + ")"); g.addColorStop(1, "rgba(240,206,170,0)")
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + (X - x) * 0.4 + nx * 0.5, y + (Y - y) * 0.4 + ny * 0.5, X + nx, Y + ny); ctx.lineTo(X - nx, Y - ny); ctx.quadraticCurveTo(x + (X - x) * 0.4 - nx * 0.5, y + (Y - y) * 0.4 - ny * 0.5, x, y); ctx.fill()
    }
    const g = ctx.createRadialGradient(x, y, 0, x, y, s * 0.2); g.addColorStop(0, "rgba(255,240,208,.75)"); g.addColorStop(0.12, "rgba(255,230,180,.3)"); g.addColorStop(0.35, "rgba(255,222,164,.09)"); g.addColorStop(0.65, "rgba(255,218,156,.025)"); g.addColorStop(1, "rgba(255,214,150,0)")
    ctx.fillStyle = g; ctx.fillRect(x - s * 0.2, y - s * 0.2, s * 0.4, s * 0.4)
    ctx.fillStyle = "#FFF6E0"; ctx.beginPath(); const R = s * 0.05, r = R * 0.16
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 - Math.PI / 2, d = i % 2 ? r : i % 4 ? R * 0.7 : R * 1.25; ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d) }
    ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.arc(x, y, R * 0.3, 0, 6.2832); ctx.fill()
}
