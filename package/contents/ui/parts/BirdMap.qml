import QtQuick
import "../lib/life.js" as Life

// birds painted flat from above; bird.vert gives them wings that curve, bank and beat
Item {
    id: map
    property bool stork: false
    readonly property alias tex: mapTex
    readonly property string key: JSON.stringify([root.lifeC.light, root.lifeC.dark])
    Canvas {
        id: mapCanvas
        width: 264; height: 360
        property string key: map.key
        onKeyChanged: requestPaint()
        onPaint: { const ctx = getContext("2d"); ctx.reset(); Life.paintBirdMap(ctx, width, root.lifeC, map.stork) }
    }
    ShaderEffectSource { id: mapTex; sourceItem: mapCanvas; hideSource: true; visible: false; mipmap: true; smooth: true; width: 264; height: 360 }
}
