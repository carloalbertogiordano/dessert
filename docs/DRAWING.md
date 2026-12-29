# How the figures are drawn

Whoever crosses the desert is a **dark, warm silhouette with one bright spot**. A figure is about 50 pixels tall: it must be recognised by its outline alone, at a glance, from the other side of the room. When in doubt, take something away.

![Model sheet](model-sheet.jpg)

The bottom row is the size on a 1440p screen. That row decides, not the large ones.

## Size

- One unit is `height × 0.00036` pixels. A camel is 100 units to the head, 52 pixels at 1440p; a standing person is 85, a horse 100 to the ears, an elephant 150.
- At 1080p one pixel is 2.6 units. **Nothing thinner than 2 units**, and nothing that matters thinner than 4: no eyes, fringes, patterns or fingers.
- Children are 0.52 to 0.7 of an adult, young animals about half. Adults differ by a few per cent (0.93 to 1.06), so that a line never looks stamped. Only the gods are larger, 1.34 to 1.6.

## Distance

Four planes (`PLANES` in `lib/dunes.js`), each on the crest of its own chain of dunes. Those further away walk a little faster than they should (`haste`), or they would seem to stand still.

| Plane | Size | |
|---|---|---|
| far | 0.5 | Haze in the dark colour; the nearer dunes hide them now and then |
| middle | 1 | Cave and camp are here |
| near | 1.45 | |
| front | 2.3 | One passage in ten, never a scene |

An oasis lies on one of the first three, a different one each time (`poolPlane`), and only who walks on that plane drinks. Every figure must work at all four: recognisable by its outline at half size, not empty at 2.3. Nothing takes the ground from `skyline(x)` without saying which plane.

## Shape

- Curves everywhere: `lifePath` for bodies, `limb` for what thins towards the end (trunk, tusk, neck), `soft` for cloth. Straight lines are for poles, chests and slabs.
- Every species has its own outline (`HORSE`, `ORYX`, `GAZELLE`, `GOAT`, `SALUKI`…). Never a horse in another colour.
- Legs are as wide as the knee, thin a little towards the foot and end in a flat pad: no balls at the joints.
- People are two shapes, the robe and a darker cloak that opens behind, then a dark head and a turban. The face is never drawn.
- Cloth goes downwind: `o.wind` moves cloaks, veils, turban ends and flags, all the same way.

## Plants

- The same hand as the animals: curves, `limb` for trunks, `lit` for the sun on the edge. Never a zigzag, never balls for fruit.
- A palm is a **date palm**: a slender trunk that leans, a round crown in two layers (the dark leaves behind, the green ones in front), leaflets only on the underside of each leaf, last year's leaves and the dates hanging below.
- Leaves are dull green, close to the silhouette. They are never the accent: that belongs to who comes to drink.
- They grow in uneven groups: a tall one, one leaning away, a young one all leaves; another alone across the water. Grass fills some gaps, not all.
- They grow and dry over days. Look at them on day 9, 16 and 30, and at all three distances.

## Colour

- `tint(o, colour)` for everything, never a plain colour: it deepens the tone and follows the light of the hour.
- Clothes, loads and saddlecloths come from the dyes `CLAY INDIGO CREAM RUST OCHRE OLIVE PLUM TEAL`. They end up close to the silhouette, as they should.
- **One accent for each caravan**, `HOT`, on whoever or whatever the eye should reach first: a saddlecloth, a banner, the palanquin. `SUN` may sit beside it, in a small amount. Only a feast (wedding, royal procession, birthday) has more. Salt is its own accent, and so are lamps.
- Pale animals (oryx, the grey horse, salukis) must stand out from the sand: check them at noon.

## Light

- One light, the same for all: `lit` paints the whole figure in the colour of the sun and then again a hair away from it. Do not draw highlights by hand.
- Shade inside a figure is one darker tone (`lifeMix(…, o.dark, 0.3 to 0.5)`), on the side of the tail. No gradients.
- At night the same figures are nearly black, and only lamps and fires have colour.
- **Every group has its own light by night** (`NIGHT` in `lib/caravans.js`), and no two should be mistaken for each other from afar: a kind (`lantern torch candle paper glow globe string beam blink spirit wild jack`), a colour, and where it hangs. `hook` knows where on a staff, a lance, a saddle or a pack.
- Wild animals carry no lamps: `wild` makes their eyes shine and sends a few fireflies along.
- A light hangs from something: never one in mid-air, but the globes of the deep desert and the spirits of the crusaders. Seen from the front (`paintAhead`) whoever holds it needs the pole too.
- It is painted on the sheets, so its halo must fit in the cell (`unitSpec`); the tests check that it is not cut.

## Composition

- A caravan has a **leader**, a **focal point** with the accent and usually the tallest shape, and a **tail** that ends with somebody small or alone.
- Uneven distances: two or three close together, then a gap. Only an army keeps step.
- One small gesture for each caravan: a child beside the mother, a dog ahead, the soldier who cannot keep up.
- Nobody appears or vanishes in sight: they come in from one side and leave from the other. No fades either: every step is played. What stays on the sand is covered by the sand (`drift`), a newborn comes out from behind its mother.
- The number changes at every passage (`sized`): the leader, the accent and whoever is the only one of a kind always come, the others may stay at home or bring a twin. A group marked `whole` never changes: there is only one Anubis.

## Gestures

- What people and animals do when they see something is in `lib/notice.js`: `SIGHTS` (how near, how long, do they stop) and `DOES` (who does what). `root.sights()` in `Scene.qml` lists what there is to be seen; `root.tell(kind, x, seconds)` adds something that lasts but a moment.
- The body takes them as numbers from 0 to 1, so that every gesture is played both ways: `look` (head back), `point` with `aim` (0 level, 1 at the sky), `shade`, `hi`, `hood`, `bow`, `kneel`; for animals `neck` (above 0 down to drink, below 0 raised).
- Not everybody does the same thing at the same time, and whoever has their hands full only looks.

## Adding a figure

1. Draw it in `lib/caravans.js`, facing right, feet on 0.
2. Add it to `tools/model-sheet.qml` and look at the bottom row first.
3. Give it a light in `NIGHT`: without one the tests fail.
4. Look at it at noon, at sunset and at night, walking, turning round (`paintAhead` has the front view) and with its neck down if it drinks.
5. `node tests/test.mjs` checks the accents, the distances and the lights, `python3 tests/render.py` that everything still plays.
6. Add it to `tools/films.json`, film it with `python3 tools/film.py NAME` and put it in `docs/gallery/caravans.md`.

## A landscape

`lib/lands.js` paints it behind the middle dunes: far things after chain 0, the main one after chain 1, what stands near after chain 3. `SPOTS` says where the main one stands, and what happens there (`lib/doings.js`) goes by the same numbers. A new one wants: its name in `LANDS`, `SCENERY` (`lib/config.js`), `config.example.yaml` and `bin/dessert`; one caravan with `land:`; one thing that happens; a film of each. `node tests/test.mjs` says what is missing.

- Of pale stone, hazier the further away: the caravans in front stay the darkest thing on the screen.
- By night it has one or two warm lights, not a hundred.
- What happens has a mood in `HAPPENS` (`lib/notice.js`): awe, joy, fear or calm say what everybody does. In `DOINGS`, `mate` is the caravan it belongs with, `hail` makes it the answer to a caravan that passes that near, `shy` sends it away when one comes that near (`FLEE`: from when, and to what moment).
- What happens lasts under a minute, or crosses the whole screen; it is painted in a box as small as possible, at every beat.
