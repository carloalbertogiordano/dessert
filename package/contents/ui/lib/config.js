.pragma library
// ~/.config/dessert/config.yaml: every setting, its default, and the small part of YAML it needs
// (one level of sections, "key: value", comments, quotes). Unknown keys and bad values are reported and ignored.

const CARAVANS = ["merchants", "salt", "nomads", "camel_riders", "horsemen", "pilgrims", "shepherd", "wayfarer", "royal_procession", "water_carriers", "manuscripts", "lanterns", "oryx", "wedding", "army", "falconer", "camel_herd", "elephants", "chariots", "ostriches", "gazelles", "fennecs", "archaeologist", "gods", "medjay", "deep_desert", "pilot", "stardust_crusaders", "coconut_knights", "road_warriors", "tourists", "tortoises", "block_haulers", "crocodile_keeper", "last_journey", "sacred_barque", "gate_team", "treasure_hunters", "grail_riders", "scrap_traders", "pirates"]
const ENCOUNTERS = ["greeting", "overtaking", "hunt", "curious_fennec", "lost_goat", "rescue", "birth", "raiders", "sandstorm", "watering", "mirage", "camel_knows"]
const RARE = ["successful_hunt", "ambush", "duel", "too_late", "fallen_camel", "sunbather", "flying_carpet", "forty_thieves", "cave_of_wonders", "visitors", "impostor"]
const SKY = ["clouds", "thunderstorms", "rainbow", "shooting_stars", "planets", "comets", "eclipses", "storks", "vulture", "insects", "fennec", "spaceships", "worm", "heat_shimmer", "dust_devil", "blowing_sand", "living_dunes", "oasis", "flowers", "ruins", "curiosities", "night_camp"]

function all(names) { const o = {}; for (const k of names) o[k] = true; return o }
function defaults() {
    return { birthday: "", place: "auto", scenery: "desert, pyramids, nile, west_bank, temples, star_gate, lost_city, rose_city, two_suns, ship_graveyard", caravan_size: "normal", caravans_at_night: false, check_updates: true,
             rest: { when_covered: true, see_through: "", on_battery: "saver" },
             frequency: { encounter_every: 7, rare_every_hours: 3, same_rare_after_days: 3 },
             calendar: { magi: true, new_year: true, birthday: true, halloween: true },
             animations: all(SKY), caravans: all(CARAVANS), encounters: all(ENCOUNTERS), rare: all(RARE) }
}

function scalar(s) {
    const q = s.match(/^(["'])(.*?)\1\s*(#.*)?$/); if (q) return q[2]
    s = s.replace(/(^|\s)#.*$/, "").trim()
    if (/^(true|yes|on)$/i.test(s)) return true
    if (/^(false|no|off)$/i.test(s)) return false
    return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : s === "~" || s === "null" ? "" : s
}
const SCENERY = ["desert", "pyramids", "nile", "west_bank", "temples", "star_gate", "lost_city", "rose_city", "two_suns", "ship_graveyard"]
const RANGE = { encounter_every: [1, 1000], rare_every_hours: [0, 100000], same_rare_after_days: [0, 100000] }
const CHOICE = { caravan_size: ["small", "normal", "large"], on_battery: ["full", "slow", "saver", "still"] }

// text -> { cfg, notes }
function parse(text) {
    const cfg = defaults(), notes = []; let into = cfg
    text.split(/\r?\n/).forEach((line, i) => {
        if (/^\s*(#|$|---)/.test(line)) return
        const m = line.match(/^(\s*)([A-Za-z_]+)\s*:(?:\s+(.*))?$/), at = "line " + (i + 1) + ": "
        if (!m) { notes.push(at + "not understood"); return }
        const [, indent, key, rest] = m, v = scalar(rest || "")
        if (!indent) into = cfg
        if (!into) return                                       // inside an unknown section
        if (!(key in into)) { notes.push(at + "unknown key " + key); if (!indent && v === "") into = null; return }
        const old = into[key]
        if (typeof old === "object") { if (v === "") into = old; else notes.push(at + key + " is a section"); return }
        if (typeof old === "boolean" && typeof v !== "boolean") { notes.push(at + key + " wants true or false"); return }
        if (typeof old === "number" && !(typeof v === "number" && v >= RANGE[key][0] && v <= RANGE[key][1])) { notes.push(at + key + " wants a number from " + RANGE[key][0]); return }
        if (CHOICE[key] && !CHOICE[key].includes(v)) { notes.push(at + key + " wants one of " + CHOICE[key].join(", ")); return }
        if (key === "birthday" && typeof old === "string" && v !== "" && !dayMonth(String(v))) { notes.push(at + "birthday wants day/month, like 14/05"); return }
        if (key === "scenery") { const odd = String(v).toLowerCase().split(/[\s,]+/).filter(s => s && !SCENERY.includes(s)); if (odd.length || !String(v)) { notes.push(at + "scenery wants some of " + SCENERY.join(", ")); return } }
        into[key] = typeof old === "string" ? String(v) : v
    })
    return { cfg: cfg, notes: notes }
}
// "14/05", "14-5", "1990-05-14" -> [day, month]
function dayMonth(s) {
    const iso = s.match(/^\d{4}-(\d{1,2})-(\d{1,2})$/), eu = s.match(/^(\d{1,2})[/.-](\d{1,2})([/.-]\d{2,4})?$/), d = iso ? [+iso[2], +iso[1]] : eu ? [+eu[1], +eu[2]] : null
    return d && d[1] >= 1 && d[1] <= 12 && d[0] >= 1 && d[0] <= [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][d[1] - 1] ? d : null
}
// "43.84, 10.50" -> [lat, lon]; anything else is a town, or auto
function coords(s) { const m = s.match(/^\s*(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)\s*$/); return m && Math.abs(m[1]) <= 90 && Math.abs(m[2]) <= 180 ? [Number(m[1]), Number(m[2])] : null }
// how many travel together, 1 = the usual number: as the settings say, and fewer on battery
function crowd(cfg, battery) { return { small: 0.65, normal: 1, large: 1.35 }[cfg.caravan_size] * ({ slow: 0.8, saver: 0.65 }[battery] || 1) }
// is this caravan or scene switched on?
function wants(cfg, id) { return ![cfg.caravans, cfg.encounters, cfg.rare].some(s => s[id] === false) }
function rare() { return RARE }
