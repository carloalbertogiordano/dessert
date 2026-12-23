import QtQuick
import "../lib/caravans.js" as Tales

// The visitors' ship and its beam: where the scene says (visitors, in lib/caravans.js). part 0: the beam, behind whoever it lifts; 1: the ship, in front
Item {
    id: saucer
    property int part: 0
    readonly property var s: { show.t; return show.acts?.find(a => a.prop === "saucer") ?? null }
    readonly property real k: show.k
    readonly property real px: { show.t; return s ? show.at + s.x * k : 0 }
    readonly property real ground: s ? root.skyline(show.at + s.over * k, show.plane) : 0      // of the place it goes to: over the dunes on its way it does not follow the ground
    readonly property real py: { show.t; return s ? ground - s.y * k : 0 }
    anchors.fill: parent; visible: s !== null
    Glow { px: saucer.px; py: saucer.py; ground: saucer.ground; hue: "#A8FFD0"; reach: 330 * saucer.k; strength: { show.t; return saucer.s && !saucer.s.hide && saucer.part === 0 ? 0.6 + 0.3 * saucer.s.beam : 0 } }
    Baked {
        id: art
        readonly property real q: saucer.k * 1.4
        readonly property int poses: saucer.part ? 6 : 1      // of its turn round itself
        on: saucer.s !== null; width: Math.ceil((saucer.part ? 240 * poses : 260) * q); height: Math.ceil((saucer.part ? 240 : 290) * q); key: [on, q]
        paint: ctx => { if (saucer.part) for (let i = 0; i < poses; i++) Tales.paintSaucer(ctx, (i + 0.5) * 240 * q, height / 2, q, i / poses); else Tales.paintBeam(ctx, width / 2, 0, q, 260) }
    }
    ShaderEffect {
        visible: art.ready && tall > 0
        readonly property real tall: { show.t; return saucer.part ? 1 : saucer.s?.beam ?? 0 }
        property var src: art.texture
        property vector4d cell: Qt.vector4d(spin / art.poses, saucer.part ? 0 : 1 - tall, 1 / art.poses, tall)      // the beam comes down like a blade
        readonly property int spin: { show.t; return Math.floor(show.t * 9) % art.poses }
        width: art.width / art.poses / 1.4; height: art.height / 1.4 * tall; x: saucer.px - width / 2; y: saucer.part ? saucer.py - height / 2 : saucer.py + 8 * saucer.k
        rotation: { show.t; return saucer.part ? saucer.s?.tilt ?? 0 : 0 }
        fragmentShader: "../shaders/sprite.frag.qsb"
    }
}
