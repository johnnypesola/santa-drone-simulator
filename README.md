# Santa drone simulator

A crude, gritty and not entirely serious flying game in Three.js. It is 23 December, and the radar over Finland has Santa down as a drone. Deliver six presents to six chimneys, then make it home to the North Pole alive. You have no weapons.

## Run it

You need [Node.js](https://nodejs.org) 22.12 or newer.

```sh
npm install
npm run dev
```

Then open the address that it prints. The page updates by itself when you save a file.

## Controls

| Key                | Action                                    |
| ------------------ | ----------------------------------------- |
| Arrows or WASD     | Steer, climb and dive                     |
| Space              | Throw a present when the ring turns green |
| Shift              | Turbo (burns magic)                       |
| Scroll, or E and Q | Fly faster or slower                      |
| R                  | Patch up the worst damage (burns magic)   |
| M                  | Map of Finland                            |
| P                  | Pause and settings                        |
| N                  | Music on or off                           |
| Touch or mouse     | Drag anywhere to steer                    |

## Work on it

The game is written in TypeScript, drawn with [Three.js](https://threejs.org) and built with [Vite](https://vite.dev).

| Command            | What it does                                                                        |
| ------------------ | ----------------------------------------------------------------------------------- |
| `npm run dev`      | Runs the game while you work on it                                                  |
| `npm run build`    | Checks the types and puts the finished game in `dist/`, ready for any web server    |
| `npm run preview`  | Runs the finished game from `dist/`                                                 |
| `npm run check`    | Types, linting, formatting and unit tests, all at once                              |
| `npm run format`   | Formats every file                                                                  |
| `npm run test:e2e` | Plays the game in a real browser. Run `npx playwright install chromium` once before |

GitHub runs the same checks on every pull request.

### Where things are

| Folder           | What is in it                                                                                                                     |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `src/config.ts`  | The numbers that decide how the game feels: speeds, damage, how many witches. Start here to change the balance                    |
| `src/game/`      | The flight itself. `Game.ts` connects all the parts and decides what happens in each frame, and `GameState.ts` is what they share |
| `src/hazards/`   | Everything that gets in the way: storms, witches, the military, traffic, UFOs, caves and bridges                                  |
| `src/minigames/` | The four stops: sauna, ice hole, fishing and shooting range                                                                       |
| `src/endings/`   | The crash site, the throne and the reports                                                                                        |
| `src/world/`     | Finland: terrain, cities, houses, chimneys and maps                                                                               |
| `src/models/`    | The sleigh, Santa, reindeer, people, vehicles and houses                                                                          |
| `src/graphics/`  | Rendering, textures, sky, snow and particles                                                                                      |
| `src/audio/`     | Music and sound effects, all made in code                                                                                         |
| `src/radio/`     | What air defence says on the radio                                                                                                |
| `src/ui/`        | Everything that is written or drawn on top of the flight                                                                          |
| `src/input/`     | Keyboard, mouse, touch and buttons                                                                                                |
| `src/core/`      | Small helpers that anything can use                                                                                               |
| `src/styles/`    | The CSS                                                                                                                           |
| `tests/`         | Unit tests, and tests that play the game in a browser                                                                             |

Hazards and minigames only know the sleigh through `src/game/GameContext.ts`. To add a hazard, write a class in `src/hazards/` that takes a `GameContext`, and add it to `src/game/Surroundings.ts`.

While the game runs, `window.sleigh` in the browser console is the running game. The secret menu, for skipping ahead, opens when you type `hohoho`.

## Credits

Map outlines are from Natural Earth (public domain).
