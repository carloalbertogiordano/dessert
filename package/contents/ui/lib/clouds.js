.pragma library
// Cloud painter shared by the preview page and the wallpaper (QML Canvas has the same 2D API).
// paintClouds(ctx, W, H, opt): opt = {cover 0..1, elev, sunX, horizonY, seed, virga 0..1, slant, W, shift, moonX, moonK}. Draws a band 2W wide that repeats every W.
const CLOUD_KEYS = [
    // elevation, body, lit rim, base shadow
    [-18, "#241814", "#3A2C26", "#1A110D"],
    [-8,  "#3A2830", "#6A4C58", "#24161A"],
    [-1,  "#8A6470", "#E8A27A", "#5A3E4A"],
    [6,   "#C49A86", "#F2C890", "#8A6A62"],
    [25,  "#E2D2BC", "#FFF6E6", "#B8A698"],
    [60,  "#EADDC8", "#FFFAF0", "#C4B4A4"]
];

function hexRgb(h) { return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)) }
function lerpHex(a, b, t) {
    const A = hexRgb(a), B = hexRgb(b)
    return A.map((v, i) => Math.round(v + (B[i] - v) * t))
}
function cloudTone(elev, i) {
    const k = CLOUD_KEYS
    if (elev <= k[0][0]) return hexRgb(k[0][i])
    for (let j = 1; j < k.length; j++)
        if (elev <= k[j][0]) return lerpHex(k[j - 1][i], k[j][i], (elev - k[j - 1][0]) / (k[j][0] - k[j - 1][0]))
    return hexRgb(k[k.length - 1][i])
}
function lerpRgb(a, b, t) { return a.map((v, i) => Math.round(v + (b[i] - v) * t)) }
function rgba(c, a) { return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + a + ")" }

function paintClouds(ctx, W, H, o) {
    const s = H / 1080
    let seed = o.seed || 5
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
    const body = cloudTone(o.elev, 1), rim = cloudTone(o.elev, 2), base = cloudTone(o.elev, 3)
    const night = Math.min(1, Math.max(0, (-o.elev - 4) / 8))
    const alpha = 0.94 - 0.12 * night

    // cirrus: thin tapered streaks, more of them when the sky is clear
    const nCirri = o.cover < 0.4 ? Math.round(2 + 6 * (0.4 - o.cover)) : 0
    for (let i = 0; i < nCirri; i++) {
        const x = rnd() * W, y = o.horizonY * (0.08 + rnd() * 0.3)
        const len = (220 + rnd() * 380) * s, th = (2 + rnd() * 3.5) * s
        for (const off of [-W, 0, W]) {
            ctx.fillStyle = rgba(rim, 0.38 * alpha)
            lens(ctx, x + off, y, len, th)
            ctx.fillStyle = rgba(rim, 0.22 * alpha)
            lens(ctx, x + off + len * 0.18, y + th * 2.2, len * 0.6, th * 0.7)
        }
    }

    // flat-bottomed cumulus, smaller and flatter towards the horizon
    const n = Math.round(o.cover * 10 + Math.max(0, o.cover - 0.6) * 12)
    for (let i = 0; i < n; i++) {
        const d = rnd()
        const y = o.horizonY * (0.2 + 0.62 * d)
        const w = (560 - 380 * d) * s * (0.75 + 0.5 * rnd())
        const x = rnd() * W
        const bumps = 3 + Math.floor(rnd() * 4)
        const circles = []
        for (let b = 0; b < bumps; b++) {
            const u = (b + 0.5) / bumps
            const r = w * (0.1 + 0.16 * Math.sin(Math.PI * u) * (0.7 + 0.6 * rnd())) * (1 - 0.35 * d)
            circles.push([(u - 0.5) * w * 0.86, -r * (0.35 + 0.25 * rnd()), r])
        }
        for (const off of [-W, 0, W]) {
            if (o.virga > 0) virga(ctx, x + off, y, w, circles, base, o, i)
            cumulus(ctx, x + off, y, w, circles, body, rim, base, o.sunX - ((x + off) % W))
        }
    }
}

