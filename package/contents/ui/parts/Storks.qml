import QtQuick
import "../lib/life.js" as Life
import "../lib/caravans.js" as Tales

// Storks in a V, on a clock of their own. Where there is water, a small flight may come down to drink; it leaves when somebody comes near
Item {
    id: storks
    readonly property real k: root.height / 1080 * 1.35
    readonly property bool ok: root.cfg.animations.storks && !root.calm && root.motion && root.elev > 0 && root.wind < 45 && !root.rain
    property bool flying: false
    property string phase: ""                      // "", then "down", "drink", "up"
    readonly property bool busy: flying && phase !== "drink"
    property bool thirsty: false
    property real lead: 0
    property real y0: 0.36
    property real age: 0
    property real stay: 0
    readonly property var spots: [[-0.36, 1], [0.6, -1], [-0.56, 1], [0.8, -1], [-0.76, 1]]
    readonly property real pk: oasis.k * 1.05
    readonly property int plane: oasis.plane
    readonly property bool calmWater: oasis.there && oasis.life.water > 0.3 && !worm.out && !(fennec.on && fennec.plane === plane && Math.abs(fennec.px - oasis.spot) < (oasis.r + 60) * oasis.k) && !root.folk(plane).some(x => Math.abs(x - oasis.spot) < (oasis.r + 260) * oasis.k)
    parent: phase === "" ? sky : root.standOn(plane, true); z: 1
    visible: flying
    onPhaseChanged: if (phase === "drink" && Math.random() < 0.5) fennec.next = Math.min(fennec.next, 2)      // it has seen them come down
    function start(drink) {
        thirsty = (drink || Math.random() < 0.6) && calmWater && oasis.spot > root.width * 0.2; phase = ""; flock.model = thirsty ? 5 : 9
        lead = -30 * k; y0 = 0.32 + Math.random() * 0.12; flying = true
    }
    Timer {
        running: storks.ok && !storks.flying; repeat: true; interval: 60000
        onTriggered: { if (vulture.visible) { interval = 40000; return } interval = 180000 + Math.random() * 240000; storks.start(false) }
    }
    function foot(i) { const w = oasis.water, s = spots[i]; return [oasis.x + oasis.width / 2 + s[0] * w.r, oasis.y + w.y + 5 * oasis.k] }
    Repeater {
        id: flock
        model: 9
        Bird { src: storkMap.texture; body: 1.8; k: storks.k * 0.8; heading: 0.1 }
    }
    Repeater {
        id: waders
        model: storks.phase === "" ? 0 : 5
        Item {
            id: wader
            required property int index
            property real open: 1
            property real sip: 0
            property bool down: false
            readonly property alias picture: easel
            readonly property string pose: [open.toFixed(2), sip.toFixed(2)].join()
            onPoseChanged: easel.requestPaint()
            visible: down
            x: storks.foot(index)[0]; y: storks.foot(index)[1]
            Canvas {
                id: easel
                readonly property real q: storks.pk * 1.5
                width: Math.ceil(110 * q); height: Math.ceil(100 * q); x: -55 * storks.pk; y: -92 * storks.pk; scale: 1 / 1.5; transformOrigin: Item.TopLeft
                onPaint: { const ctx = getContext("2d"), o = Object.assign(Tales.hourLight(root.elev), root.lifeOn(storks.plane), { k: q }); ctx.reset(); o.lightX = root.lifeC.lightX > wader.x ? 1e5 : -1e5
                    Tales.lit(ctx, 55 * q, o, () => Tales.paintWader(ctx, 55 * q, 92 * q, q, storks.spots[wader.index][1], o, wader.sip, wader.index, wader.open)) }
            }
        }
    }
    Item {      // and once more in the water, upside down (mirror.frag)
        parent: oasis.glass; visible: storks.visible
        Repeater {
            model: waders.model
            ShaderEffect {
                required property int index
                readonly property var w: { waders.count; return waders.itemAt(index) }
                readonly property var bands: oasis.bands
                property var src: w?.picture ?? oasis.picture
                property var pool: oasis.picture
                property vector4d cell: Qt.vector4d(0, 0, 1, 1)
                property vector4d over: Qt.vector4d(x / oasis.width, (y + bands.rows[3] - bands.tall[2]) / bands.deep, width / oasis.width, height / bands.deep)
                property real wet: bands.rows[3] / bands.deep
                visible: w?.visible ?? false
                width: 110 * storks.pk; height: 100 * storks.pk
                x: w ? w.x - 55 * storks.pk - oasis.x : 0; y: w ? w.y - oasis.y - 8 * storks.pk : 0
                fragmentShader: "../shaders/mirror.frag.qsb"
            }
        }
    }
    Connections {
        target: root; enabled: storks.flying
        function onBeat(dt) {
            const s = storks, k = s.k, ease = t => { t = root.clamp(t, 0, 1); return t * t * (3 - 2 * t) }; s.age += dt
            if (s.phase === "") { s.lead += 36 * k * dt; if (s.thirsty && s.lead > oasis.spot - 330 * k) { s.thirsty = false; if (s.calmWater) { s.phase = "down"; s.age = 0; s.stay = 25 + 35 * Math.random() } } }
            else if (s.phase === "down") s.lead += 36 * k * dt * Math.max(0, 1 - s.age / 8)
            else if (s.phase === "up") s.lead += 36 * k * dt
            const y = root.height * s.y0 + (0.5 - s.lead / root.width) * 30 * k; let landed = 0, risen = 0
            for (let i = 0; i < flock.count; i++) {
                const v = Life.storkAt(root.clock + 100, i, k), it = flock.itemAt(i), wd = s.phase === "" ? null : waders.itemAt(i), late = i * 0.55
                let q = 0, brake = 0                                       // q: 0 in the V, 1 on the ground
                if (s.phase === "down") { q = ease((s.age - late) / 7.5); brake = ease((s.age - late - 5.6) / 1.6); if (q >= 1) wd.down = true }
                if (s.phase === "drink") q = 1
                if (s.phase === "up") { const t = s.age - late * 0.5; wd.open = ease(t / 0.45); wd.sip *= Math.max(0, 1 - dt * 8); if (t > 0.45) wd.down = false; q = 1 - ease((t - 0.45) / 7); brake = 1 - ease((t - 0.45) / 2.2) }
                if (wd && wd.down && s.phase !== "up") { landed++; wd.open = Math.max(0, wd.open - dt / 0.8); const n = Math.sin(s.age * 0.5 + i * 2.1) + 0.6 * Math.sin(s.age * 0.23 + i); wd.sip += ((n > 0.1 && wd.open === 0 ? 1 : 0) - wd.sip) * Math.min(1, dt * 2.4) }
                if (q <= 0) risen++
                const g = q > 0 ? s.foot(i) : [0, 0], w = 2 * Math.PI * 2.4 * root.clock + i; it.visible = !(wd && wd.down)
                it.px = (s.lead + v.x) * (1 - q) + g[0] * q; it.py = (y + v.y) * (1 - q) + (g[1] - 34 * s.pk) * q; it.k = k * 0.8 * (1 - q) + 1.7 * s.pk * q
                it.a1 = v.a1 * (1 - brake) + brake * (0.75 + 0.5 * Math.sin(w)); it.a2 = v.a2 * (1 - brake) + brake * (0.9 + 0.5 * Math.sin(w - 0.7)); it.fold = v.fold; it.bank = v.bank
            }
            if (s.phase === "down" && landed === flock.count) s.phase = "drink"
            if (s.phase === "drink" && ((s.stay -= dt) < 0 || !s.calmWater) || s.phase === "down" && !s.calmWater && landed === flock.count) { s.phase = "up"; s.age = 0; s.lead = oasis.spot - 40 * k }
            if (s.phase === "up" && risen === flock.count) s.phase = ""
            if (s.lead > root.width + 260 * k) s.flying = false
        }
    }
}
