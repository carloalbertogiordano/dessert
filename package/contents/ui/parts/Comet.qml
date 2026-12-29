import QtQuick
import "../lib/stars.js" as Stars

// A comet, some nights: it rises, crosses and sets with the stars, its two tails away from the sun and never ahead of it. Not while the kings follow theirs
Canvas {
    id: comet
    property bool asked: false                     // by "dessert show"
    readonly property var c: root.cfg.animations.comets && root.magiAt === null || asked ? Stars.comet(root.when(), root.lon, asked) : null
    readonly property var at: c ? Stars.altAz(c.ra, c.dec, Stars.lst(root.when(), root.lon), root.lat) : [-90, 0]
    readonly property real s: root.height * 0.3 * (c ? c.big : 0)
    width: Math.ceil(2.2 * s); height: width; x: root.skyX(at[1]) - width / 2; y: root.starY(at[0]) - height / 2
    opacity: stars.opacity; visible: opacity > 0.01 && at[0] > -20
    readonly property var ahead: c ? Stars.altAz(c.ra, c.dec, Stars.lst(root.when(), root.lon) + 1, root.lat) : at      // four minutes later
    rotation: Stars.trail(Stars.tail(at[0], at[1], root.sunPos.elevation, root.sunPos.azimuth), root.skyX(ahead[1]) - root.skyX(at[1]), root.starY(ahead[0]) - root.starY(at[0])) * 57.29578
    onSChanged: requestPaint()
    onVisibleChanged: if (visible) requestPaint()
    onPaint: {
        const ctx = getContext("2d"), o = width / 2; ctx.reset(); if (s < 2) return
        const ray = (len, wide, bend, c, a) => { const g = ctx.createLinearGradient(o, 0, o + len, 0); g.addColorStop(0, "rgba(" + c + "," + a + ")"); g.addColorStop(0.3, "rgba(" + c + "," + a * 0.42 + ")"); g.addColorStop(1, "rgba(" + c + ",0)"); ctx.fillStyle = g
            ctx.beginPath(); ctx.moveTo(o, o - 0.012 * s); ctx.quadraticCurveTo(o + len * 0.5, o - wide * 0.4, o + len, o + bend - wide); ctx.lineTo(o + len, o + bend + wide * 0.6); ctx.quadraticCurveTo(o + len * 0.5, o + bend * 0.25 + wide * 0.3, o, o + 0.012 * s); ctx.closePath(); ctx.fill() }
        for (const w of [1, 0.7, 0.42]) ray(s * (0.62 + 0.38 * w), s * 0.13 * w, s * 0.13, "240,222,190", 0.2)      // dust, wide and bent
        ray(s * 1.05, s * 0.018, -s * 0.05, "168,204,236", 0.34)                                                      // gas, thin and straight
        const g = ctx.createRadialGradient(o, o, 0, o, o, s * 0.075); g.addColorStop(0, "rgba(255,250,236,1)"); g.addColorStop(0.16, "rgba(255,246,226,.9)"); g.addColorStop(0.4, "rgba(214,224,214,.25)"); g.addColorStop(1, "rgba(200,220,220,0)")
        ctx.fillStyle = g; ctx.fillRect(o - s * 0.08, o - s * 0.08, s * 0.16, s * 0.16)
    }
}
