/*
    Cielo vivo: the dune wallpaper with the real sun and moon for a location.
    Updates once a minute; nothing animates in between, so it costs ~nothing.
*/
import QtQuick
import org.kde.kirigami as Kirigami
import "lib/sky.js" as Sky
import "lib/stars.js" as Stars
import "lib/clouds.js" as Clouds
import "lib/dunes.js" as Dunes
import "lib/wind.js" as Wind
import "lib/life.js" as Life
import "lib/caravans.js" as Tales
import "lib/config.js" as Conf

Item {
    id: root
    Component.onCompleted: console.warn("dessert: scene loaded, life", root.lifeK, "caravan", caravan.n, "sand", root.sandM.toFixed(2))
    property var wall
    readonly property bool motion: Kirigami.Units.longDuration > 1 && !asleep && !frozen
    // ---- rest: still while a maximised window covers this screen, half the frames on battery ----
    property bool asleep: false
    readonly property bool covered: cfg.rest.when_covered && !!(windowsWatch.item && windowsWatch.item.covered)
    readonly property bool unplugged: !!(powerWatch.item && powerWatch.item.unplugged)      // never call a property "on...": QML takes it for a signal handler
    readonly property string battery: unplugged ? cfg.rest.on_battery : "full"
    readonly property bool calm: battery === "saver" || battery === "still"      // no scenes, no animals: only what costs little
    property bool frozen: false                                                // "still", once whoever is crossing has gone
    onBatteryChanged: { frozen = false; console.warn("dessert: power", battery) }
    Timer { interval: 2000; repeat: true; running: root.battery === "still" && !root.frozen; onTriggered: root.frozen = !root.taken }
    Loader { id: windowsWatch; anchors.fill: parent; source: "watch/Windows.qml" }      // where a module is missing the scene just never rests
    Loader { id: powerWatch; source: "watch/Power.qml" }
    onCoveredChanged: if (covered) nap.restart(); else { nap.stop(); asleep = false }
    onAsleepChanged: console.warn("dessert:", asleep ? "asleep" : "awake", width + "x" + height)
    Timer { id: nap; interval: 2000; onTriggered: root.asleep = root.covered }

    // ---- settings: ~/.config/dessert/config.yaml (lib/config.js) ----
    property var cfg: Conf.defaults()
    property string cfgText: ""
    Loader { id: files; source: "watch/Files.qml" }      // without it: the defaults, and the position in the wallpaper's own settings
    Connections {
        target: files.item
        function onRead(config, position, sky) {
            const r = Conf.parse(config), text = JSON.stringify(r.cfg); for (const n of r.notes) if (text !== root.cfgText) console.warn("dessert: config.yaml,", n)
            root.found = Conf.coords(position); if (text !== root.cfgText) { root.cfgText = text; root.cfg = r.cfg }
            // the last known sky, while the weather service has not answered (or cannot, on the lock screen): ms lat lon utc cloud wind from rain
            const s = sky.split(" ").map(Number)
            if (root.weatherKnown || root.weatherOverride !== "" || s.length !== 8 || s.some(isNaN) || Date.now() - s[0] > 3 * 3600000) return
            if (root.place !== "auto" && !Conf.coords(root.place) && !root.town) root.town = [s[1], s[2]]
            if (Math.abs(root.lat - s[1]) + Math.abs(root.lon - s[2]) < 0.1) { root.utcOffset = s[3]; root.applyWeather(s[4], s[5], s[6], s[7] > 0) }
        }
    }

    // ---- the place: written in the settings, found by "dessert locate", or a town looked up by name ----
    property var found: null
    property var town: null
    readonly property string place: cfg.place
    readonly property var spotOnEarth: Conf.coords(place) || (place !== "auto" && town) || found || [wall.configuration.Latitude ?? 41.9, wall.configuration.Longitude ?? 12.5]
    readonly property real lat: spotOnEarth[0]
    readonly property real lon: spotOnEarth[1]
    onPlaceChanged: findTown()
    function findTown() {
        town = null; if (place === "auto" || place === "" || Conf.coords(place)) return
        const xhr = new XMLHttpRequest(), name = place
        xhr.onreadystatechange = function () {
            if (xhr.readyState !== XMLHttpRequest.DONE || name !== root.place) return
            try { const r = JSON.parse(xhr.responseText).results[0]; root.town = [r.latitude, r.longitude]; console.warn("dessert: place", r.name, r.country, r.timezone) }
            catch (e) { console.warn("dessert: no such place, or offline:", name) }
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
    // screen drift of the wind: the view faces south, so east is on the left
    readonly property real windVx: {
        const t = (windFrom + 180) * Math.PI / 180
        const h = -Math.sin(t)
        return (h < 0 ? -1 : 1) * Math.max(Math.abs(h), 0.35) * wind
    }
    function applyWeather(c, w, d, r) { cloud = clamp(c / 100, 0, 1); wind = w; windFrom = d; rain = r }
    function fetchWeather() {
        if (weatherOverride !== "") {
            const v = weatherOverride.split(",").map(Number)
            applyWeather(v[0] || 0, v[1] || 0, v[2] || 270, v[3] > 0)
            return
        }
        const xhr = new XMLHttpRequest(), here = spotOnEarth
        xhr.onreadystatechange = function () {
            if (xhr.readyState !== XMLHttpRequest.DONE || xhr.status !== 200 || here !== spotOnEarth && String(here) !== String(spotOnEarth)) return      // moved in the meantime
            try {
                const all = JSON.parse(xhr.responseText), c = all.current
                const code = c.weather_code
                applyWeather(c.cloud_cover, c.wind_speed_10m, c.wind_direction_10m,
                             c.precipitation > 0.05 || (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95)
                weatherKnown = true
                if (all.utc_offset_seconds !== undefined) utcOffset = all.utc_offset_seconds
                if (files.item) files.item.save([Date.now(), lat, lon, utcOffset, c.cloud_cover, wind, windFrom, rain ? 1 : 0])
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
        if (weatherOverride !== "" || !weatherKnown || !cfg.animations.living_dunes) return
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
    readonly property real oasisDay: oasisTry >= 0 ? oasisTry : oasisSince > 0 ? (now.getTime() - oasisSince) / 86400000 : 99
    property bool weatherKnown: false
    onNowChanged: moveSand()
    onWeatherOverrideChanged: fetchWeather()
    onSpotOnEarthChanged: move.restart()
    Timer { id: move; interval: 200; onTriggered: root.fetchWeather() }
    Timer {
        interval: 30 * 60000; running: true; repeat: true; triggeredOnStart: true
        onTriggered: root.fetchWeather()
    }

    property date now: new Date()
    readonly property var sunPos: Sky.sun(root.when(), lat, lon)
    readonly property var moonInfo: Sky.moon(root.when())
    readonly property real elev: sunPos.elevation

    function when() {
        const d = new Date(now.getTime())
        if (simHour < 0) return d
        const h = there(d); h.setUTCHours(Math.floor(simHour), Math.round((simHour % 1) * 60), 0, 0)
        return new Date(h.getTime() - utcOffset * 1000)
    }

    Timer {
        interval: 60000; running: true; repeat: true
        onTriggered: root.now = new Date()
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
    readonly property real sunVisible: clamp((elev + 4) / 3, 0, 1)

    // Accent colour for the whole system (used when "accent from wallpaper" is on)
    Binding {
        target: root.wall
        property: "accentColor"
        value: root.elev < -8 ? "#C8A87A" : (root.elev < 6 ? "#A67F8E" : "#B8753A")
    }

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
    function starY(alt) { return horizonY * (1 - alt / 90) }
    Canvas {
        id: stars
        anchors.fill: parent
        opacity: root.nightness * (1 - 0.85 * root.cloud)
        visible: opacity > 0.01
        readonly property var tick: [root.now, root.lat]
        onTickChanged: if (visible) requestPaint()
        onVisibleChanged: if (visible) requestPaint()
        onWidthChanged: requestPaint()
        onPaint: {
            const ctx = getContext("2d")
            ctx.reset()
            const L = Stars.lst(root.when(), root.lon), s = root.height / 1080
            for (const [ra, dec, mag] of Stars.catalogue()) {
                const [alt, az] = Stars.altAz(ra, dec, L, root.lat)
                if (alt < 1) continue
                const x = root.skyX(az)
                if (x < -4 || x > width + 4) continue
                const r = (mag < 0.5 ? 2.3 : mag < 1.5 ? 1.8 : mag < 2.5 ? 1.4 : mag < 3.6 ? 1.05 : 0.7) * s
                const a = root.clamp(1.12 - mag * 0.16, 0.18, 1) * root.clamp(alt / 14, 0.3, 1)
                ctx.fillStyle = Qt.rgba(245 / 255, 237 / 255, 216 / 255, a)
                ctx.beginPath(); ctx.arc(x, root.starY(alt), r, 0, 2 * Math.PI); ctx.fill()
            }
        }
    }

    // Shooting stars: one every 25-90 s when it is fully night
    Item {
        id: meteor
        anchors.fill: parent
        readonly property bool active: root.motion && root.nightness > 0.6 && root.cfg.animations.shooting_stars
        Rectangle {
            id: streak
            width: root.height * 0.13; height: 2; radius: 1
            opacity: 0
            transformOrigin: Item.Right
            gradient: Gradient {
                orientation: Gradient.Horizontal
                GradientStop { position: 0; color: "transparent" }
                GradientStop { position: 1; color: "#F5EDD8" }
            }
        }
        ParallelAnimation {
            id: fall
            property real tx: 0
            property real ty: 0
            NumberAnimation { target: streak; property: "x"; to: fall.tx; duration: 750; easing.type: Easing.InQuad }
            NumberAnimation { target: streak; property: "y"; to: fall.ty; duration: 750; easing.type: Easing.InQuad }
            SequentialAnimation {
                NumberAnimation { target: streak; property: "opacity"; to: 0.9; duration: 150 }
                NumberAnimation { target: streak; property: "opacity"; to: 0; duration: 600 }
            }
        }
        Timer {
            running: meteor.active
            repeat: true
            interval: 40000
            onTriggered: {
                // during a real meteor shower they come more often and fly away from its radiant
                const sh = Stars.shower(root.when())
                interval = (25000 + Math.random() * 65000) / (1 + 8 * (sh ? sh.rate : 0))
                if (root.cloud > 0.8) return
                streak.x = root.width * (0.2 + Math.random() * 0.55)
                streak.y = root.height * (0.05 + Math.random() * 0.3)
                const right = Math.random() < 0.5
                const a = (18 + Math.random() * 20) * Math.PI / 180
                let th = right ? a : Math.PI - a
                if (sh) {
                    const [alt, az] = Stars.altAz(sh.ra, sh.dec, Stars.lst(root.when(), root.lon), root.lat)
                    const t = Math.atan2(streak.y - root.starY(alt), streak.x - root.skyX(az))
                    if (alt > 0 && Math.sin(t) > 0.2) th = t
                }
                streak.rotation = th * 180 / Math.PI
                const len = root.height * (0.18 + Math.random() * 0.12)
                fall.tx = streak.x + Math.cos(th) * len
                fall.ty = streak.y + Math.sin(th) * len
                fall.restart()
            }
        }
    }

    // Maps a horizontal position (azimuth) and altitude to screen coordinates
    readonly property real horizonY: height * 0.6
    function skyX(az) { return width * (0.5 + (az - 180) / 220) }
    function skyY(alt) { return horizonY - clamp(alt, -6, 70) / 70 * (horizonY - height * 0.12) }

    // Sun with a soft radial glow (Canvas: repainted only when its colour changes, once a minute at most)
    Canvas {
        id: sunItem
        readonly property real r: root.height * 95 / 1080
        readonly property color core: root.mix("#E8D5B7", "#FFF8EC", root.clamp(root.elev / 40, 0, 1))
        width: 7 * r; height: 7 * r
        x: root.skyX(root.sunPos.azimuth) - width / 2
        y: root.skyY(root.elev) - height / 2
        opacity: root.sunVisible * (1 - 0.6 * root.cloud * root.cloud)
        visible: opacity > 0
        onCoreChanged: requestPaint()
        onWidthChanged: requestPaint()
        onPaint: {
            const ctx = getContext("2d")
            ctx.reset()
            const c = width / 2
            const g = ctx.createRadialGradient(c, c, r * 0.9, c, c, width / 2)
            g.addColorStop(0, Qt.rgba(core.r, core.g, core.b, 0.28))
            g.addColorStop(0.35, Qt.rgba(core.r, core.g, core.b, 0.08))
            g.addColorStop(1, Qt.rgba(core.r, core.g, core.b, 0))
            ctx.fillStyle = g
            ctx.fillRect(0, 0, width, height)
            ctx.fillStyle = core
            ctx.beginPath(); ctx.arc(c, c, r, 0, 2 * Math.PI); ctx.fill()
        }
    }

    // Moon: real phase; position stylised opposite to the sun
    Canvas {
        id: moonItem
        readonly property real r: root.height * 46 / 1080
        readonly property real illum: root.moonInfo.illumination
        readonly property bool waxing: root.moonInfo.waxing
        width: 6 * r; height: 6 * r
        x: root.clamp(root.skyX((root.sunPos.azimuth + 180) % 360), root.width * 0.3, root.width * 0.85) - width / 2
        y: root.skyY(Math.min(55, -root.elev * 0.8)) - height / 2
        opacity: root.nightness * (1 - 0.95 * root.cloud)
        visible: opacity > 0.01 && illum > 0.02
        onIllumChanged: requestPaint()
        onWaxingChanged: requestPaint()
        onPaint: {
            const ctx = getContext("2d")
            ctx.reset()
            const cx = width / 2, cy = height / 2, r = moonItem.r
            // halo
            const g = ctx.createRadialGradient(cx, cy, r * 0.8, cx, cy, width / 2)
            g.addColorStop(0, Qt.rgba(232 / 255, 213 / 255, 183 / 255, 0.16))
            g.addColorStop(0.4, Qt.rgba(232 / 255, 213 / 255, 183 / 255, 0.04))
            g.addColorStop(1, Qt.rgba(232 / 255, 213 / 255, 183 / 255, 0))
            ctx.fillStyle = g
            ctx.fillRect(0, 0, width, height)
            // lit part: outer half circle on the lit side + terminator half-ellipse
            const side = waxing ? 1 : -1
            const k = 1 - 2 * illum   // 1 = new, 0 = half, -1 = full
            ctx.fillStyle = "#E8D5B7"
            ctx.beginPath()
            ctx.moveTo(cx, cy - r)
            for (let a = -90; a <= 90; a += 5) {
                const t = a * Math.PI / 180
                ctx.lineTo(cx + side * r * Math.cos(t), cy + r * Math.sin(t))
            }
            for (let a = 90; a >= -90; a -= 5) {
                const t = a * Math.PI / 180
                ctx.lineTo(cx + side * k * r * Math.cos(t), cy + r * Math.sin(t))
            }
            ctx.closePath(); ctx.fill()
        }
        // an eclipse, when there really is one: the shadow of the Earth, copper red inside
        Canvas {
            anchors.fill: parent
            readonly property var e: root.cfg.animations.eclipses && moonItem.visible ? Sky.eclipse(root.when()) : null
            visible: e !== null
            onEChanged: requestPaint()
            onPaint: {
                const ctx = getContext("2d"), c = width / 2, r = moonItem.r; ctx.reset(); if (!e) return
                ctx.beginPath(); ctx.arc(c, c, r + 0.5, 0, 6.2832); ctx.clip()
                const x = c - e.x * r, y = c + e.y * r, u = e.umbra * r, g = ctx.createRadialGradient(x, y, 0, x, y, u * 1.12)      // looking south, east is on the left
                g.addColorStop(0, "rgba(58,16,10,.94)"); g.addColorStop(0.6, "rgba(104,34,18,.9)"); g.addColorStop(0.87, "rgba(120,58,34,.88)"); g.addColorStop(0.93, "rgba(40,24,22,.7)"); g.addColorStop(1, "rgba(20,12,14,0)")
                ctx.fillStyle = g; ctx.fillRect(0, 0, width, height)
            }
        }
    }

    // Overcast: a flat veil over the sky, then drifting clouds
    Rectangle {
        anchors { left: parent.left; right: parent.right; top: parent.top }
        height: root.horizonY + root.height * 0.05
        color: root.mix(root.skyColor(1), "#8C8078", 0.45)
        opacity: root.clamp((root.cloud - 0.4) / 0.6, 0, 1) * 0.55
        visible: opacity > 0
    }
    Item {
        id: clouds
        anchors.fill: parent
        visible: root.cloud > 0.04 && root.cfg.animations.clouds
        clip: true
        property real pos: 0
        Connections { target: root; enabled: clouds.visible; function onBeat(dt) { clouds.pos += root.windVx * 0.4 * dt * root.height / 1080 } }
        Canvas {
            id: cloudCanvas
            width: 2 * root.width; height: root.height * 0.62
            x: ((clouds.pos % root.width) + root.width) % root.width - root.width
            readonly property int level: Math.round(root.cloud * 20) + (root.rain ? 100 : 0)
            opacity: 0.92 - 0.12 * root.nightness
            readonly property var tick: [root.now, root.lat]
            onLevelChanged: requestPaint()
            onTickChanged: requestPaint()
            onWidthChanged: requestPaint()
            onPaint: {
                const ctx = getContext("2d"); ctx.reset()
                Clouds.paintClouds(ctx, root.width, root.height, {
                    cover: root.cloud, elev: root.elev, seed: 5,
                    virga: root.rain ? 0.4 + 0.6 * root.cloud : 0, slant: root.clamp(root.windVx / 60, -0.35, 0.35),
                    W: root.width, shift: cloudCanvas.x,
                    moonX: moonItem.x + moonItem.width / 2, moonK: root.nightness * moonItem.illum,
                    sunX: root.skyX(root.sunPos.azimuth), horizonY: root.horizonY
                })
            }
        }
    }

    // ---- one clock for everything that moves, so each screen is redrawn once per beat; it stops when the scene is still ----
    signal beat(real dt)
    property real clock: 0
    readonly property bool birds: storks.flying || vulture.visible
    // one event at a time: caravan, storks or vulture never share the scene
    readonly property bool taken: birds || show.on || caravan.visible && caravan.walking
    readonly property bool stage: show.on || caravan.visible && caravan.walking || camp.visible || shimmer.visible || windy
    readonly property bool windy: root.cfg.animations.blowing_sand && !root.calm && root.wind > 16 && root.field.layers.length > 0
    Timer {
        property real last: 0
        running: root.motion && (root.birds || root.stage || clouds.visible || magi.visible)
        repeat: true; interval: root.calm && !root.taken ? 200 : (root.birds ? 33 : root.stage ? 50 : 80) * (root.battery === "full" ? 1 : 2)
        onTriggered: {
            const n = Date.now(), dt = Math.min(0.25, (n - last) / 1000); last = n
            root.clock = (root.clock + dt) % 5000
            root.beat(dt)
        }
    }

    // ---- living things (lib/life.js): painted once, then moved and bent by the GPU (shaders/, compiled with qsb) ----
    readonly property real lifeK: Life.lifeScale(height)
    readonly property var lifeC: {
        const o = root.duneOpts(), ls = Dunes.lightState(o), day = root.elev > -4, hz = o.horizon, m = Dunes.duneMix
        return { dark: m(day ? [40, 22, 16] : [16, 11, 13], hz, day ? 0.1 : 0.04), haze: hz,
                 cloth: m([122, 52, 38], [30, 18, 20], day ? 0.15 : 0.8), trim: m([222, 184, 132], [40, 28, 28], day ? 0.1 : 0.7),
                 rim: ls.rim, rimK: day ? ls.rimK * (1 - root.cloud) : 0, lightX: ls.lightX, track: ls.shade,
                 light: m([244, 232, 212], [150, 104, 92], root.clamp((6 - root.elev) / 10, 0, 0.7)), beak: [168, 78, 48] }
    }
    // crest of the middle dunes in px, the ground of caravan and camp (on the hazy far ones they seem to float)
    function skyline(x) {
        const L = root.field.layers, a = Math.floor(x / 2) * 2, f = (x - a) / 2
        let y = height
        for (let i = 2; i < 4 && i < L.length; i++) y = Math.min(y, L[i].crestAt(a) * (1 - f) + L[i].crestAt(a + 2) * f)
        return y
    }

    // birds painted flat from above; bird.vert gives them wings that curve, bank and beat
    component BirdMap: Item {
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
    component Bird: ShaderEffect {
        property var src
        property real k: 1
        property real a1: 0
        property real a2: 0
        property real fold: 0
        property real heading: 0
        property real bank: 0
        property real body: 2
        property real lightSide: root.lifeC.lightX > x ? 1 : -1
        property real side: width
        property real px: 0
        property real py: 0
        width: 76 * k; height: width
        x: px - width / 2; y: py - height / 2
        mesh: GridMesh { resolution: Qt.size(6, 40) }
        vertexShader: "shaders/bird.vert.qsb"; fragmentShader: "shaders/bird.frag.qsb"
    }

    // Vulture: a small flight model; it comes in, circles up on a thermal, then glides away
    BirdMap { id: vultureMap }
    Bird {
        id: vulture
        readonly property bool ok: root.cfg.animations.vulture && !root.calm && root.motion && root.elev > 6 && root.wind < 40 && !root.rain
        property var b: null
        src: vultureMap.tex; body: 2.2
        visible: b !== null
        function start() { b = Life.vultureNew(root.width, root.height, root.height / 1080) }
        Timer {
            running: vulture.ok && !vulture.visible; repeat: true; interval: 20000
            onTriggered: { if (root.taken) { interval = 25000; return } interval = 180000 + Math.random() * 300000; vulture.start() }
        }
        Connections {
            target: root; enabled: vulture.visible
            function onBeat(dt) {
                const b = vulture.b
                Life.vultureStep(b, dt, root.clamp(root.windVx * 0.12, -5, 5) * b.s)
                vulture.k = 1.05 * b.s * (1 + b.d / (1300 * b.s)); vulture.px = b.x; vulture.py = b.z + b.d * 0.42 + root.height * 0.72
                vulture.heading = b.h; vulture.bank = b.bank; vulture.a1 = b.a1; vulture.a2 = b.a2; vulture.fold = b.fold
                if (b.gone) vulture.b = null
            }
        }
    }

    // Storks in a V, crossing the sky every few minutes by day
    BirdMap { id: storkMap; stork: true }
    Item {
        id: storks
        readonly property real k: root.height / 1080 * 1.35
        readonly property bool ok: root.cfg.animations.storks && !root.calm && root.motion && root.elev > 0 && root.wind < 45 && !root.rain
        property bool flying: false
        property real lead: 0
        property real y0: 0.36
        visible: flying
        Timer {
            running: storks.ok && !storks.flying; repeat: true; interval: 60000
            onTriggered: {
                if (root.taken) { interval = 40000; return }
                interval = 240000 + Math.random() * 300000
                storks.lead = -30 * storks.k; storks.y0 = 0.32 + Math.random() * 0.12; storks.flying = true
            }
        }
        Repeater {
            id: flock
            model: 9
            Bird { src: storkMap.tex; body: 1.8; k: storks.k * 0.8; heading: 0.1 }
        }
        Connections {
            target: root; enabled: storks.flying
            function onBeat(dt) {
                storks.lead += 36 * storks.k * dt
                const y = root.height * storks.y0 + (0.5 - storks.lead / root.width) * 30 * storks.k
                for (let i = 0; i < flock.count; i++) {
                    const s = Life.storkAt(root.clock + 100, i, storks.k), it = flock.itemAt(i)
                    it.px = storks.lead + s.x; it.py = y + s.y; it.a1 = s.a1; it.a2 = s.a2; it.fold = s.fold; it.bank = s.bank
                }
                if (storks.lead > root.width + 260 * storks.k) storks.flying = false
            }
        }
    }

    // Dunes drawn live and lit by the real sun or moon (lib/dunes.js); repainted once a minute.
    // Back = far chains (layers 0-3), front = the dominant dune; wind and caravan live in between.
    readonly property var field: Dunes.makeDunes(width, height, sandM, sandAge)
    readonly property real moonLight: root.nightness * moonItem.illum
    function duneOpts() {
        const h = root.skyColor(3)
        return { elev: root.elev, sunX: root.skyX(root.sunPos.azimuth),
                 moonX: moonItem.x + moonItem.width / 2, moonK: root.moonLight,
                 horizon: [Math.round(h.r * 255), Math.round(h.g * 255), Math.round(h.b * 255)] }
    }
    // colour of lifted sand: it glows in the light
    readonly property var sandC: { root.elev; root.moonLight; const ls = Dunes.lightState(root.duneOpts()); return Dunes.duneMix(ls.rim, ls.lit, 0.25) }
    Canvas {
        id: backDunes
        anchors.fill: parent
        readonly property var deps: [root.elev, root.moonLight, root.field]
        onDepsChanged: requestPaint()
        onPaint: { const ctx = getContext("2d"); ctx.reset(); Dunes.paintDunes(ctx, width, height, root.field, root.duneOpts(), 0, 4) }
    }
    // Heat shimmer: calm warm air makes a thin band over the horizon wobble
    ShaderEffect {
        id: shimmer
        readonly property real heat: root.cfg.animations.heat_shimmer && !root.calm && root.motion && root.wind < 35 && root.elev > 12 && root.localHour > 10 && root.localHour < 16.5
                                     ? root.clamp((root.elev - 12) / 15, 0.35, 1) : 0
        visible: heat > 0
        y: Math.round(root.height * 0.575); width: root.width; height: Math.round(root.height * 0.055)
        property var src: ShaderEffectSource { sourceItem: shimmer.visible ? backDunes : null; sourceRect: Qt.rect(0, shimmer.y, shimmer.width, shimmer.height) }
        property real t: root.clock
        property real amp: heat * root.height / 900 * 1.1 / Math.max(1, width)
        property real y0: 0
        property real span: 1
        fragmentShader: "shaders/shimmer.frag.qsb"
    }
    // the living skin of the dunes: cloud shadows, creeping ripples, sand slides (living.frag), read from a flat map of the faces
    component DuneMap: ShaderEffectSource {
        property int from: 0
        property int to: 0
        width: root.width; height: root.height; visible: false; hideSource: true
        sourceItem: Canvas {
            parent: root; width: root.width; height: root.height
            readonly property var field: root.field
            onFieldChanged: requestPaint()
            onPaint: { const ctx = getContext("2d"); ctx.reset(); Dunes.paintDunes(ctx, width, height, root.field, { map: true }, from, to) }
        }
    }
    component Skin: ShaderEffect {
        property var src
        property real from: 0                      // where the skin starts, share of the height
        property real y0: y / Math.max(1, root.height)      // from whole pixels, so that map and dunes coincide
        property real span: height / Math.max(1, root.height)
        property real front: 0
        readonly property var ls: Dunes.lightState(root.duneOpts())
        readonly property real day: root.clamp((root.elev + 1) / 6, 0, 1)
        readonly property var ridge: root.field.layers.length > 4 ? root.field.layers[4] : null
        function v3(c) { return Qt.vector3d(c[0] / 255, c[1] / 255, c[2] / 255) }
        property real s: root.height / 1080
        property real drift: skin.drift
        property real cover: root.cloud
        property real veil: root.clamp((root.cloud - 0.72) / 0.24, 0, 1)
        property real shadow: root.clamp(root.cloud * 6, 0, 1) * (0.62 * day + 0.42 * root.nightness * root.moonLight)
        property real rip: skin.rip
        property real rake: day > 0 ? day * (1 - 0.55 * root.clamp((root.elev - 6) / 40, 0, 1)) : 0.55 * root.moonLight * root.nightness
        property vector2d size: Qt.vector2d(root.width, root.height)
        property vector3d crest: ridge ? Qt.vector3d(ridge.summit[0] / root.width, ridge.summit[1] / root.height, ridge.leftY / root.height) : Qt.vector3d(1, 1, 1)
        property vector3d lit: v3(Dunes.duneMix(ls.lit, ls.rim, 0.45))
        property vector3d dark: v3(ls.shade)
        property vector4d av0: skin.av0
        property vector4d av1: skin.av1
        property vector4d av2: skin.av2
        y: Math.round(root.height * from); width: root.width; height: root.height - y
        visible: ridge !== null && (shadow > 0.01 || front > 0.5)
        fragmentShader: "shaders/living.frag.qsb"
    }
    QtObject {       // state of the skin; it moves with the common clock and never keeps it running on its own
        id: skin
        property real drift: 0
        property real rip: 0
        property real next: 8
        property int k: 0
        property vector4d av0: Qt.vector4d(0, 0, -1, 0)
        property vector4d av1: Qt.vector4d(0, 0, -1, 0)
        property vector4d av2: Qt.vector4d(0, 0, -1, 0)
        function older(a, dt) { return a.z < 0 || a.z > 110 ? Qt.vector4d(0, 0, -1, 0) : Qt.vector4d(a.x, a.y, a.z + dt, a.w) }
        function slide() {
            const s = root.height / 1080, F = root.field.layers[4], x = F.summit[0] + root.width * (0.012 + 0.13 * Math.random())
            const a = Qt.vector4d(x / s, F.crestAt(x) / s + 2, 0, Math.random() * 90), i = k++ % 3
            if (i === 0) av0 = a; else if (i === 1) av1 = a; else av2 = a
        }
    }
    Connections {
        target: root; enabled: root.field.layers.length > 4
        function onBeat(dt) {
            // shortcut: wraps with one visible hop about twice a day, keeps the noise precise
            skin.drift = (skin.drift + root.windVx * 0.0011 * dt) % 1000
            skin.rip = (skin.rip - root.windDir * Math.max(0, root.gust - 16) * 0.006 * dt + 1) % 1
            if (skin.av0.z >= 0) skin.av0 = skin.older(skin.av0, dt)
            if (skin.av1.z >= 0) skin.av1 = skin.older(skin.av1, dt)
            if (skin.av2.z >= 0) skin.av2 = skin.older(skin.av2, dt)
            skin.next -= dt * (0.3 + root.wind / 30)
            if (skin.next < 0) { skin.slide(); skin.next = 14 + 22 * Math.random() }
        }
    }
    DuneMap { id: backMap; from: 0; to: 4 }
    DuneMap { id: frontMap; from: 4; to: 5 }
    Skin { src: backMap; from: 0.53 }
    readonly property real localHour: { const d = root.there(root.when()); return d.getUTCHours() + d.getUTCMinutes() / 60 }

    // Caravan: crosses at a true walking pace (~4 min), then the next one sets out after 5-12 minutes; by day only
    Item {
        id: caravan
        anchors.fill: parent
        opacity: show.on ? 0 : dusk ? 1 : root.clamp((root.elev + 4) / 2, 0, 1)
        visible: opacity > 0
        property var who: null                         // null: the merchants; else one of Tales.groups()
        readonly property var crew: who || Tales.merchants(n)
        readonly property bool dusk: !!(who && who.dusk)
        property int toEvent: 3                        // passages before the next encounter
        readonly property real k: root.lifeK
        readonly property int n: Life.caravanCount(root.width, root.height)
        readonly property real len: Tales.caravanUnits(crew) * k
        readonly property real speed: Life.caravanSpeed(k) * (who ? who.speed : 1)
        property real walked: root.width * 0.62        // the leader's x; keeps counting while the tracks fade
        property real wait: 480                        // seconds before the next one
        readonly property real over: (walked - root.width - len) / speed      // seconds since it left the screen
        readonly property bool walking: over < 0
        function advance(dt) {
            walked += speed * dt
            if (over <= wait || root.birds || show.on || root.elev < -8 && !root.birthday) return
            if (root.battery === "still") return
            if (root.elev > 0 && !root.calm && --toEvent < 0) { toEvent = Math.round(root.cfg.frequency.encounter_every * (0.8 + 0.4 * Math.random())) - 1; if (show.play(show.choose())) return }
            const g = pickGroup(); if (g !== undefined) depart(g)
        }
        function depart(g) { who = g; walked = 0; wait = 300 + Math.random() * 420 }
        property bool party: false                     // on the birthday, every other passage is the feast
        function pickGroup() {
            if (root.birthday && (party = !party)) return Tales.feast("birthday")
            if (root.calm) return root.elev > -1 && Conf.wants(root.cfg, "merchants") ? null : undefined
            const L = Tales.groups().filter(g => Conf.wants(root.cfg, g.id)).filter(g => g.dusk ? root.elev < 5 : root.elev > -1)
            let x = Math.random() * L.reduce((a, g) => a + g.often, 0)
            for (const g of L) if ((x -= g.often) < 0) return g.id === "merchants" ? null : g
            return undefined
        }
        Connections { target: root; enabled: caravan.visible && caravan.walking; function onBeat(dt) { caravan.advance(dt) } }
        Timer { running: root.motion && !show.on && !(caravan.visible && caravan.walking); repeat: true; interval: 2000; onTriggered: caravan.advance(2) }
        function opts(dx, dy) {
            return Object.assign({ x: walked - dx, walked: walked + 1000, k: k, n: n, dir: 1, wind: root.wind, t: walked / speed,
                                   ground: x => root.skyline(x + dx) - dy }, root.lifeC, { lightX: root.lifeC.lightX - dx })
        }
        Canvas {   // footprints: the wind shortens the trail
            id: tracks
            y: root.height * 0.45; width: root.width; height: root.height * 0.25
            opacity: root.clamp(1 - caravan.over / caravan.wait, 0, 1)
            Timer { running: root.motion && caravan.visible && tracks.opacity > 0; repeat: true; interval: 4000; onTriggered: tracks.requestPaint() }
            onWidthChanged: requestPaint()
            onPaint: { const ctx = getContext("2d"); ctx.reset(); Life.paintTracks(ctx, caravan.opts(0, y)) }
        }
        // Every member is painted once in all its poses, on a sheet shared by its twins; from then on the graphics chip moves it.
        readonly property var cast: walking ? Tales.cast(crew, speed / k) : { sheets: [], units: [] }
        Repeater {
            id: sheets
            model: caravan.cast.sheets
            Item {
                id: page
                required property var modelData
                required property int index
                readonly property alias texture: tex
                Canvas {
                    id: sheet
                    readonly property real q: caravan.k * 1.5
                    readonly property var look: Object.assign(Tales.hourLight(root.elev), root.lifeC)
                    readonly property string key: JSON.stringify([q, look.dark, look.cloth, look.trim, look.rim, Math.round(look.rimK * 10), look.dim.toFixed(2), look.glow.toFixed(1), look.lightX > root.width / 2])
                    width: Math.ceil(page.modelData.cols * page.modelData.w * q); height: Math.ceil(page.modelData.frames / page.modelData.cols * page.modelData.h * q)
                    onKeyChanged: turn.restart()
                    Timer { id: turn; interval: 1 + 60 * page.index; running: true; onTriggered: sheet.requestPaint() }      // one at a time: no hiccup
                    onPaint: {
                        if (turn.running) return
                        const ctx = getContext("2d"); ctx.reset()
                        Tales.paintSheet(ctx, Object.assign({}, look, { k: q, wind: root.wind, t: 0, sun: look.lightX > root.width / 2 ? 1 : -1 }), page.modelData)
                    }
                }
                ShaderEffectSource { id: tex; sourceItem: sheet; hideSource: true; visible: false; smooth: true; width: sheet.width; height: sheet.height }
            }
        }
        Repeater {
            id: walkers
            model: caravan.cast.units
            ShaderEffect {
                required property var modelData
                readonly property var s: caravan.cast.sheets[modelData.sheet]
                readonly property int frame: Tales.sheetFrame(s, modelData.seed, caravan.walked, caravan.k)
                readonly property real cx: caravan.walked - modelData.off * caravan.k
                readonly property real reach: s.lean * caravan.k
                readonly property real gl: root.skyline(cx - reach)
                readonly property real gr: reach > 0 ? root.skyline(cx + reach) : gl
                property var src: { sheets.count; return sheets.itemAt(modelData.sheet)?.texture ?? null }      // count: look again once the sheets are there
                property vector4d cell: Qt.vector4d(frame % s.cols / s.cols, Math.floor(frame / s.cols) / (s.frames / s.cols), 1 / s.cols, s.cols / s.frames)
                visible: src !== null && x < root.width && x + width > 0
                width: s.w * caravan.k; height: s.h * caravan.k
                x: cx - s.fx * caravan.k; y: (gl + gr) / 2 - s.fy * caravan.k
                readonly property real tilt: reach > 0 ? Math.atan2(gr - gl, 2 * reach) : 0
                transform: Rotation { origin.x: s.fx * caravan.k; origin.y: s.fy * caravan.k; angle: tilt * 180 / Math.PI }
                readonly property var ties: Tales.sheetTies(s, frame)
                function tie(u, v) {                      // body units -> screen
                    const c = Math.cos(tilt), n = Math.sin(tilt), k = caravan.k
                    return Qt.point(cx + (u * c + v * n) * k, (gl + gr) / 2 + (u * n - v * c) * k)
                }
                readonly property point muzzle: tie(ties[0], ties[1])
                readonly property point saddle: tie(ties[2], ties[3])
                fragmentShader: "shaders/sprite.frag.qsb"
            }
        }
        // lead ropes: a slack curve painted once, stretched from each muzzle to the walker ahead
        Repeater {
            model: caravan.cast.units
            Canvas {
                required property var modelData
                required property int index
                readonly property var from: { walkers.count; return modelData.rope ? walkers.itemAt(index) : null }
                readonly property var ahead: { walkers.count; return modelData.rope ? walkers.itemAt(index - 1) : null }
                readonly property point a: from ? from.muzzle : Qt.point(0, 0)
                readonly property point b: ahead ? ahead.saddle : Qt.point(1, 0)
                readonly property string ink: JSON.stringify(root.lifeC.dark)
                onInkChanged: requestPaint()
                onWidthChanged: requestPaint()
                visible: from !== null && ahead !== null
                antialiasing: true
                width: Math.ceil(62 * caravan.k); height: Math.ceil(16 * caravan.k)
                x: a.x; y: a.y - 2
                transform: [
                    Scale { xScale: Math.hypot(b.x - a.x, b.y - a.y) / width },
                    Rotation { origin.y: 2; angle: Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI }
                ]
                onPaint: {
                    const ctx = getContext("2d"); ctx.reset()
                    ctx.strokeStyle = Life.lifeRgb(root.lifeC.dark, 0.85); ctx.lineWidth = Math.max(0.6, 1.1 * caravan.k)
                    ctx.beginPath(); ctx.moveTo(0, 2); ctx.quadraticCurveTo(width / 2, 2 + 20 * caravan.k, width, 2); ctx.stroke()
                }
            }
        }
    }

    // The three kings: from 24 December to 6 January, by night, each night a little further, towards the comet
    readonly property bool birthday: { const b = Conf.dayMonth(cfg.birthday), d = there(now); return cfg.calendar.birthday && b !== null && b[0] === d.getUTCDate() && b[1] === d.getUTCMonth() + 1 }
    property real magiTry: -1                          // a night asked for by "dessert show"
    readonly property var magiAt: magiTry >= 0 ? magiTry : cfg.calendar.magi ? Tales.magiNight(there(when())) : null
    onBirthdayChanged: if (birthday) { caravan.party = false; caravan.wait = Math.min(caravan.wait, 5) }
    Item {
        id: magi
        anchors.fill: parent
        visible: root.magiAt !== null && root.nightness > 0.02
        opacity: show.on ? 0 : root.nightness * (1 - 0.8 * root.cloud * (root.rain ? 1 : 0.6))
        Behavior on opacity { NumberAnimation { duration: 1500 } }
        readonly property real goal: root.width * (0.24 + 0.49 * Math.min(1, (root.magiAt ?? 0) / 13))
        readonly property bool arrived: root.magiAt >= 13
        property real at: goal
        property real pace: 0
        property real still: 0                         // seconds since the kings were last painted
        property real walked: 1000
        onGoalChanged: if (Math.abs(goal - at) > root.width * 0.03) at = goal      // a new night, or a new screen
        // they rest, looking at the star, and now and then walk on a few steps
        Connections {
            target: root; enabled: magi.visible
            function onBeat(dt) {
                const k = root.lifeK, far = magi.goal - magi.at, want = far > 34 * k || magi.pace > 0 && far > 6 * k ? 1 : 0
                magi.pace += (want - magi.pace) * Math.min(1, dt * 1.5); if (magi.pace < 0.01) magi.pace = 0
                const d = Life.caravanSpeed(k) * 0.6 * magi.pace * dt; magi.at += d; magi.walked += d
                if ((magi.still += dt) > 0.25 || magi.pace > 0) { magi.still = 0; kings.requestPaint() }      // standing, only lamps and cloth stir
            }
        }
        Canvas {
            id: comet
            readonly property real s: root.height * 0.3
            width: s * 1.3; height: s * 1.1; x: root.width * 0.77 - s; y: root.starY(48) - s * 0.8
            opacity: 0.9 + 0.1 * Math.sin(root.clock * 1.7)
            onSChanged: requestPaint()
            onPaint: { const ctx = getContext("2d"); ctx.reset(); Tales.paintComet(ctx, s, s * 0.8, s) }
        }
        Still { spot: root.width * 0.77; props: magi.visible ? [Tales.hut()] : [] }
        Canvas {
            id: kings
            readonly property var who: Tales.feast("magi")
            width: Math.ceil((Tales.caravanUnits(who) + 260) * root.lifeK); height: Math.ceil(420 * root.lifeK)
            x: Math.round(magi.at - width + 130 * root.lifeK)
            y: { let m = root.height; for (let i = 0; i <= 12; i++) m = Math.min(m, root.skyline(Math.max(0, Math.min(root.width, x + width * i / 12)))); return Math.round(m - 190 * root.lifeK) }
            onPaint: {
                const ctx = getContext("2d"), o = show.look(x, y); ctx.reset()
                Tales.paintTroop(ctx, Object.assign(o, { x: magi.at - x, dir: 1, walked: magi.walked, k: root.lifeK, run: 0, go: magi.pace, dim: o.dim * 0.75,
                    pose: (i, u) => ({ kneel: magi.arrived && u.t === "person" ? 1 : 0, bow: magi.arrived && u.t === "person" ? 0.5 : 0 }) }), who)
            }
        }
    }

    // Night camp around a fire, on the flattest spot of the skyline
    Item {
        id: camp
        readonly property real k: root.lifeK
        property real spot: 0                 // chosen once a night: the dunes move, the camp does not hop
        readonly property bool ready: visible && root.field.layers.length > 0
        function pick() { if (ready) spot = Life.campSpot(x => root.skyline(x), root.width * 0.12, root.width * 0.85, k) }
        onReadyChanged: pick()
        onKChanged: pick()
        width: 920 * k; height: 700 * k
        x: Math.round(spot - width / 2); y: Math.round(root.skyline(spot) - height / 2)
        opacity: root.cfg.animations.night_camp && root.magiAt === null ? root.clamp((-root.elev - 3) / 4, 0, 1) : 0
        visible: opacity > 0
        ShaderEffect {
            anchors.fill: parent
            property real t: root.clock
            property real wind: root.clamp(root.windVx, -18, 18)
            property vector2d box: Qt.vector2d(920, 700)
            fragmentShader: "shaders/fire.frag.qsb"
        }
        Canvas {
            anchors.fill: parent
            readonly property string key: JSON.stringify([root.lifeC.dark, camp.spot, camp.k])
            onKeyChanged: requestPaint()
            onPaint: {
                const ctx = getContext("2d"); ctx.reset()
                const dx = camp.x, dy = camp.y
                Life.paintCamp(ctx, { x: camp.spot - dx, k: camp.k, ground: x => root.skyline(x + dx) - dy, dark: root.lifeC.dark })
            }
        }
    }

    // Oasis left by the rain: painted once a minute, in the hollow it has chosen
    component Still: Canvas {
        property var props: []                         // what to paint, in scene units from the middle of the canvas
        property real spot: 0
        property real r: 0
        readonly property real k: root.lifeK
        readonly property real flat: root.field.layers.length > 0 ? show.level(spot, r) : 0
        width: Math.ceil(1500 * k); height: Math.ceil(520 * k)
        x: Math.round(spot - width / 2); y: Math.round(flat - 390 * k)
        readonly property var deps: [props, spot, flat, k, root.lifeC]
        onDepsChanged: requestPaint()
        onPaint: {
            const ctx = getContext("2d"); ctx.reset(); if (!props.length || !root.field.layers.length) return
            const o = show.look(x, y); if (r > 0) o.ground = X => show.levelled(X + x, spot, flat, r) - y
            Tales.paintScene(ctx, width, height, props.map(p => Object.assign({ x: width / 2 / k }, p)), o, show.sky())
        }
    }
    Still {
        id: oasis
        readonly property var life: Tales.poolLife(root.oasisDay)
        readonly property bool there: root.cfg.animations.oasis && root.oasisDay < 41 && root.oasisDay > 0.2
        property bool busy: false                      // a scene is drawing it
        r: 370; visible: there && !busy
        onThereChanged: if (there) spot = show.place(0)
        onWidthChanged: if (there) spot = show.place(0)
        props: there ? [{ prop: "pool", r: 370, life: Object.assign({}, life, { rain: 0 }) }] : []
    }
    // what the desert keeps for a day: a cairn, or bones. "kind|share of the width|ms"
    Still {
        id: relic
        readonly property var m: (root.wall.configuration.Relic ?? "").split("|")
        spot: root.width * Number(m[1] || 0)
        visible: m.length === 3 && root.now.getTime() - Number(m[2]) < 86400000 && !show.on
        props: visible ? [{ prop: m[0] }] : []
    }

    // ---- encounters and tales (lib/caravans.js): one at a time, where the ground is good ----
    Item {
        id: show
        anchors.fill: parent
        property var ev: null
        property var acts: null
        property real t: 0
        property real at: 0                            // screen x of the scene's origin
        property real k: root.lifeK
        property real y0: 0
        property real spot: 0                          // where the ground is levelled, for the cave or the pool
        property real flat: 0
        property real r: 0
        readonly property bool on: ev !== null
        readonly property real span: 1600              // scene units the scripts reckon with
        readonly property var cave: acts ? acts.find(a => a.rise !== undefined) || null : null
        property real rise: 0
        property real open: 0
        property real glow: 0
        property real pour: 0
        property var seen: { try { return JSON.parse(root.wall.configuration.Seen || "{}") } catch (e) { return {} } }
        opacity: 0
        function look(dx, dy) {
            const c = root.lifeC, h = Tales.hourLight(root.elev), st = Dunes.lightState(root.duneOpts()), hz = root.duneOpts().horizon
            return Object.assign({ k: root.lifeK, wind: root.wind, t: root.clock, sand: Dunes.duneMix(st.lit, hz, 0.12), ground: X => root.skyline(X + dx) - dy }, c, h, { lightX: c.lightX - dx })
        }
        function sky() { return [0, 3].map(i => { const c = root.skyColor(i); return [Math.round(c.r * 255), Math.round(c.g * 255), Math.round(c.b * 255)] }) }
        // the ground made level around x: it takes the lowest height there, so that nothing floats
        function level(x, r) { if (!(r > 0)) return root.skyline(x); let m = 0; for (let i = -8; i <= 8; i++) m = Math.max(m, root.skyline(x + i / 8 * r * 1.05 * root.lifeK)); return m }
        function levelled(X, x, y, r) { const q = Tales.lifeStep(Math.abs(X - x) / root.lifeK, r * 1.1, r * 1.8); return q >= 1 ? root.skyline(X) : y + (root.skyline(X) - y) * q }
        // the flattest stretch in sight, clear of the front dune and of the camp; chance > 0 lets other good places win now and then
        function place(chance) {
            const L = root.field.layers, k = root.lifeK; let best = root.width / 2, cost = 1e9
            for (let x = root.width * 0.24; x < root.width * 0.78; x += 20) {
                let lo = 1e9, hi = 0, c = 0
                for (let i = -10; i <= 10; i++) { const X = x + i * 48 * k, y = root.skyline(X); lo = Math.min(lo, y); hi = Math.max(hi, y)
                    for (let j = 3; j < L.length; j++) { const e = L[j].crestAt(Math.round(X / 2) * 2); if (e > y + 2) c += 3 * Math.max(0, y + 90 * k - e) } }
                c += (hi - lo) * 6; if (camp.visible) c += Math.max(0, 900 * k - Math.abs(x - camp.spot)); if (oasis.there && chance > 0) c += Math.max(0, 800 * k - Math.abs(x - oasis.spot))
                c *= 1 + chance * Math.random(); if (c < cost) { cost = c; best = x }
            }
            return best
        }
        // ---- which one: the hard and the fabulous ones spaced as the settings say ----
        readonly property var rare: Conf.rare()
        function fits(id) {
            if (!Conf.wants(root.cfg, id)) return false
            const day = root.elev > 4, pool = oasis.there && oasis.life.water > 0.3
            if (id === "flying_carpet") return root.nightness > 0.6 && moonItem.visible && root.cloud < 0.7
            if (id === "forty_thieves" || id === "cave_of_wonders") return day || root.elev < -8
            if (id === "sunbather") return root.elev > 10 && root.cloud < 0.6 && !root.rain
            if (id === "sandstorm") return day && root.wind > 22
            if (id === "mirage" || id === "camel_knows") return shimmer.heat > 0 && root.cloud < 0.25 && (id === "mirage" || pool)
            if (id === "watering") return day && pool
            return day
        }
        function choose() {
            const now = Date.now(), D = 86400000, L = Tales.scenes().map(e => e.id).filter(fits)
            const R = now - (seen.last || 0) >= root.cfg.frequency.rare_every_hours * D / 24 ? L.filter(id => rare.includes(id) && now - (seen[id] || 0) >= root.cfg.frequency.same_rare_after_days * D) : []
            const C = R.length ? R : L.filter(id => !rare.includes(id) && id !== seen.common)
            return C.length ? C[Math.floor(Math.random() * C.length)] : ""
        }
        function play(id) {
            const e = Tales.scenes().find(e => e.id === id); if (!e || on || !root.field.layers.length) return false
            const A = e.start(span), pool = A.find(a => a.prop === "pool"), hole = A.find(a => a.rise !== undefined), C = root.lifeK
            k = C; r = 0; y0 = 0; at = 0
            if (id === "flying_carpet") {                    // round the real moon, at its size
                A[0].hide = true; const up = moonItem.visible, mx = up ? moonItem.x + moonItem.width / 2 : root.width * 0.6, my = up ? moonItem.y + moonItem.height / 2 : root.height * 0.2
                k = moonItem.r / 46; at = mx - span * 0.55 * k; y0 = Math.round(my - 98 * k)
            } else {
                r = pool ? 370 : hole ? 300 : 0
                const mid = pool ? pool.x : hole ? hole.x : span / 2; spot = pool && oasis.there ? oasis.spot : place(0.5); at = spot - mid * C; flat = level(spot, r)
                if (pool) { pool.r = 370; pool.life = oasis.there ? Object.assign({}, oasis.life, { rain: 0 }) : Tales.standing(); oasis.busy = oasis.there }
                let top = flat - (hole ? 440 : 250) * C, low = flat + 120 * C
                for (let X = 0; X <= root.width; X += 40) { const y = root.skyline(X); top = Math.min(top, y - 190 * C); low = Math.max(low, y + 20 * C) }
                y0 = Math.round(top); boards.height = Math.ceil(low - top)
            }
            if (id === "flying_carpet") boards.height = Math.ceil(330 * k)
            const s = Object.assign({}, seen), now = Date.now(); if (rare.includes(id)) s[id] = s.last = now; else s.common = id
            seen = s; root.keep("Seen", JSON.stringify(s))
            t = 0; acts = A; ev = e; console.warn("dessert: scene", id); return true
        }
        function finish() {
            const c = acts.find(a => (a.prop === "cairn" || a.prop === "bones") && !a.hide)
            if (c && (c.k === undefined || c.k > 0.5)) root.keep("Relic", [c.prop, ((at + c.x * k) / root.width).toFixed(4), Date.now()].join("|"))
            ev = null; acts = null; oasis.busy = false; opacity = 0
            caravan.who = null; caravan.wait = 150 + Math.random() * 300; caravan.walked = root.width + caravan.len + 1
        }
        // at night there are no caravans to count: now and then a tale, when one is due
        Timer { running: root.motion && !root.calm && root.elev < -8; repeat: true; interval: 30000; onTriggered: if (!root.taken && Math.random() < 0.03) { const id = show.choose(); if (show.rare.includes(id)) show.play(id) } }
        // "forty_thieves", "caravan:elefanti" or "oasis:12": seen at once (dessert show)
        readonly property string ask: root.wall.configuration.ShowEvent ?? ""
        onAskChanged: later.restart()
        Timer {
            id: later; interval: 1500; running: true
            onTriggered: {
                if (show.ask === "" || show.ask[0] === "-") return
                const [a, b] = show.ask.split(":"); root.keep("ShowEvent", "-" + Date.now())      // always a new value: one equal to what was loaded is not written, and the scene would play again at the next login
                if (a === "oasis") { root.oasisTry = b === undefined || b === "" ? -1 : Number(b); return }
                if (a === "magi") { root.magiTry = b === undefined || b === "" ? -1 : Number(b); return }
                if (a === "caravan") { if (!show.on) { const g = Tales.groups().concat(Tales.feast("birthday")).find(g => g.id === b); if (g) caravan.depart(b === "merchants" ? null : g) } return }
                if (show.on) show.finish()
                show.play(a)
            }
        }
        Connections {
            target: root; enabled: show.on
            function onBeat(dt) {
                const e = show.ev, A = show.acts; show.t += dt
                if (show.t > e.long) { show.finish(); return }
                e.step(A, show.t, dt, show.span)
                show.opacity = root.clamp(Math.min(show.t, e.long - show.t) / 2, 0, 1) * (1 - (A.veil || 0))      // a night goes by: they fade and come back
                const c = show.cave; if (c) { show.rise = c.rise; show.open = c.open; show.glow = c.glow * (0.86 + 0.14 * Math.sin(root.clock * 5) * Math.sin(root.clock * 3.1)); show.pour = c.pour }
                boards.requestPaint()
            }
        }
        component Cave: Item {                         // the head comes out of the ground: cut at its level
            id: den
            property real front: 0
            readonly property real q: 1.02 * show.k
            visible: show.cave !== null && show.rise > 0.01
            clip: true
            x: Math.round(show.spot - 330 * q); width: Math.ceil(760 * q); height: Math.ceil(350 * q); y: Math.round(show.flat + 5 * show.k) - height
            ShaderEffect {
                width: parent.width; height: parent.height
                y: (1 - show.rise) * height; x: show.pour * 1.5 * show.k * Math.sin(root.clock * 47)
                readonly property var look: { root.lifeC; return show.look(0, 0) }
                readonly property var jaw: Tales.jaw(show.open)
                function v3(c) { return Qt.vector3d(c[0] / 255, c[1] / 255, c[2] / 255) }
                property var src: caveTex
                property real fa: jaw[0]
                property real fb: jaw[1]
                property real fmix: jaw[2]
                property real glow: show.glow
                property real open: show.open
                property real pour: show.pour
                property real t: root.clock
                property real front: den.front
                property vector3d sand: v3(look.sand)
                property vector3d lit: v3(Tales.lifeMix(look.sand, [255, 232, 186], 0.12 + 0.1 * look.rimK))
                property vector3d dark: v3(Tales.lifeMix(Tales.lifeMix(look.sand, [92, 44, 58], 0.62), look.dark, 0.25 + 0.25 * look.dim))
                property vector3d tooth: v3(Tales.lifeMix([246, 230, 200], look.dark, 0.6 * look.dim))
                fragmentShader: "shaders/cave.frag.qsb"
            }
        }
        Image { id: caveTex; source: show.cave ? "images/cave.png" : ""; visible: false; smooth: true }
        Cave {}
        Canvas {
            id: boards
            y: show.y0; width: root.width
            onPaint: {
                const ctx = getContext("2d"); ctx.reset(); const A = show.acts; if (!A) return
                const e = show.ev.id, dx = show.at, o = show.look(dx, y), storm = A.storm || 0
                o.k = show.k; o.left = dx / show.k; o.wind += 45 * storm
                if (show.r > 0) o.ground = X => show.levelled(X + dx, show.spot, show.flat, show.r) - y
                if (e === "cave_of_wonders") o.y0 = (show.flat - y) / show.k - 366
                const veil = A.veil; A.veil = 0; A.storm = 0
                ctx.save(); ctx.translate(dx, 0); Tales.paintScene(ctx, width, height, A, o, show.sky()); ctx.restore()
                A.veil = veil; A.storm = storm
                if (e === "flying_carpet" && moonItem.visible && A[1].behind) {      // gone behind the moon
                    ctx.globalCompositeOperation = "destination-out"; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.arc(moonItem.x + moonItem.width / 2, moonItem.y + moonItem.height / 2 - y, moonItem.r, 0, 6.2832); ctx.fill()
                }
            }
        }
        Cave { front: 1 }
    }
    Rectangle {      // the sandstorm of the scene, over everything but the front dune
        anchors.fill: parent; color: root.sandColor
        opacity: show.acts && show.t > 0 ? 0.55 * (show.acts.storm || 0) : 0; visible: opacity > 0
    }

    // Wind: sand streams off the brinks in gusts (plume.frag) and runs along the front dune (sheet.frag).
    // Sand moves above ~20 km/h; gusts follow a slow 12 s cycle plus a 2.5 s flicker.
    readonly property real windDir: root.windVx < 0 ? -1 : 1
    readonly property real gust: root.windy ? root.wind * (1 + 0.25 * Wind.windNoise(root.clock / 12, 1) + 0.1 * Wind.windNoise(root.clock / 2.5, 2)) : 0
    readonly property color sandColor: Qt.rgba(root.sandC[0] / 255, root.sandC[1] / 255, root.sandC[2] / 255, 1)
    component Plumes: Repeater {
        property int from: 0
        property int to: 0
        model: {
            const out = []
            for (const L of root.field.layers) if (L.i >= from && L.i < to)
                for (const d of L.dunes) if (d.brinkX > -20 && d.brinkX < root.width + 20)
                    out.push({ bx: d.brinkX, by: L.crestAt(d.brinkX), h: Math.min(d.h, root.height * 0.1), near: L.t })
            return out
        }
        ShaderEffect {
            required property var modelData
            required property int index
            property real t: root.clock
            property real dir: root.windDir
            property real power: Math.min(1.5, Math.pow(Math.max(0, (root.gust - 21) / 20), 1.3)) * (1 - 0.7 * root.nightness)
            property real seed: index + modelData.near
            property vector2d size: Qt.vector2d(width, height)
            property real s: root.height / 1080 * (0.6 + 0.5 * modelData.near)
            property color sand: root.sandColor
            width: 4.5 * modelData.h; height: 1.4 * modelData.h
            x: dir > 0 ? modelData.bx : modelData.bx - width; y: modelData.by - 0.45 * height
            visible: root.windy && power > 0.01
            fragmentShader: "shaders/plume.frag.qsb"
        }
    }
    Plumes { from: 1; to: 4 }

    // A far dust devil now and then: warm hours, light wind; one every 10-30 minutes, 40-120 s long
    Canvas {
        id: devil
        readonly property real s: root.height / 1080
        readonly property bool ok: root.cfg.animations.dust_devil && !root.calm && root.motion && root.wind < 20 && root.elev > 8 && root.localHour > 11 && root.localHour < 16
        property real colH: root.height * 0.08
        property real life: 60
        property real drift: 0
        property real x0: 0
        width: 60 * s; height: colH * 1.3
        y: root.field.layers.length > 1 ? root.field.layers[1].crestAt(x + width / 2) + root.height * 0.004 - height : 0
        opacity: 0
        visible: devilRun.running
        transform: Rotation { id: devilSway; origin.x: devil.width / 2; origin.y: devil.height; angle: 0 }
        onPaint: {
            const ctx = getContext("2d"); ctx.reset()
            const c = root.sandC, cx = width / 2 - root.windDir * colH * 0.09
            for (let k = 0; k < 14; k++) {
                const u = k / 13, yy = height - colH * u, w = s * (5 + 16 * Math.pow(u, 1.4)), xx = cx + root.windDir * colH * 0.18 * u
                const g = ctx.createRadialGradient(xx, yy, 0, xx, yy, w)
                g.addColorStop(0, "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + (0.16 * (1 - 0.6 * u)) + ")")
                g.addColorStop(1, "rgba(" + c[0] + "," + c[1] + "," + c[2] + ",0)")
                ctx.fillStyle = g; ctx.fillRect(xx - w, yy - w, 2 * w, 2 * w)
            }
        }
        ParallelAnimation {
            id: devilRun
            NumberAnimation { target: devil; property: "x"; from: devil.x0; to: devil.x0 + devil.drift; duration: devil.life * 1000 }
            SequentialAnimation {
                NumberAnimation { target: devil; property: "opacity"; to: 1; duration: 5000 }
                PauseAnimation { duration: devil.life * 1000 - 10000 }
                NumberAnimation { target: devil; property: "opacity"; to: 0; duration: 5000 }
            }
            SequentialAnimation {
                loops: Math.ceil(devil.life / 1.4)
                NumberAnimation { target: devilSway; property: "angle"; to: 4; duration: 700; easing.type: Easing.InOutSine }
                NumberAnimation { target: devilSway; property: "angle"; to: -4; duration: 700; easing.type: Easing.InOutSine }
            }
        }
        Timer {
            running: devil.ok && !devilRun.running
            interval: 600000 + Math.random() * 1200000
            onTriggered: {
                devil.life = 40 + Math.random() * 80
                devil.colH = root.height * (0.06 + Math.random() * 0.05)
                devil.x0 = devil.x = root.width * (0.15 + Math.random() * 0.7)
                devil.drift = root.windDir * (2 + root.wind * 0.4) * devil.s * devil.life
                devil.requestPaint()
                devilRun.restart()
                interval = 600000 + Math.random() * 1200000
            }
        }
    }

    Canvas {
        id: frontDune
        anchors.fill: parent
        readonly property var deps: [root.elev, root.moonLight, root.field]
        onDepsChanged: requestPaint()
        onPaint: { const ctx = getContext("2d"); ctx.reset(); Dunes.paintDunes(ctx, width, height, root.field, root.duneOpts(), 4, 5) }
    }
    Skin { src: frontMap; front: 1; from: 0.62 }
    Plumes { from: 4; to: 5 }
    ShaderEffect {
        id: saltation
        y: Math.round(root.height * 0.6); width: root.width; height: root.height - y
        visible: root.windy && power > 0.01
        property var src: ShaderEffectSource { sourceItem: saltation.visible ? frontDune : null; sourceRect: Qt.rect(0, saltation.y, saltation.width, saltation.height) }
        property real t: root.clock
        property real dir: root.windDir
        property real power: Math.min(1.4, Math.max(0, (root.gust - 24) / 22)) * (1 - 0.7 * root.nightness)
        property real y0: 0
        property real span: 1
        property vector2d size: Qt.vector2d(width, height)
        property real s: root.height / 1080
        property color sand: root.sandColor
        fragmentShader: "shaders/sheet.frag.qsb"
    }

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
        color: "#F0E2C8"
        opacity: root.clamp(root.elev / 60, 0, 1) * 0.14
    }

    // Rain never reaches the dunes here (see virga in clouds.js); the light only dims a little
    Rectangle {
        anchors.fill: parent
        color: "#1A120E"
        opacity: root.rain ? 0.08 : 0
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
