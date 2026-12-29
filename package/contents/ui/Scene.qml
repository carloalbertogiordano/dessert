/*
    The scene: settings, place, weather, light and the one clock live here; what is seen lives in parts/, painted by lib/.
    The parts use this file's names directly (root, show, caravan, oasis, moonItem...), so they only work inside it.
*/
import QtQuick
import "parts"
import "lib/sky.js" as Sky
import "lib/dunes.js" as Dunes
import "lib/life.js" as Life
import "lib/caravans.js" as Tales
import "lib/config.js" as Conf
import "lib/lands.js" as Lands

Item {
    id: root
    Component.onCompleted: {
        if (twin) for (const n of ["cfg", "found", "town", "utcOffset", "cloud", "wind", "windFrom", "rain", "storm", "rainEnd", "sandM", "sandAge", "oasisSince", "oasisTry", "oasisPlane", "bloomTry", "ruinTry", "magiTry", "hourTry", "eclipseTry", "now"]) root[n] = Qt.binding(() => twin[n])
        else console.warn("dessert: scene loaded, life", root.lifeK, "caravan", caravan.n, "sand", root.sandM.toFixed(2))
    }
    property var wall
    Timer { id: sliding; interval: 600 }
    Connections { target: windowsWatch.item; ignoreUnknownSignals: true; function onDesktopChanged() { sliding.restart() } }
    // the double (watch/Desks.qml): another scene with the same sky and settings as this one, where nothing moves. It poses for the pictures of the other desktops
    property var twin: null
    property int desk: 0                           // the desktop it poses for
    readonly property url me: Qt.resolvedUrl("Scene.qml")
    readonly property bool held: sliding.running || !!desks.item?.held      // the desktops are sliding: nothing is painted, nothing moves
    readonly property bool motion: !twin && (motionWatch.item?.wanted ?? true) && !asleep && (!frozen || asked)
    // ---- rest: still while a maximised window covers this screen, half the frames on battery ----
    property bool resting: false
    property bool asked: false                     // "dessert show": it is played even under a window, to its end
    readonly property bool asleep: resting && !asked
    Timer { interval: 2000; repeat: true; running: root.asked; onTriggered: root.asked = root.taken }
    readonly property bool covered: cfg.rest.when_covered && !!(windowsWatch.item && windowsWatch.item.covered)
    readonly property bool unplugged: !!(powerWatch.item && powerWatch.item.unplugged)      // never call a property "on...": QML takes it for a signal handler
    readonly property string battery: unplugged ? cfg.rest.on_battery : "full"
    readonly property bool calm: battery === "saver" || battery === "still"      // no scenes, no animals: only what costs little
    property bool frozen: false                                                // "still", once whoever is crossing has gone
    onBatteryChanged: if (!twin) { frozen = false; console.warn("dessert: power", battery) }
    Timer { interval: 2000; repeat: true; running: root.battery === "still" && !root.frozen && !root.twin; onTriggered: root.frozen = !root.taken }
    Loader { id: windowsWatch; anchors.fill: parent; active: !root.twin; source: "watch/Windows.qml" }      // where a module is missing the scene just never rests
    Binding { target: windowsWatch.item; property: "through"; value: root.cfg.rest.see_through; when: windowsWatch.item?.through !== undefined }
    Loader { id: powerWatch; active: !root.twin; source: "watch/Power.qml" }
    Loader { id: motionWatch; active: !root.twin; source: "watch/Motion.qml" }
    onCoveredChanged: if (covered) nap.restart(); else { nap.stop(); resting = false }
    onAsleepChanged: console.warn("dessert:", asleep ? "asleep" : "awake", width + "x" + height)
    Timer { id: nap; interval: 2000; onTriggered: root.resting = root.covered }

    // ---- settings: ~/.config/dessert/config.yaml (lib/config.js) ----
    property var cfg: Conf.defaults()
    property string cfgText: ""
    Loader { id: files; active: !root.twin; source: "watch/Files.qml" }      // without it: the defaults, and the position in the wallpaper's own settings
    Connections {
        target: files.item
        function onRead(config, position, sky) {
            const r = Conf.parse(config), text = JSON.stringify(r.cfg); for (const n of r.notes) if (text !== root.cfgText) console.warn("dessert: config.yaml,", n)
            root.found = Conf.coords(position); if (text !== root.cfgText) { root.cfgText = text; root.cfg = r.cfg }
            // the last known sky, while the weather service has not answered (or cannot, on the lock screen): ms lat lon utc cloud wind from rain
            const s = sky.split(" ").map(Number)
            if (root.weatherKnown || root.weatherOverride !== "" || s.length !== 8 || s.some(isNaN) || Date.now() - s[0] > 3 * 3600000) return
            if (root.place !== "auto" && !Conf.coords(root.place) && !root.town) root.town = [s[1], s[2]]
            if (Math.abs(root.lat - s[1]) + Math.abs(root.lon - s[2]) < 0.1) { root.utcOffset = s[3]; root.applyWeather(s[4], s[5], s[6], s[7]) }
        }
    }

    // ---- the place: written in the settings, found by "dessert locate", or a town looked up by name ----
    property var found: null
    property var town: null
    property bool lost: false                      // the town has been asked for, and nobody has answered yet
    onLostChanged: if (!lost) move.restart()
    readonly property string place: cfg.place
    readonly property var spotOnEarth: Conf.coords(place) || (place !== "auto" && town) || found || [wall.configuration.Latitude ?? 41.9, wall.configuration.Longitude ?? 12.5]
    readonly property real lat: spotOnEarth[0]
    readonly property real lon: spotOnEarth[1]
    onPlaceChanged: if (!twin) { town = null; findTown() }
    function findTown() {
        lost = place !== "auto" && place !== "" && !Conf.coords(place); if (!lost) return
        const xhr = new XMLHttpRequest(), name = place
        xhr.onreadystatechange = function () {
            if (xhr.readyState !== XMLHttpRequest.DONE || name !== root.place || xhr.status !== 200) return
            try { const r = JSON.parse(xhr.responseText).results[0]; root.town = [r.latitude, r.longitude]; console.warn("dessert: place", r.name, r.country, r.timezone) }
            catch (e) { console.warn("dessert: no such place:", name) }
            root.lost = false
        }
        xhr.open("GET", "https://geocoding-api.open-meteo.com/v1/search?count=1&name=" + encodeURIComponent(name)); xhr.send()
    }
    // local time there: seconds east of UTC, from the weather service (it knows summer time); until then this computer's
    property real utcOffset: -new Date().getTimezoneOffset() * 60
    function there(d) { return new Date(d.getTime() + utcOffset * 1000) }      // read it with getUTC...()
    readonly property real simHour: wall.configuration.SimulatedHour ?? -1
    // "cloud%,wind km/h,wind from deg,rain 0/1" forces the weather for previews; empty = live
    readonly property string weatherOverride: wall.configuration.WeatherOverride ?? ""

    // ---- live weather (Open-Meteo, no key; only the configured coordinates are sent) ----
    property real cloud: 0        // 0..1
    property real wind: 0         // km/h
    property real windFrom: 270   // degrees
    property bool rain: false
    property bool storm: false    // with thunder
    property real rainEnd: 0      // when it last stopped raining, ms: then comes the rainbow
    onRainChanged: if (!rain && !twin) rainEnd = Date.now()
    // screen drift of the wind: looking south east is on the left, looking north on the right
    readonly property real windVx: {
        const h = Math.sin(Sky.bearing(windFrom + 180, facing) * Math.PI / 180)
        return (h < 0 ? -1 : 1) * Math.max(Math.abs(h), 0.35) * wind
    }
    function applyWeather(c, w, d, r) { cloud = clamp(c / 100, 0, 1); wind = w; windFrom = d; rain = r > 0; storm = r > 1 }
    function fetchWeather() {
        if (twin) return
        if (weatherOverride !== "") {
            const v = weatherOverride.split(",").map(Number)
            applyWeather(v[0] || 0, v[1] || 0, isNaN(v[2]) ? 270 : v[2], v[3])
            return
        }
        if (lost && !town) return      // not the weather of somewhere else
        const xhr = new XMLHttpRequest(), here = spotOnEarth
        xhr.onreadystatechange = function () {
            if (xhr.readyState !== XMLHttpRequest.DONE || xhr.status !== 200 || lost && !town || here !== spotOnEarth && String(here) !== String(spotOnEarth)) return      // moved in the meantime
            try {
                const all = JSON.parse(xhr.responseText), c = all.current
                const code = c.weather_code
                applyWeather(c.cloud_cover, c.wind_speed_10m, c.wind_direction_10m,
                             code >= 95 ? 2 : c.precipitation > 0.05 || (code >= 51 && code <= 67) || (code >= 80 && code <= 82) ? 1 : 0)
                weatherKnown = true
                if (all.utc_offset_seconds !== undefined) utcOffset = all.utc_offset_seconds
                if (files.item) files.item.save([Date.now(), lat, lon, utcOffset, c.cloud_cover, wind, windFrom, storm ? 2 : rain ? 1 : 0])
                if (all.daily) {
                    const t = all.daily.time.map((d, i) => [new Date(d + "T12:00").getTime(), all.daily.precipitation_sum[i] || 0]).filter(d => d[0] < Date.now())
                    const s = Tales.oasisStart(t, oasisSince, 15)
                    if (s !== oasisSince) { oasisSince = s; keep("OasisStart", s) }
                }
                moveSand()
            } catch (e) { /* keep the last weather */ }
        }
        xhr.open("GET", "https://api.open-meteo.com/v1/forecast?latitude=" + lat.toFixed(2) + "&longitude=" + lon.toFixed(2)
                 + "&current=cloud_cover,wind_speed_10m,wind_direction_10m,precipitation,weather_code&daily=precipitation_sum&past_days=42&forecast_days=1&timezone=auto")
        xhr.send()
    }
    // ---- sand moved by the real wind: 1 = a day at 20 km/h, stronger wind counts much more; kept in the configuration ----
    property real sandM: wall.configuration.SandMoved ?? 0
    property real sandAge: wall.configuration.SandAge ?? 0
    property real sandTime: wall.configuration.SandTime ?? 0
    property int sandSteps: 0
    function moveSand() {
        const t = Date.now()
        if (twin || weatherOverride !== "" || !weatherKnown || !cfg.animations.living_dunes) return
        if (!(sandTime > 0) || sandTime > t) { sandTime = t; keepSand(); return }
        // shortcut: time spent switched off counts with the present wind, a week at most; ask for past winds if that shows
        const f = Math.pow(wind / 20, 2) * Math.min(7, (t - sandTime) / 86400000)
        if (f < 0.004 && t - sandTime < 3600000) return      // too little to see: leave it for the next minutes
        sandTime = t; sandM += (windVx < 0 ? -1 : 1) * f; sandAge += f
        if (sandSteps++ % 5 === 0) keepSand()
    }
    function keepSand() {
        const c = wall.configuration
        c.SandMoved = sandM; c.SandAge = sandAge; c.SandTime = sandTime
        if (c.writeConfig) c.writeConfig()
    }
    function keep(key, v) { const c = wall.configuration; c[key] = v; if (c.writeConfig) c.writeConfig() }
    // ---- oasis: only after a day of at least 15 mm of real rain here; it dries up in about 40 days ----
    property real oasisSince: wall.configuration.OasisStart ?? 0
    property real oasisTry: -1                  // days since the rain, for previews
    property int oasisPlane: Dunes.poolPlane(oasisSince)
    readonly property real oasisDay: oasisTry >= 0 ? oasisTry : oasisSince > 0 ? (now.getTime() - oasisSince) / 86400000 : 99
    // ---- the desert in flower: the same rain, some days later ----
    property real bloomTry: -1                  // 0-1, for previews
    readonly property real bloom: bloomTry >= 0 ? bloomTry : cfg.animations.flowers ? Math.round(Dunes.bloomLife(oasisDay) * 20) / 20 : 0
    property bool weatherKnown: false
    onNowChanged: moveSand()
    onWeatherOverrideChanged: fetchWeather()
    onSpotOnEarthChanged: move.restart()
    Timer { id: move; interval: 200; onTriggered: root.fetchWeather() }
    Timer {
        interval: 30 * 60000; running: true; repeat: true; triggeredOnStart: true
        onTriggered: root.fetchWeather()
    }
    // no network yet, as right after the login: try again soon
    Timer { interval: 60000; running: root.lost || !root.weatherKnown && root.weatherOverride === ""; repeat: true; onTriggered: if (root.lost) root.findTown(); else root.fetchWeather() }

    property date now: new Date()
    readonly property var sunPos: Sky.sun(root.when(), lat, lon)
    readonly property int facing: Sky.facing(root.when(), lat, lon)      // 180 south, 0 north
    readonly property var moonInfo: Sky.moon(root.when())
    readonly property real sunHigh: sunPos.elevation      // where the sun is; elev: how much light there is, as if the sun were there. They differ only during an eclipse of the sun
    property real eclipseTry: -1                    // seconds since "dessert show eclipse"
    readonly property var sunBite: eclipseTry >= 0 ? Sky.mockEclipse(eclipseTry / 50) : cfg.animations.eclipses && sunHigh > -2 ? Sky.sunEclipse(root.when(), lat, lon) : null
    readonly property real elev: sunBite ? sunHigh + (Math.min(sunHigh, -6.5) - sunHigh) * Sky.dusk(sunBite.cover) : sunHigh
    Timer { interval: 400; repeat: true; running: root.eclipseTry >= 0 && !root.twin; onTriggered: { root.eclipseTry += 0.4; if (root.eclipseTry > 50) root.eclipseTry = -1 } }
    // another hour of the day for a while, for what "dessert show" cannot show now
    property real hourTry: -1
    function pretend(hour, secs) { hourTry = hour; real.interval = secs * 1000; real.restart() }
    Timer { id: real; onTriggered: root.hourTry = -1 }

    function when() {
        const d = new Date(now.getTime())
        const q = hourTry >= 0 ? hourTry : simHour; if (q < 0) return d
        const h = there(d); h.setUTCHours(Math.floor(q), Math.round((q % 1) * 60), 0, 0)
        return new Date(h.getTime() - utcOffset * 1000)
    }

    Timer {
        interval: root.sunBite && root.sunBite.cover > 0.9 && root.eclipseTry < 0 ? 4000 : 60000; running: !root.twin; repeat: true      // the end of the light is a matter of seconds
        onTriggered: if (!root.held) root.now = new Date()
    }

    // ---- sky keyframes: [sun elevation, [top, 35%, 55%, horizon]] ----
    readonly property var keys: [
        [-18, ["#0B0608", "#140C0E", "#1E1418", "#2A1E26"]],   // night: horizon glow lighter than the far dunes
        [-8,  ["#120A07", "#24140E", "#4A2E3A", "#6A3E24"]],   // blue hour
        [-1,  ["#1A0E08", "#3D2314", "#A67F8E", "#B8753A"]],   // sunset (desktop wallpaper)
        [6,   ["#3A2216", "#7A4A2C", "#C8957A", "#DDA66A"]],   // golden hour
        [25,  ["#5E412D", "#9C7656", "#D2B48C", "#E8D5B7"]],   // day
        [60,  ["#6E5038", "#AC8A66", "#DCC3A0", "#F0E2C8"]]    // midday haze
    ]

    function clamp(x, a, b) { return Math.max(a, Math.min(b, x)) }
    function mix(a, b, t) {
        a = Qt.color(a); b = Qt.color(b)
        return Qt.rgba(a.r + (b.r - a.r) * t, a.g + (b.g - a.g) * t, a.b + (b.b - a.b) * t, 1)
    }
    function skyColor(i) {
        const k = keys
        if (elev <= k[0][0]) return Qt.color(k[0][1][i])
        for (let j = 1; j < k.length; j++) {
            if (elev <= k[j][0]) {
                const t = (elev - k[j - 1][0]) / (k[j][0] - k[j - 1][0])
                return mix(k[j - 1][1][i], k[j][1][i], t)
            }
        }
        return Qt.color(k[k.length - 1][1][i])
    }

    readonly property real nightness: clamp((-elev - 4) / 8, 0, 1)   // 0 day .. 1 full night
    readonly property real sunVisible: clamp((sunHigh + 4) / 3, 0, 1)

    // Accent colour for the whole system (used when "accent from wallpaper" is on)
    Binding {
        target: root.wall; when: !root.twin
        property: "accentColor"
        value: root.elev < -8 ? "#C8A87A" : (root.elev < 6 ? "#A67F8E" : "#B8753A")
    }

    // Maps a horizontal position (azimuth) and altitude to screen coordinates
    readonly property real horizonY: height * 0.6
    function skyX(az) { return width * (0.5 + Sky.bearing(az, facing) / 220) }
    function skyY(alt) { return horizonY - clamp(alt, -6, 70) / 70 * (horizonY - height * 0.12) }
    function starY(alt) { return horizonY * (1 - alt / 90) }

    Rectangle {
        anchors.fill: parent
        gradient: Gradient {
            GradientStop { position: 0.0; color: root.skyColor(0) }
            GradientStop { position: 0.35; color: root.skyColor(1) }
            GradientStop { position: 0.55; color: root.skyColor(2) }
            GradientStop { position: 0.66; color: root.skyColor(3) }
            GradientStop { position: 1.0; color: root.skyColor(3) }
        }
    }

    // Real stars over the location, turning with the sky; repainted once a minute at night
    StarField { id: stars }

    Planets { id: planets }
    Comet { id: comet }
    Meteors { id: meteor }

    Sun { id: sunItem }

    Moon { id: moonItem }
    Companion {}
    // Overcast: a flat veil over the sky, then drifting clouds
    Rectangle {
        anchors { left: parent.left; right: parent.right; top: parent.top }
        height: root.horizonY + root.height * 0.05
        color: root.mix(root.skyColor(1), "#8C8078", 0.45)
        opacity: root.clamp((root.cloud - 0.4) / 0.6, 0, 1) * 0.55
        visible: opacity > 0
    }
    Lightning { id: lightning }
    CloudLayer { id: clouds }
    Rainbow { id: rainbow }
    Fireworks { id: fireworks }

    // ---- one clock for everything that moves, so each screen is redrawn once per beat; it stops when the scene is still ----
    signal beat(real dt)
    property real clock: 0
    readonly property bool birds: storks.busy || vulture.visible
    // three clocks that know nothing of each other: caravans and scenes, birds, small animals. They only meet on the sand
    readonly property bool taken: show.on || herald.on || caravan.visible && caravan.walking
    readonly property bool stage: show.on || caravan.visible && caravan.walking || camp.visible || shimmer.visible || windy || storks.flying || fennec.on || ships.on || worm.on || herald.on || fireworks.on || doings.on
    // where on the screen those on plane p have their feet
    function folk(p) {
        if (show.on) return show.plane === p ? show.cast.filter(a => !a.hide && a.c).reduce((L, a) => { let x = show.at + a.x * show.k; return L.concat(a.c.units.map(u => x -= a.dir * u.gap * show.k)) }, []) : []
        return caravan.plane === p && caravan.visible && caravan.walking ? caravan.under(-1e9, 1e9) : p === 3 && herald.on ? [herald.px] : []
    }
    // what there is to be seen just now: who cares, and what they do about it, is in lib/notice.js. n tells one from the next
    property var flash: ({ kind: "", x: 0, n: 0, until: 0 })
    function tell(kind, x, secs) { flash = { kind: kind, x: x, n: flash.n + 1, until: Date.now() + secs * 1000 } }      // something that lasts but a moment
    function sights() {
        const L = []
        if (sunBite && sunBite.cover > 0.93) L.push({ kind: "eclipse", x: sunItem.x + sunItem.width / 2, n: 0 })
        if (worm.out) L.push({ kind: "worm", x: worm.at, n: 0 })
        if (ships.on) L.push({ kind: ships.low ? "flyer" : "ship", x: ships.px, n: 0 })
        if (vulture.visible) L.push({ kind: "vulture", x: vulture.px, n: 0 })
        if (storks.phase === "up") L.push({ kind: "flush", x: oasis.spot, n: 0 })
        if (fennec.on && fennec.plane === caravan.plane) L.push({ kind: "fennec", x: fennec.px, n: 0 })
        if (doings.seen) L.push({ kind: doings.what.id, x: doings.stage.at, n: doings.count })
        if (flash.kind && Date.now() < flash.until) L.push(flash)
        return L
    }
    Timer { running: root.motion && root.wind > 26 && caravan.visible && caravan.walking && !show.on; repeat: true; interval: 25000; onTriggered: if (Math.random() < 0.6) root.tell("gust", 0, 1) }
    Connections { target: meteor; ignoreUnknownSignals: true; function onSeenChanged() { root.tell("star", root.width * 0.6, 1); camp.wonder() } }
    readonly property bool windy: root.cfg.animations.blowing_sand && !root.calm && root.wind > 16 && root.field.layers.length > 0
    Timer {
        property real last: 0
        onRunningChanged: last = Date.now()
        running: root.motion && !root.held && (root.birds || root.stage || clouds.visible || magi.visible || bugs.on || root.river && !root.calm)
        repeat: true; interval: root.calm && !root.taken ? 200 : (root.birds || show.flight || fireworks.on ? 33 : root.stage ? 50 : 80) * (root.battery === "full" ? 1 : 2)
        onTriggered: {
            const n = Date.now(), dt = Math.min(0.25, (n - last) / 1000); last = n
            root.clock = (root.clock + dt) % 5000
            root.beat(dt)
        }
    }

    // under a window caravan and scenes keep their pace, one step a second and legs at rest: uncovered, it is where it should be
    Timer { interval: 1000; repeat: true; running: root.asleep && !root.frozen; onTriggered: { for (let i = 0; i < 4 && show.on; i++) show.advance(0.25 * show.tempo); caravan.advance(1); if (herald.on) herald.step(1) } }

    // ---- living things (lib/life.js): painted once, then moved and bent by the GPU (shaders/, compiled with qsb) ----
    readonly property real lifeK: Life.lifeScale(height)
    readonly property var lifeC: {
        const o = root.duneOpts(), ls = Dunes.lightState(o), day = root.elev > -4, hz = o.horizon, m = Dunes.duneMix
        return { dark: m(day ? [40, 22, 16] : [16, 11, 13], hz, day ? 0.1 : 0.04), haze: hz,
                 rim: ls.rim, rimK: ls.rimK * (1 - root.cloud), lightX: ls.lightX, track: ls.shade,
                 light: m([244, 232, 212], [150, 104, 92], root.clamp((6 - root.elev) / 10, 0, 0.7)), beak: [168, 78, 48] }
    }
    function lifeOn(p) { const h = Dunes.planes()[p].haze; return h > 0 ? Object.assign({}, lifeC, { dark: Dunes.duneMix(lifeC.dark, lifeC.haze, h) }) : lifeC }
    function sizeOn(p) { return Dunes.planes()[p].size }
    // the ground of plane p (Dunes.planes()) in px; without p the crest of the middle dunes, that of camp and oasis
    function skyline(x, p) {
        const L = root.field.layers, a = Math.floor(x / 2) * 2, f = (x - a) / 2
        if (p !== undefined && p !== 1) { const c = L[Dunes.planes()[p].layer]; return c ? c.crestAt(a) * (1 - f) + c.crestAt(a + 2) * f : height }
        let y = height
        for (let i = 2; i < 4 && i < L.length; i++) y = Math.min(y, L[i].crestAt(a) * (1 - f) + L[i].crestAt(a + 2) * f)
        return y
    }

    // Vulture: a small flight model; it comes in, circles up on a thermal, then glides away
    BirdMap { id: vultureMap; on: !root.twin }
    Vulture { id: vulture }

    // Storks in a V, crossing the sky every few minutes by day
    BirdMap { id: storkMap; on: !root.twin; stork: true }
    Ships { id: ships }
    Worm { id: worm }
    Item { id: sky; anchors.fill: parent }
    Storks { id: storks }

    // Dunes drawn live and lit by the real sun or moon (lib/dunes.js); repainted once a minute.
    // Back = far chains (layers 0-3), front = the dominant dune; wind and caravan live in between.
    readonly property var dryField: Dunes.makeDunes(width, height, sandM, sandAge, false)
    readonly property var wetField: Dunes.makeDunes(width, height, sandM, sandAge, true)      // beside a river; both always there, so that the landscape can change at once
    readonly property var field: river ? wetField : dryField
    readonly property real moonLight: root.nightness * moonItem.illum
    function duneOpts() {
        const h = root.skyColor(3)
        return { elev: root.elev, sunX: root.skyX(root.sunPos.azimuth),
                 moonX: moonItem.x + moonItem.width / 2, moonK: root.moonLight,
                 horizon: [Math.round(h.r * 255), Math.round(h.g * 255), Math.round(h.b * 255)], bloom: root.bloom }
    }
    // ---- the landscape: one for each virtual desktop, as the settings say (lib/lands.js) ----
    property string landTry: ""                    // one to look at, for "dessert show"
    readonly property string land: twin ? landAt(desk) : landTry || landAt((desks.item?.on ? desks.item.live : windowsWatch.item?.desktop) ?? 0)
    function landAt(n) { return Lands.landOf(cfg.scenery, n) }
    onLandChanged: if (!twin) console.warn("dessert: landscape", land)
    readonly property bool river: Lands.hasRiver(land)
    onRiverChanged: if (show.on) show.finish()      // its ground is gone
    // every landscape in use has its picture ready (parts/Backdrop.qml): when the desktop changes, the other one is there in the same frame
    readonly property var lands: Lands.inUse(cfg.scenery, windowsWatch.item?.count)
    // on the desktop of Plasma, more than one of them: each virtual desktop has its picture, also while they slide and in the overview
    Loader { id: desks; active: !root.twin && root.lands.length > 1 && Qt.application.name === "plasmashell" && Qt.platform.pluginName.startsWith("wayland"); source: "watch/Desks.qml" }
    // what a desktop keeps while one is on another: who is on the way and where, clouds, sails, ripples. Whoever comes and goes by itself (birds, small animals, scenes) is not waited for
    readonly property var kept: [[root, "clock"], [clouds, "pos"], [fleet, "at"], [skin, "drift rip av0 av1 av2"], [magi, "at walked pace still"], [caravan, "plane trod out who size walked paces wait toEvent"]]
    function pack() { return kept.map(([o, names]) => names.split(" ").map(n => o[n])) }
    function unpack(world) { hush(); if (world) kept.forEach(([o, names], i) => names.split(" ").forEach((n, j) => { o[n] = world[i][j] })); else { clouds.pos = width * Math.random(); magi.at = magi.goal; caravan.newcomer() } skin.gather() }
    function hush() {
        landTry = ""; if (show.on) show.finish(); doings.what = null; vulture.b = null; storks.phase = ""; storks.flying = false; fennec.taken(); bugs.leave(); ships.on = false; worm.on = false; devil.leave()
        caravan.calm()
    }
    // everything that has been changed is on the screen
    readonly property bool settled: (card !== null || backDunes.drawn === land) && caravan.settled && (!overlay.visible || overlay.drawn === land)
    function cardOf(id) { for (let i = 0; i < cards.count; i++) { const c = cards.itemAt(i); if (c && c.land === id && c.ready && c.fresh) return c } return null }
    readonly property var card: { if (twin) return twin.cardOf(land); for (let i = 0; i < cards.count; i++) { const c = cards.itemAt(i); if (c && c.land === land && c.ready) return c } return null }
    function backTop(id) { return Math.floor(height * (id === "desert" ? 0.5 : 0.36)) }
    function landLook() { const o = duneOpts(), st = Dunes.lightState(o); return Object.assign(show.light(0, 0, 1), { lit: st.lit, shade: st.shade, hz: o.horizon, sky: show.sky().concat([o.horizon]) }) }
    function paintBack(ctx, from, id) { const F = Lands.hasRiver(id) ? wetField : dryField, o = id === "desert" ? null : landLook(); Dunes.paintDunes(ctx, width, height, F, duneOpts(), from, 4, o ? i => Lands.paintLand(ctx, width, height, F, id, o, i) : null) }
    // colour of lifted sand: it glows in the light
    readonly property var sandC: { root.elev; root.moonLight; const ls = Dunes.lightState(root.duneOpts()); return Dunes.duneMix(ls.rim, ls.lit, 0.25) }
    // whoever walks on plane p is drawn here; what stands beside the water comes after it
    function standOn(p, late) { return p === 0 ? farStage : p === 3 ? frontStage : p === 2 || late ? nearStage : midStage }
    Item {
        anchors.fill: parent
        Repeater { id: cards; model: root.twin ? [] : root.lands; Backdrop { required property var modelData; land: modelData } }
        Canvas {      // a landscape that has no picture ready: one asked for by "dessert show", or the first seconds
            id: backDunes
            visible: !root.card; y: root.backTop(root.land); width: root.width; height: root.height - y
            readonly property var deps: [root.elev, root.moonLight, root.field, root.bloom, root.land, visible]
            onDepsChanged: if (visible) requestPaint()
            property string drawn: ""
            onPaint: { const ctx = getContext("2d"); ctx.reset(); ctx.translate(0, -y); root.paintBack(ctx, 0, root.land); drawn = root.land }
        }
        ShaderEffect { property var source: root.card?.texture ?? null; y: root.card?.y ?? 0; width: root.width; height: root.card?.height ?? 0; visible: root.twin !== null && source !== null }      // the double borrows it
        Shimmer { id: shimmer }      // of the dunes alone: with walkers in its source every beat would draw two frames
        Feluccas { id: fleet }
        Doings { id: doings }
        Item { id: farStage; anchors.fill: parent }
        Canvas {      // the nearer chains once more, over those who walk far away; only while there is somebody
            id: overlay
            property string drawn: ""; opacity: drawn === root.land ? 1 : 0.01      // not the last landscape's while this one's is being painted; what cannot be seen at all is never painted
            y: root.backTop(root.land); width: root.width; height: root.height - y
            visible: root.river || doings.behind || caravan.plane === 0 && caravan.visible && caravan.trod && caravan.over < caravan.wait || show.on && show.plane === 0 || fennec.on && fennec.plane === 0 || storks.phase !== "" && storks.plane === 0 || relic.visible && relic.plane === 0
            readonly property var deps: [root.elev, root.moonLight, root.field, root.bloom, root.land, visible]
            onDepsChanged: if (visible) requestPaint()
            onPaint: { const ctx = getContext("2d"); ctx.reset(); ctx.translate(0, -y); root.paintBack(ctx, 2, root.land); drawn = root.land }
        }
    }
    SkinState { id: skin }
    DuneMap { id: dryMap; on: !root.twin; from: 0; to: 4; share: 0.53 }
    DuneMap { id: wetMap; from: 0; to: 4; share: 0.53; wet: true; on: !root.twin && (root.river || root.lands.some(Lands.hasRiver)) }
    DuneMap { id: frontMap; on: !root.twin; from: 4; to: 5; share: 0.62; through: Qt.resolvedUrl("shaders/ripples.frag.qsb") }
    readonly property var maps: twin ? twin.maps : [dryMap, wetMap, frontMap]
    Skin { map: root.maps[root.river ? 1 : 0] }
    Item { id: lightStage; anchors.fill: parent }      // light of the ships on the sand (parts/Glow.qml)
    readonly property real localHour: { const d = root.there(root.when()); return d.getUTCHours() + d.getUTCMinutes() / 60 }

    Item { id: midStage; anchors.fill: parent }
    Caravan { id: caravan }
    Eagle { id: eagle }
    Fennec { id: fennec }

    // The three kings: from 24 December to 6 January, by night, each night a little further, towards the comet
    readonly property bool birthday: { const b = Conf.dayMonth(cfg.birthday), d = there(now); return cfg.calendar.birthday && b !== null && b[0] === d.getUTCDate() && b[1] === d.getUTCMonth() + 1 }
    property real magiTry: -1                          // a night asked for by "dessert show"
    readonly property var magiAt: magiTry >= 0 ? magiTry : cfg.calendar.magi ? Tales.magiNight(there(when())) : null
    readonly property bool halloween: cfg.calendar.halloween && Tales.halloween(there(now)) && sunHigh < 0
    onHalloweenChanged: if (halloween) { caravan.party = false; caravan.wait = Math.min(caravan.wait, 5) }
    onBirthdayChanged: if (birthday) { caravan.party = false; caravan.wait = Math.min(caravan.wait, 5) }
    Magi { id: magi }

    Camp { id: camp }

    Item { id: poolStage; anchors.fill: parent }
    Pool {
        id: oasis
        life: Tales.poolLife(root.oasisDay)
        readonly property bool there: root.land === "desert" && root.cfg.animations.oasis && root.oasisDay < 41 && root.oasisDay > 0.2
        // the water stays in its hollow and moves only as far as the dunes push it
        property var bed: null
        plane: root.oasisPlane === 1 && magi.here ? 0 : root.oasisPlane      // the kings walk on the middle crest
        parent: plane === 0 ? farStage : poolStage      // far away the walkers of the nearer planes pass in front of it
        onPlaneChanged: { bed = null; settle() }
        readonly property var land: there ? root.field : null
        onLandChanged: settle()
        function settle() { if (land && land.layers.length) bed = show.hollow(plane, bed ? bed.x : null) }
        spot: bed ? bed.x : 0; flat: bed ? bed.y : 0; r: bed ? bed.r : 0; visible: there && bed !== null
    }
    readonly property var poolAt: oasis.visible ? oasis.spot : null      // what is built keeps away from it, and from its palms
    readonly property real poolHalf: oasis.r * oasis.k * 1.6
    Item { id: nearStage; anchors.fill: parent }
    // what is left of who did not make it: a cairn, or bones; the sand has it after ten minutes. "kind|share of the width|ms|plane|landscape"
    Still {
        id: relic
        readonly property var m: (root.wall.configuration.Relic ?? "").split("|")
        plane: Number(m[3] ?? 1); parent: root.standOn(plane, true)
        spot: root.width * Number(m[1] || 0)
        readonly property bool kept: m.length > 4 && m[4] === root.land && root.now.getTime() - Number(m[2]) < 600000
        opacity: kept ? 1 : 0; visible: opacity > 0 && m[4] === root.land; Behavior on opacity { enabled: !relic.kept && root.motion; NumberAnimation { duration: 6000 } }
        props: visible ? [{ prop: m[0] }] : []
    }

    // what the wind uncovers, and covers again (Tales.ruinAt): behind whoever walks there
    property int ruinTry: -1                       // one to look at, for "dessert show"
    Still {
        id: ruin
        readonly property var m: root.ruinTry >= 0 ? Tales.ruinAt(0, root.ruinTry) : root.cfg.animations.ruins && ["desert", "pyramids"].includes(root.land) ? Tales.ruinAt(root.sandAge) : null
        plane: m ? m.plane : 1; parent: root.standOn(plane); z: -1
        spot: m ? Dunes.dryPlace(root.width * m.spot, root.poolAt, root.poolHalf + 500 * k, root.width) : 0
        visible: m !== null && !(show.cave && show.plane === plane) && !(magi.here && Math.abs(spot - magi.hutAt) < 650 * k)
        props: m ? [{ prop: "draw", draw: Tales.paintRuin, kind: m.kind, out: m.out }] : []
    }

    // ---- encounters and tales (lib/caravans.js): one at a time, where the ground is good ----
    Show { id: show }
    Rectangle {      // the sandstorm of the scene, over everything but the front dune
        anchors.fill: parent; color: root.sandColor
        opacity: show.acts && show.t > 0 ? 0.55 * (show.acts.storm || 0) : 0; visible: opacity > 0
    }

    // Wind: sand streams off the brinks in gusts (plume.frag) and runs along the front dune (sheet.frag).
    // Sand moves above ~20 km/h; gusts follow a slow 12 s cycle plus a 2.5 s flicker.
    readonly property real windDir: root.windVx < 0 ? -1 : 1
    readonly property real gust: root.windy ? root.wind * (1 + 0.25 * Dunes.duneNoise(root.clock / 12, 1) + 0.1 * Dunes.duneNoise(root.clock / 2.5, 2)) : 0
    readonly property color sandColor: Qt.rgba(root.sandC[0] / 255, root.sandC[1] / 255, root.sandC[2] / 255, 1)
    Plumes { from: 1; to: 4 }

    DustDevil { id: devil }

    Canvas {
        id: frontDune
        y: Math.floor(root.height * 0.6); width: root.width; height: root.height - y
        readonly property var deps: [root.elev, root.moonLight, root.dryField, root.bloom]      // the river does not reach this one
        onDepsChanged: requestPaint()
        onPaint: { const ctx = getContext("2d"); ctx.reset(); ctx.translate(0, -y); Dunes.paintDunes(ctx, width, root.height, root.dryField, root.duneOpts(), 4, 5) }
    }
    Skin { map: root.maps[2]; front: 1 }
    Item { id: frontLight; anchors.fill: parent }
    Bugs { id: bugs }
    Item { id: frontStage; anchors.fill: parent }
    Herald { id: herald }
    Plumes { from: 4; to: 5 }
    Saltation { id: saltation }

    // a gale lifts a dust haze over everything
    Rectangle {
        anchors.fill: parent
        color: Qt.rgba(root.sandC[0] / 255, root.sandC[1] / 255, root.sandC[2] / 255, 1)
        opacity: root.clamp((root.wind - 55) / 60, 0, 0.35)
        visible: opacity > 0
    }

    // midday haze lightens the sand a little
    Rectangle {
        anchors { left: parent.left; right: parent.right; bottom: parent.bottom }
        height: parent.height * 0.48
        gradient: Gradient { GradientStop { position: 0; color: "#00F0E2C8" } GradientStop { position: 0.2; color: "#F0E2C8" } }
        opacity: root.clamp(root.elev / 60, 0, 1) * 0.14
    }

    // Rain never reaches the dunes here (see virga in clouds.js); the light only dims a little
    Rectangle {
        anchors.fill: parent
        color: "#1A120E"
        opacity: root.storm ? 0.16 : root.rain ? 0.08 : 0
        Behavior on opacity { NumberAnimation { duration: 4000 } }
    }

    // film grain over everything: hides banding in the dark gradients
    Image {
        anchors.fill: parent
        source: "images/grain.png"
        fillMode: Image.Tile
        smooth: false
        opacity: 0.05
    }
}
