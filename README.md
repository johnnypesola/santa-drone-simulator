# Santa drone simulator

A crude, gritty and not entirely serious flying game in Three.js. It is 23 December, and the radar over Finland has Santa down as a drone. Deliver six presents to six chimneys, then make it home to the North Pole alive. You have no weapons.

## Run it

There is no build step, but the browser needs the files served over HTTP. Opening `index.html` directly from disk will not work.

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000. You need to be online, because Three.js and the fonts load from CDNs.

## Controls

| Key | Action |
| --- | --- |
| Arrows or WASD | Steer, climb and dive |
| Space | Throw a present when the ring turns green |
| Shift | Turbo (burns magic) |
| Scroll, or E and Q | Fly faster or slower |
| R | Patch up the worst damage (burns magic) |
| M | Map of Finland |
| P | Pause and settings |
| N | Music on or off |
| Touch or mouse | Drag anywhere to steer |

## Credits

Map outlines are from Natural Earth (public domain).
