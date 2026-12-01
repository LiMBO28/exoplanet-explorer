# Elsewhere · an atlas of impossible worlds

A real-time browser atlas of the strangest places beyond our Solar System.

- **Star chart**: an interactive 3D map of all ~4,800 stars with confirmed planets (positions and distances from the
  [NASA Exoplanet Archive](https://exoplanetarchive.ipac.caltech.edu/)). Ten systems glow: click one to fly there.
- **System chart**: an animated orbit diagram for each system, with real orbital distances and computed periods.
- **Stand on a world**: ten real-time scenes, each a hand-written WebGL 2 fragment shader, with a guided tour,
  free look, live telemetry, and an honest "what we know / what is imagined" panel.

| World | What it shows |
| --- | --- |
| Proxima b | Tidally locked "eyeball" planet in permanent twilight under a flare star |
| HD 189733 b | Cobalt-blue hot Jupiter with sideways glass rain |
| 55 Cancri e | Lava world under a star ~60x wider than our Sun |
| Kepler-16 | Two suns, a gas giant overhead, and real eclipses (hypothetical moon) |
| A rogue planet | No sun at all: starlight, a mirror lake and geothermal fissures |
| PSR B1257+12 b | The first exoplanets ever confirmed, under a slowed-down pulsar lighthouse |
| Jupiter | A descent following the Galileo probe's path, with live pressure/temperature |
| Europa | The dark ocean under the ice (vents and light are speculative) |
| Black hole planet | Gravitational lensing of an accretion disk (Schwarzschild light bending) |
| Pulsating star world | A landscape lit by an RR Lyrae variable that breathes in brightness and colour |

Everything is labelled as *real*, *hypothetical* or *imagined*. No telescope has photographed any of these surfaces.

## Run locally

```
python tools/serve.py        # http://localhost:8800  (static server with caching off)
```

No build step and no dependencies: plain ES modules and WebGL 2.

Useful URL flags: `?static=1` ignores input and later route changes (for automated screenshots), `?debug=1` shows camera state.

## Refresh the star data

```
python tools/build_data.py   # rewrites data/hosts.json from the NASA Exoplanet Archive
```

## Build for publishing

```
node tools/build_pages.mjs   # per-world + per-system SEO pages, sitemap.xml, robots.txt, JSON-LD
node tools/shoot_og.mjs      # 1200x630 social-share images into og/ (needs the dev server running)
```

Set the public URL in `tools/site.json` (for example a custom domain) and re-run both before deploying.

## Layout

```
index.html           app shell (chart, system, world, about views)
world/<id>/          generated crawlable page per world (same app, pre-rendered article + metadata)
system/<id>/         generated page per star system
css/styles.css
js/main.js           router, UI, approach-from-orbit sequence, tour camera, telemetry
js/starmap.js        3D star chart (canvas 2D)
js/orbits.js         animated orbit diagrams
js/orbitparams.js    per-world colours for the planet-from-orbit shader
js/viewer.js         WebGL2 full-screen-shader engine with adaptive resolution
js/worlds.js         systems, worlds, facts, tour scripts
js/audio.js          procedural horror soundscape (off by default)
js/shaders/*.js      one fragment shader per world, orbit.js (planet from space), common.js (noise, stars, tone mapping, terrain)
og/                  social-share images
tools/               data builder, page builder, screenshot tool, dev server
```

## Safety

Several worlds contain flickering light (pulsating star, pulsar, lightning, flares). **Reduce flashing** softens them
and is on by default when the OS requests reduced motion. The fastest repeating flash is about 0.3 Hz.
