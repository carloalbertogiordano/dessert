import QtQuick
import "../lib/lands.js" as Lands

// The far and middle dunes with what stands among them, one picture for each landscape in use. The one on the screen follows the light minute by minute; the others degree by degree, taking turns,
// and catch up as soon as they are needed
Baked {
    property string land: ""
    readonly property bool here: root.land === land
    readonly property var field: Lands.hasRiver(land) ? root.wetField : root.dryField
    readonly property int low: { let m = 0; const F = root.dryField.layers[4]; if (F) for (let x = 0; x <= root.width; x += 16) m = Math.max(m, F.crestAt(x)); return Math.min(root.height, Math.ceil(m) + 8) }      // the great dune covers the rest
    view: true; shown: here && ready
    y: root.backTop(land); width: root.width; height: Math.max(0, low - y)
    delay: root.frozen ? 1 : here ? 400 : 1500 + 900 * root.lands.indexOf(land)
    readonly property int fine: here ? 100 : 1
    readonly property string light: [Math.round(root.elev * fine), Math.round(root.moonLight * 10 * fine), root.bloom.toFixed(2)].join()
    key: [light, field]
    paint: ctx => { ctx.translate(0, -y); root.paintBack(ctx, 0, land) }
}
