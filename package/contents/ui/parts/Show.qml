import QtQuick
import "../lib/dunes.js" as Dunes
import "../lib/caravans.js" as Tales
import "../lib/config.js" as Conf

Item {
    id: show
    anchors.fill: parent
    property var ev: null
    property var acts: null
    property real t: 0
    property real at: 0                            // screen x of the scene's origin
    property real k: root.lifeK
    property real y0: 0
    property real spot: 0                          // where the ground is levelled, for the cave or the pool
    property real flat: 0
    property real r: 0
    readonly property bool on: ev !== null
    readonly property real span: 1600              // scene units the scripts reckon with
    readonly property var cave: acts ? acts.find(a => a.rise !== undefined) || null : null
    property real rise: 0
    property real open: 0
    property real glow: 0
    property real pour: 0
    property real storm: 0
    property var cast: []                          // the actors that are not props
    property rect board: Qt.rect(0, 0, 0, 0)       // the part of the screen the props need
    property var seen: { try { return JSON.parse(root.wall.configuration.Seen || "{}") } catch (e) { return {} } }
    opacity: 0
    function look(dx, dy) {
        const c = root.lifeC, h = Tales.hourLight(root.elev), st = Dunes.lightState(root.duneOpts()), hz = root.duneOpts().horizon
        return Object.assign({ k: root.lifeK, wind: root.wind, t: root.clock, sand: Dunes.duneMix(st.lit, hz, 0.12), ground: X => root.skyline(X + dx) - dy }, c, h, { lightX: c.lightX - dx })
    }
    function sky() { return [0, 3].map(i => { const c = root.skyColor(i); return [Math.round(c.r * 255), Math.round(c.g * 255), Math.round(c.b * 255)] }) }
    // the ground made level around x: it takes the lowest height there, so that nothing floats
    function level(x, r) { if (!(r > 0)) return root.skyline(x); let m = 0; for (let i = -8; i <= 8; i++) m = Math.max(m, root.skyline(x + i / 8 * r * 1.05 * root.lifeK)); return m }
    function levelled(X, x, y, r) { const q = Tales.lifeStep(Math.abs(X - x) / root.lifeK, r * 1.1, r * 1.8); return q >= 1 ? root.skyline(X) : y + (root.skyline(X) - y) * q }
    // the flattest stretch in sight, clear of the front dune and of the camp; chance > 0 lets other good places win now and then
    function place(chance) {
        const L = root.field.layers, k = root.lifeK; let best = root.width / 2, cost = 1e9
        for (let x = root.width * 0.24; x < root.width * 0.78; x += 20) {
            let lo = 1e9, hi = 0, c = 0
            for (let i = -10; i <= 10; i++) { const X = x + i * 48 * k, y = root.skyline(X); lo = Math.min(lo, y); hi = Math.max(hi, y)
                for (let j = 3; j < L.length; j++) { const e = L[j].crestAt(Math.round(X / 2) * 2); if (e > y + 2) c += 3 * Math.max(0, y + 90 * k - e) } }
            c += (hi - lo) * 6; if (camp.visible) c += Math.max(0, 900 * k - Math.abs(x - camp.spot)); if (oasis.there && chance > 0) c += Math.max(0, 800 * k - Math.abs(x - oasis.spot))
            c *= 1 + chance * Math.random(); if (c < cost) { cost = c; best = x }
        }
        return best
    }
    // ---- which one: the hard and the fabulous ones spaced as the settings say ----
    readonly property var rare: Conf.rare()
    function fits(id) {
        if (!Conf.wants(root.cfg, id)) return false
        const day = root.elev > 4, pool = oasis.there && oasis.life.water > 0.3
        if (id === "flying_carpet") return root.nightness > 0.6 && moonItem.visible && root.cloud < 0.7
        if (id === "forty_thieves" || id === "cave_of_wonders") return day || root.elev < -8
        if (id === "sunbather") return root.elev > 10 && root.cloud < 0.6 && !root.rain
        if (id === "sandstorm") return day && root.wind > 22
        if (id === "mirage" || id === "camel_knows") return shimmer.heat > 0 && root.cloud < 0.25 && (id === "mirage" || pool)
        if (id === "watering") return day && pool
        return day
    }
    function choose() {
        const now = Date.now(), D = 86400000, L = Tales.scenes().map(e => e.id).filter(fits)
        const R = now - (seen.last || 0) >= root.cfg.frequency.rare_every_hours * D / 24 ? L.filter(id => rare.includes(id) && now - (seen[id] || 0) >= root.cfg.frequency.same_rare_after_days * D) : []
        const C = R.length ? R : L.filter(id => !rare.includes(id) && id !== seen.common)
        return C.length ? C[Math.floor(Math.random() * C.length)] : ""
    }
    function play(id) {
        const e = Tales.scenes().find(e => e.id === id); if (!e || on || !root.field.layers.length) return false
        const A = e.start(span), pool = A.find(a => a.prop === "pool"), hole = A.find(a => a.rise !== undefined), C = root.lifeK
        let tall = 0; k = C; r = 0; y0 = 0; at = 0
        if (id === "flying_carpet") {                    // round the real moon, at its size
            A[0].hide = true; const up = moonItem.visible, mx = up ? moonItem.x + moonItem.width / 2 : root.width * 0.6, my = up ? moonItem.y + moonItem.height / 2 : root.height * 0.2
            k = moonItem.r / 46; at = mx - span * 0.55 * k; y0 = Math.round(my - 98 * k)
        } else {
            const bed = pool ? (oasis.there ? oasis.bed : Dunes.findBasin(root.width, root.field, C, null)) : null; r = pool ? bed?.r ?? 300 : hole ? 300 : 0
            const mid = pool ? pool.x : hole ? hole.x : span / 2; spot = bed ? bed.x : place(0.5); at = spot - mid * C; flat = bed ? bed.y : level(spot, r)
            if (pool) { pool.r = r; pool.life = oasis.there ? Object.assign({}, oasis.life, { rain: 0 }) : Tales.standing(); oasis.busy = oasis.there }
            let top = flat - (hole ? 440 : 250) * C, low = flat + 120 * C
            for (let X = 0; X <= root.width; X += 40) { const y = root.skyline(X); top = Math.min(top, y - 190 * C); low = Math.max(low, y + 20 * C) }
            y0 = Math.round(top); tall = Math.ceil(low - top)
        }
        if (id === "flying_carpet") tall = Math.ceil(330 * k)
        const [a, b] = Tales.reach(e, span), left = Math.max(0, Math.floor(at + a * k)); board = Qt.rect(left, y0, Math.max(1, Math.min(root.width, Math.ceil(at + b * k)) - left), tall)
        const s = Object.assign({}, seen), now = Date.now(); if (rare.includes(id)) s[id] = s.last = now; else s.common = id
        seen = s; root.keep("Seen", JSON.stringify(s))
        t = 0; storm = 0; acts = A; ev = e; cast = A.filter(a => !a.prop); console.warn("dessert: scene", id); return true
    }
    function finish() {
        const c = acts.find(a => (a.prop === "cairn" || a.prop === "bones") && !a.hide)
        if (c && (c.k === undefined || c.k > 0.5)) root.keep("Relic", [c.prop, ((at + c.x * k) / root.width).toFixed(4), Date.now()].join("|"))
        ev = null; acts = null; cast = []; storm = 0; oasis.busy = false; opacity = 0
        caravan.who = null; caravan.wait = 150 + Math.random() * 300; caravan.walked = root.width + caravan.len + 1
    }
    // at night there are no caravans to count: now and then a tale, when one is due
    Timer { running: root.motion && !root.calm && root.elev < -8; repeat: true; interval: 30000; onTriggered: if (!root.taken && Math.random() < 0.03) { const id = show.choose(); if (show.rare.includes(id)) show.play(id) } }
    // "forty_thieves", "caravan:elefanti" or "oasis:12": seen at once (dessert show)
    readonly property string ask: root.wall.configuration.ShowEvent ?? ""
    onAskChanged: later.restart()
    Timer {
        id: later; interval: 1500; running: true
        onTriggered: {
            if (show.ask === "" || show.ask[0] === "-") return
            const [a, b] = show.ask.split(":"); root.keep("ShowEvent", "-" + Date.now())      // always a new value: one equal to what was loaded is not written, and the scene would play again at the next login
            if (a === "oasis") { root.oasisTry = b === undefined || b === "" ? -1 : Number(b); return }
            if (a === "magi") { root.magiTry = b === undefined || b === "" ? -1 : Number(b); return }
            if (a === "caravan") { if (!show.on) { const g = Tales.groups().concat(Tales.feast("birthday")).find(g => g.id === b); if (g) caravan.depart(b === "merchants" ? null : g) } return }
            if (show.on) show.finish()
            show.play(a)
        }
    }
    Connections {
        target: root; enabled: show.on
        function onBeat(dt) {
            const e = show.ev, A = show.acts; show.t += dt
            if (show.t > e.long) { show.finish(); return }
            e.step(A, show.t, dt, show.span)
            show.opacity = root.clamp(Math.min(show.t, e.long - show.t) / 2, 0, 1) * (1 - (A.veil || 0))      // a night goes by: they fade and come back
            const c = show.cave; if (c) { show.rise = c.rise; show.open = c.open; show.glow = c.glow * (0.86 + 0.14 * Math.sin(root.clock * 5) * Math.sin(root.clock * 3.1)); show.pour = c.pour }
            show.storm = A.storm || 0
            for (let i = 0; i < troops.count; i++) troops.itemAt(i).follow(show.cast[i], show.at, dt)
            back.stir(); front.stir()
        }
    }
    Image { id: caveTex; source: show.cave ? "../images/cave.png" : ""; visible: false; smooth: true }
    Cave {}
    Board { id: back; plane: show.cast.length ? "back" : "" }
    Repeater {
        id: troops
        model: show.cast.length
        Troop {
            required property int index
            crew: show.cast[index]?.c ?? null; sheeted: false; steady: false; visible: false
            ground: X => show.r > 0 ? show.levelled(X, show.spot, show.flat, show.r) : root.skyline(X)
            wind: root.wind + 45 * show.storm
        }
    }
    Board { id: front; plane: "front"; idle: !show.cast.length }
    Cave { front: 1 }
}