function roundBar(ctx, x, y, w, h) {
    const r = h / 2
    ctx.beginPath()
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y)
    ctx.arc(x + w - r, y + r, r, -Math.PI / 2, Math.PI / 2)
    ctx.lineTo(x + r, y + h)
    ctx.arc(x + r, y + r, r, Math.PI / 2, 3 * Math.PI / 2)
    ctx.closePath(); ctx.fill()
}

function lens(ctx, x, y, len, th) {
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(x + len / 2, y - th * 2, x + len, y)
    ctx.quadraticCurveTo(x + len / 2, y + th * 0.6, x, y)
    ctx.closePath(); ctx.fill()
}

function cumulus(ctx, cx, by, w, circles, body, rim, base, toSun) {
    // all fills are opaque so overlapping circles merge into one silhouette
    const side = toSun < 0 ? -1 : 1
    const rMax = Math.max(...circles.map(q => q[2])), d = rMax * 0.13
    const blob = (dx, dy) => {
        ctx.beginPath()
        for (const [x, y, r] of circles) { ctx.moveTo(cx + x + dx + r, by + y + dy); ctx.arc(cx + x + dx, by + y + dy, r, 0, 2 * Math.PI) }
        ctx.fill()
    }
    ctx.save()
    ctx.beginPath(); ctx.rect(cx - w, by - 2 * w, 2 * w, 2 * w); ctx.clip()   // flat base
    ctx.fillStyle = rgba(rim, 1); blob(side * d, -d)                         // lit edge towards the sun
    ctx.fillStyle = rgba(body, 1); blob(0, 0)
    ctx.restore()
    ctx.save()
    ctx.beginPath(); ctx.rect(cx - w, by - rMax * 0.3, 2 * w, rMax * 0.3); ctx.clip()
    ctx.fillStyle = rgba(base, 1); blob(0, 0)                                // shaded underside
    ctx.restore()
}

// Virga: rain that evaporates in the dry air before it reaches the dunes
function virga(ctx, cx, by, w, circles, base, o, idx) {
    let seed = idx * 7919 + 13
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
    if (rnd() > 0.35 + 0.6 * o.virga) return
    const rMax = Math.max(...circles.map(q => q[2]))
    const room = o.horizonY * 0.86 - by
    const len = Math.min(room, rMax * (1.4 + rnd() * 1.6) * (0.6 + 0.6 * o.virga))
    if (len < 16) return
    const span = w * (0.45 + rnd() * 0.3), x0 = cx - span / 2 + (rnd() - 0.5) * w * 0.2
    const lines = Math.round(span / 7)
    ctx.lineWidth = Math.max(1, w / 420)
    // light caught by the falling water: the sun (its rim colour) by day, the moon by night
    const byDay = o.elev > -4
    const light = byDay ? cloudTone(Math.max(o.elev, -1), 2) : [240, 228, 205]
    const lightX = byDay ? o.sunX : o.moonX
    const lightK = byDay ? Math.min(1, (o.elev + 4) / 6) : o.moonK
    const W = o.W, shift = o.shift || 0
    for (let k = 0; k < lines; k++) {
        const x = x0 + span * (k + rnd() * 0.8) / lines
        const edge = Math.sin(Math.PI * (x - x0) / span)           // longer in the middle of the curtain
        const l = len * (0.35 + 0.65 * edge) * (0.75 + 0.5 * rnd())
        const sx = (((x + shift) % W) + W) % W                        // where the line is on screen now
        const near = Math.max(0, 1 - Math.abs(sx - lightX) / (W * 0.55))
        const f = lightK * (0.25 + 0.75 * near * near)
        const glint = rnd() < 0.18 ? 1.5 : 1                          // a few strands catch more light
        const lit = lerpRgb(base, light, Math.min(1, f * glint))
        const g = ctx.createLinearGradient(x, by, x + o.slant * l, by + l)
        g.addColorStop(0, rgba(base, 0.55))
        g.addColorStop(0.45, rgba(lit, 0.5 + 0.2 * f))
        g.addColorStop(1, rgba(lit, 0))
        ctx.strokeStyle = g
        ctx.beginPath(); ctx.moveTo(x, by - 2); ctx.lineTo(x + o.slant * l, by + l); ctx.stroke()
    }
}
