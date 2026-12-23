import QtQuick
import "../lib/caravans.js" as Tales

// The visitors' ship and its beam: where the scene says (visitors, in lib/caravans.js). part 0: the beam, behind whoever it lifts; 1: the ship, in front
Item {
    id: saucer
    property int part: 0
    readonly property var s: { show.t; return show.acts?.find(a => a.prop === "saucer") ?? null }
    readonly property real k: show.k
    readonly property real px: { show.t; return s ? show.at + s.x * k : 0 }
    readonly property real ground: s ? root.skyline(root.clamp(px, 0, root.width), show.plane) : 0
    readonly property real py: { show.t; return s ? ground - s.y * k : 0 }
    anchors.fill: parent; visible: s !== null
    Baked {
        id: art
        readonly property real q: saucer.k * 1.4
        on: saucer.s !== null; width: Math.ceil((saucer.part ? 400 : 260) * q); height: Math.ceil((saucer.part ? 240 : 290) * q); key: [on, q]
        paint: ctx => saucer.part ? Tales.paintSaucer(ctx, width / 2, height / 2, q) : Tales.paintBeam(ctx, width / 2, 0, q, 260)
    }
    ShaderEffect {
        visible: art.ready && tall > 0
        readonly property real tall: { show.t; return saucer.part ? 1 : saucer.s?.beam ?? 0 }
        property var src: art.texture
        property vector4d cell: Qt.vector4d(0, saucer.part ? 0 : 1 - tall, 1, tall)      // the beam comes down like a blade
        width: art.width / 1.4; height: art.height / 1.4 * tall; x: saucer.px - width / 2; y: saucer.part ? saucer.py - height / 2 : saucer.py + 8 * saucer.k
        rotation: { show.t; return saucer.part ? saucer.s?.tilt ?? 0 : 0 }
        fragmentShader: "../shaders/sprite.frag.qsb"
    }
}
