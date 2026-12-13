# Kalyna Ranch

A Three.js and React Three Fiber model of a house and its grounds for comparing
renovation and landscaping ideas. The current scene reconstructs the exterior,
courtyard, garden, orchard and field, with the neighbouring plots, service
lane, divided highway and distant tree lines. You can walk through the house and summer kitchen.

[Project guidelines and coordinates](AGENTS.md) · [Reference index](REFERENCES.md) · [Roadmap](ROADMAP.md)

## Run locally

Run `npm ci`, then `npm run dev` and open the local URL printed by Vite.
The browser uses WebGL and needs neither Blender nor the local reference media.

| Command | Purpose |
| --- | --- |
| `npm test` | Check the model, camera, picking, solar position, language support and URL handling |
| `npm run lint` | Run oxlint |
| `npm run build` | Check types and build the application |
| `node scripts/viewer-check.ts` | Exercise desktop and touch controls in Chromium, including a yard edit and comparison |
| `npm run shots` | Render all saved views for each street fence to `shots/` |

Both browser commands need Playwright Chromium (`npx playwright install chromium`).
They use Metal on macOS and SwiftShader elsewhere. Add `--software` to force SwiftShader.

## Explore the site

Open the view name at bottom left to browse 38 saved views. The **Site map**
tracks the camera and has shortcuts to views around the yard and the wider site.
Press **R** to return to the selected view.

| Camera | Mouse and keyboard | Touch |
| --- | --- | --- |
| **Orbit** | Drag to orbit, Shift-drag to pan, scroll to zoom towards the pointer | Drag to orbit, pan with two fingers, pinch to zoom |
| **Walk** | Drag to look, move with WASD or arrows, double-click to approach | Drag to look, move with the pad, double-tap to approach |
| **Fly** | Drag to look, move with WASD or arrows, descend with Q and rise with E | Drag to aim and use the pad to fly |

Double-click, double-tap or press **F** to focus in Orbit or Fly. Hold **Shift**
to move faster. Adjust flight speed in **Camera controls**. Walk follows the
ground at 1.62 m eye height. Buildings, fences, trunks and major obstacles have
approximate collision boundaries. Some small props are passable. Switching to
Walk from high above the site starts in the courtyard.

Follow the porch steps to the veranda or approach the blue summer-kitchen door
across the yard. Both doors open automatically. Start indoors with
`?view=veranda&nav=walk` or `?view=summer&nav=walk`. Switching to an indoor
view cuts directly to the camera to avoid passing through walls. The room
layouts and furniture are estimates from the two walkthroughs.

Choose **EN** or **UK** for English or Ukrainian. The browser remembers the choice.
**H** toggles the controls. **Escape** stops movement, closes menus and restores hidden controls.

## Compare designs

Hover over an editable object to highlight it. Click or tap a yard item and
choose **Remove**. Use **Restore** to bring it back. Select the street fence
or window trim to see alternatives. The **Design** menu also works when the
object is hidden or out of view.

- **Yard** → **Open yard** removes the front garden fence, poultry pen fence and
  rear fence with its gate. **Clear all** also removes the clothesline and firewood.
  Toggle items individually or use the target beside a row to visit its saved view.
  Removing the poultry pen also takes down its attached low shelter. The loose
  logs, roofing sheets and covered stack stay in place. The removal estimate
  sums the existing fence runs in plan, including the shelter rail, rear gate
  and short returns. These lengths are approximate.
- **Frontage** offers the existing fence (**1**), metal sheeting (**2**) and timber
  slats (**3**). Compare them from **At the gate** or **From the road**. Both
  proposals span the full frontage and still need gate layouts. The existing gate
  appears about 1.25 m closer to the lane in the video reconstruction. Check this
  offset on site before using it for design.
- **Trim** offers five new paint colours, raw brick and the existing blue.
  Turn off **Match veranda trim** to keep the veranda accents blue. The white
  frames stay unchanged.

Hold **C** or press and hold the comparison button to see the original site
from the same camera under the same lighting. Release to return to your design.
**Reset design** restores the original yard, frontage and trim together.

- **Realistic** shows the selected design. Removed obstacles open up walking
  routes. **Overlay** shows removals in coral and the proposed fence in blue,
  retaining the original walking boundaries.
- **Utilities** highlights gas, electricity and the well
  through surfaces. Dashed sections indicate inferred connections or depths.
  Utility locations are approximate. Concealed pipe routes are undocumented.
- **Layers** controls the existing site, proposals and optional parcel guides.
  It also shows parcel areas and calculated fence quantities.
- **Sun & seasons** offers sunny and overcast skies, four representative dates, five
  times around solar noon and a custom date and time in Europe/Kyiv. Drag along the
  sun path to preview solar elevation and release to update the light. Changing season
  preserves the selected daylight period. Custom times stay at the same clock time.
  SunCalc uses a rounded location and the estimated north angle. Shadows are
  useful for comparing designs, with uncertainty from orientation, vegetation
  and estimated dimensions.

