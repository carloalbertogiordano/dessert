import QtQuick
import "../lib/caravans.js" as Tales

// The cave of the scenes: the head comes out of the ground: cut at its level
Item {
    id: den
    property real front: 0
    readonly property real q: 1.02 * show.k
    visible: show.cave !== null && show.rise > 0.01
    clip: true
    x: Math.round(show.spot - 330 * q); width: Math.ceil(760 * q); height: Math.ceil(350 * q); y: Math.round(show.flat + 5 * show.k) - height
    ShaderEffect {
        width: parent.width; height: parent.height
        y: (1 - show.rise) * height; x: show.pour > 0 ? show.pour * 1.5 * show.k * Math.sin(root.clock * 47) : 0
        readonly property var look: { root.lifeC; return show.light(0, 0) }
        readonly property var jaw: Tales.jaw(show.open)
        function v3(c) { return Qt.vector3d(c[0] / 255, c[1] / 255, c[2] / 255) }
        property var src: caveTex
        property real fa: jaw[0]
        property real fb: jaw[1]
        property real fmix: jaw[2]
        property real glow: show.glow
        property real open: show.open
        property real pour: show.pour
        property real t: root.clock
        property real front: den.front
        property vector3d sand: v3(look.sand)
        property vector3d lit: v3(Tales.lifeMix(look.sand, [255, 232, 186], 0.12 + 0.1 * look.rimK))
        property vector3d dark: v3(Tales.lifeMix(Tales.lifeMix(look.sand, [92, 44, 58], 0.62), look.dark, 0.25 + 0.25 * look.dim))
        property vector3d tooth: v3(Tales.lifeMix([246, 230, 200], look.dark, 0.6 * look.dim))
        fragmentShader: "../shaders/cave.frag.qsb"
    }
}
