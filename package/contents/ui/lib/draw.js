.pragma library
// Shared by everything that is painted. Same 2D API as QML Canvas.
// Camel units: 100 = top of the hump; k = px per unit; ground(x) = y of the sand at x (px).

const STANCE = 0.65, REACH = 17, STRIDE = 2 * REACH / STANCE      // units walked per gait cycle: feet stay planted
function lifeRgb(c, a) { return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + (a === undefined ? 1 : a) + ")" }
function lifeMix(a, b, t) { return a.map((v, i) => Math.round(v + (b[i] - v) * t)) }
// fill a path of [command, numbers...] through a local -> screen map
function lifePath(ctx, P, path) {
    ctx.beginPath()
    for (const c of path) {
        const p = []
        for (let i = 0; i < c.length; i += 2) { const q = P(c[i], c[i + 1]); p.push(q[0], q[1]) }
        if (c === path[0]) ctx.moveTo(p[0], p[1])
        else if (c.length === 2) ctx.lineTo(p[0], p[1])
        else ctx.bezierCurveTo(p[0], p[1], p[2], p[3], p[4], p[5])
    }
    ctx.closePath(); ctx.fill()
}

// outline of a camel's body
const CAMEL = [[-37, 68], [-36, 79, -29, 82, -22, 83], [-14, 85, -12, 100, -2, 100], [8, 100, 11, 86, 20, 82],
    [28, 79, 33, 76, 38, 73], [45, 68, 51, 70, 55, 79], [58, 87, 59, 97, 64, 100.5], [65, 105, 67.5, 105, 67.5, 101],
    [73, 101, 79, 97, 84.5, 94.5], [87, 93, 86, 90, 83, 89.5], [77, 89.5, 71, 90, 68, 87], [65, 80, 64, 68, 56, 60],
    [50, 54, 43, 51, 36, 50], [20, 44, 0, 46, -18, 53], [-30, 54, -37, 58, -37, 68]]
