# Kalyna Ranch

A 3D model of a house and its grounds for comparing renovation and landscaping options.
The browser scene uses Three.js, React Three Fiber and `WebGLRenderer`.

[Project guidelines and coordinates](AGENTS.md) · [Roadmap](ROADMAP.md)

## Run locally

Run `npm ci`, then `npm run dev` and open the local URL printed by Vite.

| Command | Purpose |
| --- | --- |
| `npm test` | Check the model, language support and URL handling |
| `npm run shots` | Use Playwright to save every preset and view to `shots/<preset>__<view>.png` |
| `npm run lint` | Run oxlint |
| `npm run build` | Check types and build the application |

## Compare designs

Use **EN** for English (default) or **UK** for Ukrainian. The browser remembers the choice
locally. Changing language updates the panel and ground labels without changing the scene URL.

Press **1**, **2** or **3** to compare the existing street fence (`baseline`) with replacements
`a` and `b`. Choose a saved view in the panel. Toggle the existing site (`model`) and proposed
objects (`variants`) independently.

For example, `?preset=a&view=road` opens option A from the road. Add `&layers=model` to show
only the existing site layer. The `t` parameter stores local date and time in the URL.
Lighting is currently fixed.

## Project structure

- `src/model/` holds schemas, scene assembly and quantity calculations.
- `src/scene/` renders the site and controls the camera.
- `src/state/` manages application state and URL synchronisation.
- `src/ui/` contains the control panel. `src/i18n.ts` provides UI text and number formatting.
- `scripts/shots.ts` is the current screenshot prototype. It captures all saved views with the panel hidden.

Scene data lives in `src/model/data/`.

| File | Contents |
| --- | --- |
| `base.json` | Parcels, buildings and objects shared by all presets |
| `views.json` | Saved camera views |
| `zones/<zone>/zone.json` | Zone label |
| `zones/<zone>/baseline.json` | Existing state of a zone |
| `zones/<zone>/<variant>.json` | One variant per file, with the file stem as its ID |
| `presets.json` | Variant selections by zone. Omitted zones use `baseline` |

Include a new variant in a preset to make it available in the panel and screenshots.
Each display `label` or building `name` has both `en` and `uk` entries. IDs and building
letters from the original plan stay the same in both languages.

## Reference data

The property records supply the house, outbuilding and yard dimensions. The agricultural
parcel boundary comes from the cadastral plan. In `base.json`, `floorLevel` is the finished
floor height above ground. The estimated `northAngle` is in degrees from +Z toward north.

The local `capture/` directory is excluded from Git. It holds original photos and videos
in `raw/` and descriptions in `catalog.json`. The optional `camera-poses.json` contains
estimated camera positions and directions in project coordinates, indexed by video time
in seconds. Its lens parameters apply to distortion-corrected frames.

## Headless Blender

Blender can run Python scripts to prepare assets. On macOS, substitute your script path
in this command.

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup \
  --python-exit-code 1 --python path/to/model.py
```

Model in metres. For GLB exports, `export_yup=True` converts Blender's Z-up coordinates
to the Y-up convention used by Three.js. The browser app runs without Blender or the
local reference files.
