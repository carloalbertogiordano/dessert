import QtQuick

// Something painted once and kept as a texture only: as soon as the graphics chip has it, the canvas and its copies in memory are thrown away
Item {
    id: baked
    property var paint: null                       // function (ctx)
    property var key: null                         // a new value: paint it again
    property bool on: true                         // false: not needed now, nothing is painted
    property bool keep: false                      // it is about to change again: do not throw the canvas away
    property int delay: 1                          // ms before painting, so that many of them do not come all together
    property url through: ""                       // a shader the picture passes through on its way, and what it wants to know (ripples.frag)
    property real y0: 0
    property real span: 1
    property vector3d crest: Qt.vector3d(1, 1, 1)
    property bool view: false                      // to be shown, now or later: what is never drawn is never taken
    property alias mipmap: tex.mipmap
    property bool ready: false
    readonly property alias texture: tex
    property bool shown: false                     // seen as it is, not only by a shader
    property bool fresh: true                      // the last picture is in the texture
    onKeyChanged: turn.restart()
    onOnChanged: turn.restart()
    onKeepChanged: if (!keep) turn.restart()
    onWidthChanged: turn.restart()
    onHeightChanged: turn.restart()
    Timer { id: turn; interval: baked.delay; running: true; onTriggered: { if (root.held) { turn.restart(); return }      // not while the desktops slide
        if (!baked.on || !baked.paint || baked.width < 2 || baked.height < 2) return; if (easel.item) easel.item.requestPaint(); else easel.active = true; baked.fresh = false } }
    Item {
        id: box
        anchors.fill: parent
        Loader {
            id: easel
            active: false
            sourceComponent: Canvas {
                id: canvas
                width: baked.width; height: baked.height; visible: baked.through.toString() === ""
                property bool drawn: false
                onPaint: { if (!baked.on || !baked.paint) return; const ctx = getContext("2d"); ctx.reset(); baked.paint(ctx); drawn = true }
                onPainted: if (drawn) { tex.scheduleUpdate(); baked.ready = true }
            }
        }
        Loader {
            active: baked.through != "" && easel.item !== null; anchors.fill: parent
            sourceComponent: ShaderEffect {
                property var src: easel.item
                property real y0: baked.y0
                property real span: baked.span
                property vector3d crest: baked.crest
                property vector2d size: Qt.vector2d(root.width, root.height)
                property real s: root.height / 1080
                blending: false; fragmentShader: baked.through
            }
        }
    }
    ShaderEffectSource {
        id: tex
        sourceItem: box; hideSource: true; visible: baked.shown || baked.view && !baked.fresh; opacity: baked.shown ? 1 : 0.01; live: false; smooth: true
        width: baked.width; height: baked.height; textureSize: Qt.size(Math.ceil(baked.width), Math.ceil(baked.height))
        onScheduledUpdateCompleted: { baked.fresh = baked.ready; if (baked.ready && !turn.running && !baked.keep) Qt.callLater(() => { easel.active = false }) }
    }
}