## Share a view

The URL preserves the design, saved view, camera mode, display mode, layers,
sky and local time. Moving freely leaves the saved view in the URL.
Try `?view=path&nav=walk&remove=garden,pen,rear`, `?preset=b&view=gate&mode=overlay`
or `?view=headland&sky=overcast&t=2026-11-22T15:40`.
The default view looks at the house on an October afternoon. The overcast November example
gives bare fruit trees and low, diffuse light for comparisons with the outdoor walks.

| Area | Saved view IDs for URLs and screenshots |
| --- | --- |
| House and entrance | `house`, `facade`, `path`, `gate`, `road`, `entrance`, `corner` |
| Inside the house | `veranda`, `entry`, `pantry`, `blue`, `hall`, `bedroom`, `living` |
| Inside the summer kitchen | `summer` |
| October street views | `east`, `west`, `verge` |
| Service lane, highway and old shed | `lane`, `motorway`, `highway`, `loghouse` |
| Poultry yard, courtyard and passage to the garden | `pen`, `court`, `eye`, `porch`, `kitchen`, `passage` |
| Vegetable beds and orchard | `garden`, `beds`, `orchard`, `return` |
| Field and tree line | `field`, `headland` |
| Overhead and neighbourhood | `yard`, `aerial`, `top`, `village` |

## Check a render

The screenshot command accepts comma-separated views, presets, finishes, skies and
display modes. Choose one camera with `--nav orbit`, `--nav walk` or `--nav fly`.
Each run accepts one set of removals using `--remove` with any combination of
`garden`, `pen`, `rear`, `laundry` and `wood`, or `--remove all` for all five.

```sh
npm run shots -- --view house,path,court --preset baseline
npm run shots -- --view path,passage --preset baseline --nav walk --remove garden,pen,rear
npm run shots -- --view house --preset baseline --trim blue,oxblood,oxide,pine,sage,ivory,brick
npm run shots -- --view gate --preset a,b --mode realistic,overlay --ui
npm run shots -- --view garden,field --time 2026-06-21T17:00 --sky sunny,overcast --width 1920 --height 1080
npm run shots -- --match 3773@0.1,3773@145,3803@135.6,3803@215.8 --time 2026-11-22T15:40 --sky overcast
npm run shots -- --match walks --time 2026-11-22T15:40 --sky overcast --width 1920 --height 1080
npm run shots -- --match october
npm run shots -- --match pen
npm run shots -- --match house
npm run shots -- --match summer
```

All `--match` commands require FFmpeg and the originals under `capture/raw/`.
They render the baseline by default, write PNGs to `shots/` and pair each render
with its source in `capture/review/`. Open the local HTML gallery to compare
side by side or drag a divider. The comparisons stay out of Git and the build.

| Match | Gallery under `capture/review/` | Camera and light |
| --- | --- | --- |
| `october` | `comparison-october.html` | Four street views at 14:45 on 13 October, 16:9 |
| `pen` | `comparison-pen.html` | Three photos of the poultry yard at 14:44 on 2 November, overcast, 4:3 |
| `house` | `comparison-house.html` | Seven portrait views from IMG_3720, 9:16 |
| `summer` | `comparison-summer.html` | Inside building М at 183 s in IMG_3773, 16:9 |
| `walks` or `3773@0.1` etc. | `comparison.html` | 37 landmarks or specific times in IMG_3773 and IMG_3803 |

The first four groups use approximate manual cameras and accept `--time` and
`--sky` overrides. Only the last group needs `capture/camera-poses.json`.
It selects the nearest estimated camera within one second of each requested time.

To inspect the walks between camera estimates, run
`python3 scripts/reference_frames.py 3720 3773 3803 20261013` with FFmpeg and ffprobe installed.
It samples every third decoded frame with its presentation time and reuses existing
frame folders. Add `--sheets` with Pillow and NumPy installed for timestamped contact
sheets in `capture/review/<clip>/sheets/`. The script records sharpness, luma and
change from the previous sample in `frames.csv` and selects a sharp, relatively
steady frame per three seconds for the sheets. Use the numbered frames to check
short transitions. See the [reference index](REFERENCES.md) for useful timestamps.

To refresh the saved view gallery, run `npm run shots -- --preset baseline`
followed by `node scripts/view-thumbnails.ts`. The latter uses `cwebp` from
libwebp to generate the 256 × 144 images in `public/views/`.

## Edit the scene

- `src/model/` holds schemas, scene assembly, sunlight, utility observations and
  quantity calculations. `data/base.json` defines measured and estimated footprints.
  `data/views.json` holds comparison cameras. `yard.ts` defines removable groups
  and the divider runs shared by the renderer and walking controls.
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
