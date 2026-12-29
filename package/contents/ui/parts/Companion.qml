import QtQuick

// The second sun, in the sky of one landscape only
Rectangle {
    readonly property real r: sunItem.r * 0.62
    visible: root.land === "two_suns" && root.sunVisible > 0 && !root.sunBite; opacity: sunItem.opacity
    width: 2 * r; height: width; radius: r; color: root.mix("#D9825A", "#F6D9A8", root.clamp(root.elev / 40, 0, 1)); x: sunItem.x + sunItem.width / 2 + root.width * 0.085 - r; y: sunItem.y + sunItem.height / 2 + root.height * 0.045 - r
}
