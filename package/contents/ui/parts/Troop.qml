import QtQuick
import "../lib/caravans.js" as Tales
import "../lib/life.js" as Life

// A group on the move: a caravan, or an actor of a scene. Every member is painted once in all its poses, on a sheet
// shared by its twins; from then on the graphics chip moves it. In a scene, whoever stands still, changes pace or makes
// a gesture has a small canvas of its own, painted again only when the pose changes.
Item {
    id: troop
    property var crew: null                        // { units } as in lib/caravans.js
    property int plane: 1                          // Dunes.planes()
    property real k: root.lifeK * root.sizeOn(plane)
    readonly property real fine: k > root.lifeK ? 1.1 : 1.5      // painted larger than shown, for clean edges; the big ones need less
    property real lead: 0                          // x of the leader
    property real walked: 0
    property int dir: 1
    property real lift: 0
    property real wind: root.wind
    property real edge: 1e9                        // nobody is seen past this x
    property var ground: x => root.skyline(x, plane)
    property var act: null                         // the actor to follow; without it: the caravan, always walking
    property var pace: ({ v: 1, run: undefined })  // what the sheets are painted for: units per second, share of a gallop
    property bool sheeted: true
    property bool steady: true
    property int tick: 0
    property var pool: null                        // the water they stand beside (parts/Pool.qml)
    signal stir(real dt)
    readonly property bool settled: { for (let i = 0; i < sheets.count; i++) { const s = sheets.itemAt(i); if (!s?.ready || !s.fresh) return false } return true }
    readonly property var layout: crew ? Tales.cast(crew, 1).units : []
    readonly property var cast: crew ? Tales.cast(crew, pace.v, pace.run) : { sheets: [], units: [] }
    readonly property var look: Object.assign(Tales.hourLight(root.elev), root.lifeOn(plane))
    readonly property int sun: look.lightX > root.width / 2 ? 1 : -1
    readonly property string light: JSON.stringify([look.dark, look.rim, Math.round(look.rimK * 10), look.dim.toFixed(2), look.glow.toFixed(1), sun])

    function follow(a, at, dt) {
        const back = visible; act = a; visible = !a.hide; if (a.hide) return
        dir = a.face ? a.dir * a.face : a.dir; lift = a.lift || 0
        lead = at + a.x * k; edge = a.until === undefined ? 1e9 : at + a.until * k
        const run = a.run || 0, even = a.go > 0.97 && Math.abs((a.r === undefined ? run : a.r) - run) < 0.06
        if (even && (!sheeted || Math.abs(run - pace.run) > 0.06)) { pace = { v: Math.max(5, a.v), run: run }; sheeted = true }
        steady = even; tick++
        for (let i = 0; i < walkers.count; i++) walkers.itemAt(i)?.turn(back ? dt : 1e3)      // just come on stage: already facing the right way
        stir(dt)
    }

    // a caravan on its way: whoever makes a gesture is drawn by hand, the others stay on their sheets. null: all as before
    function gesture(a, dt) { act = a; steady = !a || a.go > 0.97; tick++; if (!a) return; for (let i = 0; i < walkers.count; i++) walkers.itemAt(i)?.turn(dt); stir(dt) }

    Repeater {
        id: sheets
        model: troop.sheeted ? troop.cast.sheets : []
        Baked {
            required property var modelData
            required property int index
            readonly property real q: troop.k * (modelData.w < 130 ? 1.6 : troop.fine)      // the small ones are cheap, and show every jag
            width: Math.ceil(modelData.cols * modelData.w * q); height: Math.ceil(modelData.frames / modelData.cols * modelData.h * q)
            key: q + troop.light + troop.dir
            delay: 1 + 60 * index      // one at a time: no hiccup
            paint: ctx => Tales.paintSheet(ctx, Object.assign({}, troop.look, { k: q, wind: root.wind, t: 0, sun: troop.sun * troop.dir }), modelData)
        }
    }
    ShaderEffectSource { id: blank; width: 1; height: 1; visible: false }      // a shader wants a texture even while it is not seen
    Repeater {
        id: walkers
        model: troop.layout
        Item {
            id: walker
            required property var modelData
            required property int index
            readonly property real k: troop.k
            readonly property var u: troop.crew?.units[index] ?? s.u
            readonly property int page: troop.cast.units[index]?.sheet ?? -1
            readonly property var s: troop.cast.sheets[page] ?? Tales.nobody()
            readonly property var pose: { troop.tick; return troop.act ? Tales.poseOf(troop.act, index, u) : null }
            readonly property var paper: { sheets.count; const p = sheets.itemAt(page); return p && p.ready ? p.texture : null }      // count: look again once the sheets are there
            readonly property bool alive: troop.act !== null && (!troop.steady || pose !== null || paper === null || yaw !== side)
            readonly property bool drawn: alive && byHand.item !== null && byHand.item.done      // until then the sheet stays: no blink
            // the ground under it: a beast leans with the slope, a person only when lying down
            readonly property real cx: troop.lead - troop.dir * (modelData.off - (pose?.hound?.step ?? 0)) * k + (pose?.dx ?? 0) * k      // dx: a few steps of their own
            readonly property real leaning: s.lean > 0 ? 1 : pose?.lie ?? 0
            readonly property real half: (s.lean || 35) * k
            readonly property bool near: cx > -130 * k && cx < root.width + 130 * k && cx < troop.edge
            // worked out in one go: as a chain of properties each of them would be reckoned again for every link before it. Nothing for whoever is out of sight
            readonly property var stand: {
                if (!near) return { y: 0, tilt: 0 }
                const l = leaning, a = troop.ground(l > 0 ? cx - half : cx), b = l > 0 ? troop.ground(cx + half) : a
                return { y: (a + b) / 2 - (troop.lift + (u.up || 0)) * k, tilt: l > 0 ? Math.atan2(b - a, 2 * half) * l : 0 }
            }
            readonly property alias sprite: sheet
            readonly property var hand: byHand.item
            readonly property var ties: drawn ? byHand.item.ties : Tales.sheetTies(s, sheet.frame)
            readonly property int side: pose?.dir ?? troop.dir
            property real yaw: side                // 1 = facing right, -1 = left; turning takes a moment
            readonly property int facing: yaw < 0 ? -1 : 1
            function turn(dt) { yaw = Tales.swing(yaw, side, u, dt) }
            function tie(u, v) {                      // body units -> screen
                const c = Math.cos(stand.tilt), n = Math.sin(stand.tilt); u *= facing
                return Qt.point(cx + (u * c + v * n) * k, stand.y + (u * n - v * c) * k)
            }
            x: cx; y: stand.y; z: -index
            visible: near
            rotation: stand.tilt * 180 / Math.PI; transformOrigin: Item.TopLeft
            ShaderEffect {
                id: sheet
                readonly property var s: walker.s
                readonly property int frame: { if (!walker.near) return 0; troop.tick; return Tales.sheetFrame(s, walker.modelData.seed, troop.act ? Tales.sheetWalk(troop.act, walker.u, troop.pace.run) * walker.k : troop.walked, walker.k) }
                property var src: walker.paper ?? blank
                property vector4d cell: { const w = 1 / s.cols, h = s.cols / s.frames, c = frame % s.cols, r = Math.floor(frame / s.cols); return walker.facing > 0 ? Qt.vector4d(c * w, r * h, w, h) : Qt.vector4d((c + 1) * w, r * h, -w, h) }
                visible: walker.paper !== null && !walker.drawn
                width: s.w * walker.k; height: s.h * walker.k
                x: -(walker.facing > 0 ? s.fx : s.w - s.fx) * walker.k; y: -s.fy * walker.k
                fragmentShader: "../shaders/sprite.frag.qsb"
            }
            Loader {
                id: byHand
                active: walker.alive && walker.visible && troop.visible
                sourceComponent: Canvas {
                    id: still
                    readonly property real q: walker.k * troop.fine
                    readonly property real half: Math.max(walker.s.fx, walker.s.w - walker.s.fx, 100) + 10      // room for whoever lies down
                    property bool begun: false
                    property bool done: false
                    property string key: ""
                    property real age: 0
                    property var ties: [0, 0, 0, 0]
                    width: Math.ceil(2 * half * q); height: Math.ceil((walker.s.fy + 24) * q)
                    x: -half * walker.k; y: -walker.s.fy * walker.k
                    scale: 1 / troop.fine; transformOrigin: Item.TopLeft
                    function stir(dt) {
                        const a = troop.act, now = [a.walked.toFixed(1), (a.gait || 0).toFixed(1), a.go.toFixed(2), (a.r || 0).toFixed(2), walker.yaw, JSON.stringify(walker.pose, (n, v) => typeof v === "number" ? Math.round(v * 200) : v)].join()
                        age += dt; if (now === key ? age < 0.25 && !walker.pose?.wave && !walker.pose?.hop : age < 0.09 && troop.layout.length > 12) return      // standing, only the cloth stirs; in a crowd every other beat is enough
                        key = now; age = 0; requestPaint()
                    }
                    Component.onCompleted: age = 0.25 * ((walker.index * 0.37) % 1)
                    Connections { target: troop; function onStir(dt) { still.stir(dt) } }
                    onPaint: {
                        const ctx = getContext("2d"); ctx.reset(); if (!troop.act) return
                        const o = Object.assign({}, troop.look, { k: q, wind: troop.wind, t: root.clock, sun: troop.sun }, walker.pose || {}, { dir: walker.facing, yaw: walker.yaw })
                        ties = Tales.paintPose(ctx, o, troop.act, walker.u, walker.modelData.seed, half * q, walker.s.fy * q); begun = true
                    }
                    onPainted: if (begun) done = true
                }
            }
        }
    }
    // their feet in the water: the same picture once more, upside down
    Item {
        parent: troop.pool?.glass ?? troop; visible: troop.visible
        Repeater {
            model: troop.pool ? troop.layout : []
            ShaderEffect {
                required property int index
                readonly property var w: { walkers.count; return walkers.itemAt(index) }
                readonly property var hand: w && w.drawn ? w.hand : null
                visible: w !== null && w.visible && (hand !== null || w.sprite.visible) && Math.abs(w.x - troop.pool.spot) < (troop.pool.r + 160) * troop.k
                property var src: hand ?? w?.sprite.src ?? blank
                property var pool: troop.pool?.picture ?? blank
                property vector4d cell: hand || !w ? Qt.vector4d(0, 0, 1, 1) : w.sprite.cell
                readonly property var bands: troop.pool.bands
                readonly property real skip: bands.rows[3] - bands.tall[2]      // from the scene to the band of the water
                property vector4d over: Qt.vector4d(x / troop.pool.width, (y + skip) / bands.deep, width / troop.pool.width, height / bands.deep)
                property real wet: bands.rows[3] / bands.deep
                width: hand ? hand.width / troop.fine : w ? w.sprite.width : 1; height: hand ? hand.height / troop.fine : w ? w.sprite.height : 1
                x: w ? w.x + (hand ?? w.sprite).x - troop.pool.x : 0; y: w ? 2 * troop.pool.axis - (w.y + (hand ?? w.sprite).y - troop.pool.y) - height : 0
                fragmentShader: "../shaders/mirror.frag.qsb"
            }
        }
    }
    // lead ropes: a slack curve painted once, stretched from each muzzle to the walker ahead
    Repeater {
        model: troop.layout
        Canvas {
            required property var modelData
            required property int index
            readonly property var from: { walkers.count; return modelData.rope ? walkers.itemAt(index) : null }
            readonly property var ahead: { walkers.count; return modelData.rope ? walkers.itemAt(index - 1) : null }
            readonly property var line: {      // from the muzzle to the saddle ahead; left end first, or it would sag upwards
                if (!visible) return { x: 0, y: 0, long: 1, turn: 0 }
                const m = from.tie(from.ties[0], from.ties[1]), n = ahead.tie(ahead.ties[2], ahead.ties[3]), a = m.x < n.x ? m : n, b = m.x < n.x ? n : m
                return { x: a.x, y: a.y - 2, long: Math.hypot(b.x - a.x, b.y - a.y), turn: Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI }
            }
            readonly property string ink: JSON.stringify(troop.look.dark)
            onInkChanged: requestPaint()
            onWidthChanged: requestPaint()
            visible: from !== null && ahead !== null && from.visible && ahead.visible
            antialiasing: true
            width: Math.ceil(62 * troop.k); height: Math.ceil(16 * troop.k)
            x: line.x; y: line.y
            transform: [
                Scale { xScale: line.long / width },
                Rotation { origin.y: 2; angle: line.turn }
            ]
            onPaint: {
                const ctx = getContext("2d"); ctx.reset()
                ctx.strokeStyle = Life.lifeRgb(troop.look.dark, 0.85); ctx.lineWidth = Math.max(0.6, 1.1 * troop.k)
                ctx.beginPath(); ctx.moveTo(0, 2); ctx.quadraticCurveTo(width / 2, 2 + 20 * troop.k, width, 2); ctx.stroke()
            }
        }
    }
}
