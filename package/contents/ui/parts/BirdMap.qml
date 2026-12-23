import QtQuick
import "../lib/life.js" as Life

// birds painted flat from above; bird.vert gives them wings that curve, bank and beat
Baked {
    property bool stork: false
    width: 264; height: 360; mipmap: true
    key: JSON.stringify([root.lifeC.light, root.lifeC.dark])
    paint: ctx => Life.paintBirdMap(ctx, width, root.lifeC, stork)
}
