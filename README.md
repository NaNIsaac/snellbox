# Snellbox

An optics puzzle game for the browser. Place, move and turn mirrors, prisms, gratings, beam splitters and
colour filters on an optical table until every detector lights up. The beams follow real optics: the law of reflection,
Snell's law with total internal reflection, dispersion from the Cauchy equation, the grating equation,
and, in the last stage, interference of light as a wave.

[한국어](README.ko.md)

## Play

Open `index.html` in a browser. The game is four static files with no build step and no dependencies;
it works from the file system, from any static web server, and on phones (the board turns to fit a
portrait screen). Music and sound effects are generated in the browser with Web Audio; the note button
turns the music off and the speaker button all sound.

To serve it on your network, for example to try it on a phone:

```sh
python -m http.server 8000
```

## Check the levels

The level checker runs every level through the same optics engine the game uses. It fails if a
level's stored solution does not solve it, if the solution stops working when pieces snap to the
12.5 mm hole grid, or if a level is already solved before the player touches it.

<!-- test -->
```sh
node tools/check-levels.js
```

## Stages

| Stage | Physics | New pieces |
|---|---|---|
| 1 Reflection | θr = θi | flat mirror, alarm sensor, piece tray, beam splitter, gate, relay laser |
| 2 Refraction | n1 sin θ1 = n2 sin θ2 | glass plate, right-angle prism (total internal reflection), dispersing prism, colour filter |
| 3 Diffraction | d (sin θm − sin θi) = mλ | grating, selectable lines per millimetre |
| 4 Interference | I = I1 + I2 + 2√(I1 I2) cos Δφ | phase, Michelson and Mach-Zehnder interferometers |

Pieces in the tray under the board are dragged onto it and dragged off the board to put them back. A gate
opens and a relay laser switches on while the detector it is wired to is lit. Each new piece is introduced by a card, practised in a level built around it, and then combined with
earlier pieces.

The lab, on the title and stage screens, is a sandbox with no goal: a white laser and every piece in the
tray. The hint button shows a written hint first, then one piece's solution position per press.

## Controls

| Action | Mouse and keyboard | Touch |
|---|---|---|
| Place a piece | drag it from the tray | drag it from the tray |
| Move a piece | drag it | drag it |
| Turn a piece | drag anywhere on the ring around it; wheel (Shift finer, Alt coarser); `q` `e` by 1°, `Q` `E` by 0.1° | drag the ring; ±1° and ±0.1° buttons |
| Fine move | arrow keys by one hole, Shift + arrows by 1 mm | |
| Next piece | Tab | tap it |
| Grating lines per mm | `[` `]` | buttons under the board |
| Undo | `z` | undo button |

Turning snaps lightly to multiples of 15°. Pieces with a grey hexagon badge are fixed.

## Model and limits

- Geometry is in millimetres on a 1000 × 600 mm table.
- Glass indices use the Cauchy equation n = A + B/λ² (BK7 and SF11 coefficients).
- Grating orders up to ±3 carry fixed shares of the intensity (0.45, 0.22, 0.05, 0.02).
- For interference the wavelength is drawn about 77,000 times larger than in reality (red is 50 mm),
  so a mirror moved by one 12.5 mm hole shifts a reflected beam by half a red wavelength. Mirrors add a
  phase of π and beam-splitter reflection π/2. Phase changes on total internal reflection and in
  diffraction are ignored.
- Two beams from the same laser at the same wavelength add as amplitudes when they run within about
  1° of each other and start within 5 mm; otherwise intensities add.

## Files

| File | Contents |
|---|---|
| `engine.js` | ray tracer: surfaces, reflection, refraction, diffraction, beam splitting, phase and coherent sums |
| `levels.js` | stages and levels, each with its pieces' start and solution poses |
| `ui.js` | rendering, input, sound and screens |
| `index.html` | page, styles and layout |
| `tools/check-levels.js` | the level checker above |

## License

MIT
