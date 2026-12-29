import QtQuick

// The light of a lamp that flies: a halo in the air, where this item stands, and what falls on the dunes below (on lightStage and frontLight, over the sand and under the walkers)
Item {
    id: glow
    property real px: 0                            // the lamp, on the screen
    property real py: 0
    property real ground: root.height * 0.6        // the sand under it
    property real strength: 0                      // 0-1
    property color hue: "#FFE0B0"
    property real reach: root.height * 0.24        // how far the halo goes
    visible: strength > 0.01
    component Part: ShaderEffect {
        property real on: 0
        property var src: (root.river ? wetMap : dryMap).texture
        property real k: glow.strength
        property vector2d lamp: Qt.vector2d(glow.px, glow.py)
        property vector4d box: Qt.vector4d(x, y, width, height)
        property vector4d map: Qt.vector4d(0, 0, 1, 1)
        property vector3d hue: Qt.vector3d(glow.hue.r, glow.hue.g, glow.hue.b)
        visible: glow.visible
        fragmentShader: "../shaders/glow.frag.qsb"
    }
    Part { width: 2 * glow.reach; height: width; x: glow.px - glow.reach; y: glow.py - glow.reach }
    component Cast: Part {      // the higher the lamp, the wider and weaker what it throws on the sand
        property DuneMap dunes
        readonly property real up: Math.max(0, glow.ground - glow.py) / root.height
        src: dunes.texture; map: Qt.vector4d(0, dunes.y, dunes.width, dunes.height)
        k: glow.strength / (1 + 6 * up * up); lamp: Qt.vector2d(glow.px, glow.ground + 0.03 * root.height)
        width: 2 * glow.reach * (1.1 + 1.6 * up); height: width * 0.7; x: glow.px - width / 2; y: lamp.y - height / 2
        visible: glow.visible && dunes.ready
    }
    Cast { parent: lightStage; on: 1; dunes: (root.river ? wetMap : dryMap) }
    Cast { parent: frontLight; on: 2; dunes: frontMap }
}
