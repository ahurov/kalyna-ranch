# Kalyna Ranch

A Three.js and React Three Fiber model of a house and its grounds for comparing
renovation and landscaping ideas. The current scene reconstructs the exterior,
courtyard, garden, orchard and field, with the neighbouring plots, service
lane, divided highway and distant tree lines. Interiors are still to come.

[Project guidelines and coordinates](AGENTS.md) · [Reference index](REFERENCES.md) · [Roadmap](ROADMAP.md)

## Run locally

Run `npm ci`, then `npm run dev` and open the local URL printed by Vite.
The browser uses WebGL and needs neither Blender nor the local reference media.

| Command | Purpose |
| --- | --- |
| `npm test` | Check the model, solar position, language support and URL handling |
| `npm run lint` | Run oxlint |
| `npm run build` | Check types and build the application |
| `npm run shots` | Render all saved views for every design to `shots/` |

## Explore and compare

- The camera menu opens 24 saved views. Drag to orbit, scroll to zoom, and
  double-click or press **F** to focus. Right-drag to look around while flying
  with **WASD** and **Q/E**. Hold **Shift** to move faster.
- Choose **EN** or **UK** for English or Ukrainian. The browser remembers the choice.
  **H** hides or restores the controls. **Escape** closes menus or restores controls.
- Open the colour swatch by the fence controls to try five paint colours or raw brick.
  **Match veranda trim** applies the same finish to the veranda accents. Uncheck it
  to leave those blue. The white frames stay unchanged. Choose **Existing blue**
  to restore the original. The URL saves trim and fence choices independently.
- For a fence comparison, choose **At the gate** or **From the road**. Press
  **1** for the existing fence, **2** for metal sheeting or **3** for timber slats.
  The two proposals follow the full parcel frontage. Their gate layouts are
  still undecided. The existing gate appears about 1.25 m closer to the lane
  in the video reconstruction. Check this offset on site before using it for design.
- **Realistic** shows the selected design. **Overlay** superimposes the proposed
  fence on the original. **Utilities** highlights gas, electricity and the well
  through surfaces. Dashed sections indicate inferred connections or depths.
  Utility locations are approximate. Concealed pipe routes are undocumented.
- **Layers** controls the existing site, proposals and optional parcel guides.
  It also shows parcel areas and calculated fence quantities.
- The light menu offers sunny and overcast skies, four representative dates, five
  times around solar noon and a custom date and time in Europe/Kyiv. Changing season preserves the
  selected daylight period. Custom times stay at the same clock time.
  SunCalc uses a rounded location and the estimated north angle. Shadows are
  useful for comparing designs, with uncertainty from orientation, vegetation
  and estimated dimensions.

The URL preserves the design, saved view, mode, layers, sky and local time.
Try `?preset=b&view=gate&mode=overlay` or `?view=headland&sky=overcast&t=2026-11-22T15:40`.
The default view looks at the house on an October afternoon. The overcast November example
gives bare fruit trees and low, diffuse light for comparisons with the outdoor walks.

| Area | Saved view IDs for URLs and screenshots |
| --- | --- |
| House and entrance | `house`, `facade`, `path`, `gate`, `road` |
| Service lane, highway and old shed | `lane`, `motorway`, `highway`, `loghouse` |
| Courtyard and passage to the garden | `court`, `eye`, `porch`, `kitchen`, `passage` |
| Vegetable beds and orchard | `garden`, `beds`, `orchard`, `return` |
| Field and tree line | `field`, `headland` |
| Overhead and neighbourhood | `yard`, `aerial`, `top`, `village` |

## Check a render

The screenshot command uses Playwright with Metal on macOS and SwiftShader
elsewhere. Use `--software` to force SwiftShader. Lists accept comma-separated IDs.

```sh
npm run shots -- --view house,path,court --preset baseline
npm run shots -- --view house --preset baseline --trim blue,oxblood,oxide,pine,sage,ivory,brick
npm run shots -- --view gate --preset a,b --mode realistic,overlay --ui
npm run shots -- --view garden,field --time 2026-06-21T17:00 --sky sunny,overcast --width 1920 --height 1080
npm run shots -- --match 3773@0.1,3773@145,3803@135.6,3803@215.8 --time 2026-11-22T15:40 --sky overcast
npm run shots -- --match walks --time 2026-11-22T15:40 --sky overcast --width 1920 --height 1080
```

The two `--match` examples need FFmpeg, the original videos in `capture/raw/` and
`capture/camera-poses.json`. Use `--match walks` for 36 landmarks from the two
outdoor walks. Each time in seconds selects the nearest estimated
camera within one second. The command renders the baseline by default and writes
PNGs to `shots/`. It also pairs each render with the original frame in
`capture/review/`. Open `capture/review/comparison.html` locally to browse the
latest matched batch side by side or drag a divider between video and model.
The comparisons stay out of Git and the application build.

To inspect the walks between camera estimates, run
`python3 scripts/reference_frames.py 3773 3803` with FFmpeg and ffprobe installed.
It samples every third decoded frame with its presentation time and reuses existing
frame folders. See the [reference index](REFERENCES.md) for useful timestamps.

## Edit the scene

- `src/model/` holds schemas, scene assembly, sunlight, utility observations and
  quantity calculations. `data/base.json` defines measured and estimated footprints.
  `data/views.json` holds comparison cameras.
- Each `data/zones/<zone>/` contains `zone.json`, `baseline.json` and one file per
  alternative. The file stem is the variant ID. Add the selection to
  `data/presets.json`. Omitted zones retain their baseline.
- `src/scene/` generates geometry, surface textures, lighting and shadows.
  Static mesh batches and seeded variation keep details consistent between designs.
  A screen-space pass softens thin edges and adds contact shading on supported GPUs.
- `src/state/` manages the viewer state and URL. `src/ui/` contains the controls.
  Provide English and Ukrainian labels in `src/i18n.ts` and scene data.

## Rebuild the Blender prop

The checked-in wheelbarrow GLB uses metres and Y up. To regenerate it on macOS,
run the following from the project root.

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup \
  --python-exit-code 1 --python scripts/blender/wheelbarrow.py
```
