.pragma library
// Shared by everything that is painted. Same 2D API as QML Canvas.
// Camel units: 100 = top of the hump; k = px per unit; ground(x) = y of the sand at x (px).

const STANCE = 0.65, REACH = 17, STRIDE = 2 * REACH / STANCE      // units walked per gait cycle: feet stay planted
function lifeRgb(c, a) { return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + (a === undefined ? 1 : a) + ")" }
function lifeMix(a, b, t) { return [Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t), Math.round(a[2] + (b[2] - a[2]) * t)] }
// fill a path of [command, numbers...] through a local -> screen map
function lifePath(ctx, P, path) {
    ctx.beginPath()
    for (let n = 0; n < path.length; n++) {
        const c = path[n], a = P(c[0], c[1])
        if (n === 0) ctx.moveTo(a[0], a[1])
        else if (c.length === 2) ctx.lineTo(a[0], a[1])
        else { const b = P(c[2], c[3]), d = P(c[4], c[5]); ctx.bezierCurveTo(a[0], a[1], b[0], b[1], d[0], d[1]) }
    }
    ctx.closePath(); ctx.fill()
}

// outline of a camel's body
const CAMEL = [[-37, 68], [-36, 79, -29, 82, -22, 83], [-14, 85, -12, 100, -2, 100], [8, 100, 11, 86, 20, 82],
    [28, 79, 33, 76, 38, 73], [45, 68, 51, 70, 55, 79], [58, 87, 59, 97, 64, 100.5], [65, 105, 67.5, 105, 67.5, 101],
    [73, 101, 79, 97, 84.5, 94.5], [87, 93, 86, 90, 83, 89.5], [77, 89.5, 71, 90, 68, 87], [65, 80, 64, 68, 56, 60],
    [50, 54, 43, 51, 36, 50], [20, 44, 0, 46, -18, 53], [-30, 54, -37, 58, -37, 68]]
