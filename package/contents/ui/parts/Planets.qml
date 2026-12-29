import QtQuick
import "../lib/stars.js" as Stars

// The five planets one can see, where they really are; the brightest come out before the stars
Repeater {
    readonly property var tick: [root.now, root.lat, root.simHour, root.hourTry]
    readonly property var list: { tick; return root.cfg.animations.planets && root.elev < 0 ? Stars.planets(root.when()) : [] }
    readonly property real lst: { tick; return Stars.lst(root.when(), root.lon) }
    model: 5
    Item {
        id: planet
        required property int index
        readonly property var p: parent && planets.list.length ? planets.list[index] : null
        readonly property var at: p ? Stars.altAz(p.ra, p.dec, planets.lst, root.lat) : [-90, 0]
        readonly property real r: p ? root.height / 1080 * root.clamp(2.7 - 0.55 * p.mag, 1.6, 5) : 1
        x: root.skyX(at[1]); y: root.starY(at[0])
        // how dark it must be: Venus shows a little after sunset, Saturn with the first stars
        opacity: p ? root.clamp((-root.elev - root.clamp(3 + p.mag, 0, 6)) / 4, 0, 1) * root.clamp(at[0] / 5, 0, 1) * (1 - 0.9 * root.cloud) : 0
        visible: opacity > 0.01
        Rectangle { width: 7 * planet.r; height: width; radius: width / 2; anchors.centerIn: parent; color: planet.p?.colour ?? "white"; opacity: 0.07 }
        Rectangle { width: 3.6 * planet.r; height: width; radius: width / 2; anchors.centerIn: parent; color: planet.p?.colour ?? "white"; opacity: 0.16 }
        Rectangle { width: 2 * planet.r; height: width; radius: width / 2; anchors.centerIn: parent; color: planet.p?.colour ?? "white"; antialiasing: true }
    }
}
