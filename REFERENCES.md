# Reconstruction references

The original local catalogue covers 160 photos in 21 sets (127 exterior and
33 interior) and three 1080p videos. The 105 PNGs are the main set. The 55
older JPEGs give a second look at the trees and surroundings in October.
The December 13 addition brings the total to 166 photos and four videos
running about 20 minutes. Originals, camera estimates, contact sheets and
comparisons stay under the Git-ignored `capture/` directory. The application
does not load them.

## Where to look

Numbers in the first column are `IMG_*.png` in `capture/raw/`. Older numbers refer
to `photo_*@*.jpg` in `capture/raw/lower-quality-and-older/`.

| Photos | Older photos | Subject and useful features |
| --- | --- | --- |
| 3696–3719 | | Entrance, kitchen, corridor, pantry and living spaces |
| 3721–3734 | 164–170 | Street frontage, blue gate and wicket, number plate, bench, worn pickets |
| 3735–3739 | 148, 171–181, 185 | Garden, old log shed, brick facade, window surrounds, patched roof, gas riser |
| 3740–3741 | 162–163 | Tracks and dividing fences along the approach |
| 3742–3756, 3763–3764 | 152–156 | Veranda, wheelbarrow, well, cellar, sheds, pipe crossing and rear passage |
| 3757–3762 | 157–161 | Poultry pen, leaning trees and wood storage |
| 3765–3772 | | Summer kitchen interior and cellar stair |
| 3774–3786 | 143–147, 150–151 | Rear wall and meter, kitchen garden, shrubs and planting rows |
| 3787–3796, 3801–3802 | 133, 136, 138–142 | Orchard, outbuilding, compost, tree shapes and return view |
| 3797–3800 | 126–129, 131–132, 134–135, 137 | Field, soil and distant shelterbelts |

Some older field and garden photos have uncertain locations. Use them to assess
materials and vegetation until a shared landmark establishes the viewpoint.

| Walkthrough | Duration | Approximate coverage |
| --- | --- | --- |
| IMG_3720.MOV | 2m 58s | Interior walk through the house |
| IMG_3773.MOV | 3m 24s | Street and front garden, through the gate at 1m 35s, yard from about 2m 10s, outbuildings, summer kitchen and rear gate |
| IMG_3803.MOV | 4m 36s | Rear passage and garden, orchard from about 2m 15s, field panorama around 3m 13s, return through the orchard |
| 20261013_143753.mp4 | 9m 11s | Field to street, including both directions along the lane and a reverse view of the gate |

## Older footage added December 13

The October walk and six November photos are in
`capture/raw/older-footage-added-dec-13/`. The following times are elapsed
seconds from the start of `20261013_143753.mp4`.

| Seconds | Landmarks |
| --- | --- |
| 6–45 | Ploughed field and its edges |
| 46–125 | Orchard on the way back to the house |
| 126–162 | Rear gate and approach |
| 163–343 | Garden beds and east fence behind the house |
| 344–419 | Summer kitchen and sheds |
| 420–436 | Approach to the street, gate bracing and loose corrugated offcut |
| 438–461 | Ditch and outlet at 442, broken asphalt looking east at 450, red neighbour fence looking west at 458 |
| 462–480 | Bench, number plate, pickets and crowns above the gate |
| 481–519 | Poultry run from the street and the forked tree next to the pickets |
| 522–539 | Missing noise barrier panels, rail and divided highway |
| 542–549 | Front of gate at 542, then the tree above the bench |

In the `20261102_*.jpg` series, 144412 shows the doors of Е, felt awning
and covered stack at Ж. Follow the fork, saw cuts and sagging wire through
144428, 144433 and 144439. Use 144510 for the wide view of the enclosure,
then 144520 for the opening, shelter, logs and roof fragments.

`npm run shots -- --match october` and `npm run shots -- --match pen` use
manually aligned cameras. The November stills suggest an opening about
2.15 m wide in the pen. The October walk suggests a wicket angle of about
73°, a roughly 35 cm outlet and roughly 3 m wide barrier bays. All are
visual estimates. The omitted cars and passing lorries are temporary.

### Orientation and review

The phone's rotation tag applies to the first 72 frames. After about 2.4 s
the stored landscape frames are upright without rotation. To sample every
third frame in the correct orientation, run `python3 scripts/reference_frames.py 20261013`.
The 5,513 images and their timestamps go to `capture/review/20261013/`.
This clip has no pose track for `--ortho`.

To reproduce the upright viewing copy, run the following from the repository
root. The short portrait opening is scaled to fit with black side bars.
FFmpeg keeps the original presentation times and copies the audio stream.

```sh
mkdir -p capture/review
ffmpeg -n -noautorotate -display_rotation:v:0 0 \
  -i capture/raw/older-footage-added-dec-13/20261013_143753.mp4 \
  -filter_complex '[0:v]split=2[full][intro];[intro]trim=end=2.4,transpose=clock,scale=608:1080:flags=lanczos,setsar=1,pad=1920:1080:(ow-iw)/2:0[portrait];[full][portrait]overlay=eof_action=pass:repeatlast=0[out]' \
  -map '[out]' -map '0:a?' -c:v libx264 -crf 16 -preset veryfast -threads 6 \
  -pix_fmt yuv420p -color_primaries bt709 -colorspace bt709 -color_trc bt709 \
  -fps_mode passthrough -enc_time_base:v demux -c:a copy -movflags +faststart \
  capture/review/20261013_143753-upright.mp4
```

## Outdoor comparison frames

Times below are elapsed seconds in the original clip. Each listed time has a
camera estimate for `npm run shots -- --match 3803@215.8` or the equivalent
clip and time. Use the original video for fine details and movement between frames.

| 3773 (s) | From the street to the rear gate |
| --- | --- |
| 0.1, 10.8, 24.0 | Bench, gate and uneven tops of the pickets against the front trees |
| 34.9, 53.9, 62.0 | End of the pickets, receding wire fence, rough grass and the broken roof of the neighbouring log building |
| 66.7 | The rusty chain-link starts at the last timber picket. The first low span crosses the pale tree trunk |
| 82.1, 91.8 | House through the trees, then the gate seen along the grassy edge of the service lane |
| 101.9, 109.1, 126.1 | Leaf-covered entrance track, mesh on both sides, transition to wet paving near the house |
| 137.9, 145.0, 150.0 | Veranda opposite the low mossy roof, stacked timber and cellar entrance |
| 168.9, 176.0, 202.0 | Outbuilding doors, worn yard surface, shelves and buckets at the rear gate |

| 3803 (s) | From the rear gate to the field and back |
| --- | --- |
| 10.1, 16.8, 22.0 | Same gate as 3773 at 202.0, then the ladder on exposed brick and the small detached structures |
| 32.1, 41.0, 50.9 | Poles and yellowing plants, strip of bright greens, shrubs and grass against the rear wall |
| 66.0, 77.0, 105.2 | Grassy aisle between beds, view across to the fence, reverse view along the greens |
| 133.4, 145.9, 162.0 | Bed ends, leaf litter, mound of cut vegetation and spacing of orchard trunks |
| 175.0, 187.8 | First clear field strips between the trees, then a look back towards the house |
| 206.5, 215.8 | Grassy field corner, dark cultivated strip beside green rows and gaps in the distant tree line |
| 225.1, 237.0, 247.9 | Return through the orchard, open grass between trees, stump and the two roof silhouettes |
| 260.0, 274.1 | Passage between buildings and return to the paved yard |

Camera estimates are intermittent. For example, watch 3803 at 193–204 s for
the sweep across the field and horizon. The surrounding estimates are at 190.2
and 206.5 s. The shot command selects the nearest available pose within one
second and extracts the frame at that pose's time. It cannot reproduce the sweep.
For local thumbnail sequences in each clip folder under `capture/review/`, use
the corresponding line in `times.txt` for each zero-based image number. These
sequences sample every third source frame.

## Indoor walks

The portrait walk in IMG_3720 starts at the porch. Compare the seven saved
room views with `npm run shots -- --match house`.

| Seconds | Landmarks |
| --- | --- |
| 0–22 | Glazed veranda, cabinet of crockery and table by the window, low green cupboard opposite |
| 22–42 | Door into the entrance hall, hanging clothes, refrigerator and cross passage |
| 42–64 | Pantry shelves, ladder, hanging bag and coiled hose |
| 68–85 | Cobalt lower walls, green divan and exposed pipes below the window |
| 86–111 | Runners in the dining room, chairs and table by the window |
| 112–132 | Striped sofa opposite the iron bed, wall hangings and banded curtain |
| 136–159 | Street-facing windows, green sofa, round table, corner cabinet |
| 160–177 | Return towards the entry |

IMG_3773 approaches the blue door of М around 177–181 s. The camera turns
across the stove, bench, shelves, bicycles and masonry cooker, then exits
around 196 s. See IMG_3765–3771 and `npm run shots -- --match summer`.
IMG_3772 shows the cellar stairs in isolation. Their connection to the room
is uncertain and the cellar interior remains unmodelled.

The outer dimensions constrain the reconstruction. Room depths, door offsets,
the extent of the first bay of М and furnishing positions are visual estimates
in `src/scene/interior/plan.ts`. Check them against measurements before using
them for renovation quantities. The indoor windows use diffuse panels behind
curtains. Their light follows the sun height, while the hanging lamps stay on.

## Map context

The three local maps under `capture/review/maps/` cover different scales.
In the site image, +X runs roughly left and +Z roughly up.

- `site.png` shows a narrow service lane along the frontage, separated from
  the divided highway. The two alignments diverge slightly. Use the aerial
  view for the road layout, neighbouring roof positions and the track behind
  the long gardens. Use street photos for verge profiles and surface wear.
- `parcels.png` shows the front and rear parcels in relation to neighbouring
  plots. The visible wire fence by the log building is inside the estimated
  eastern parcel limit. In 3795, 3800 and 3803 at 206–228 s the west side
  opens into rough grass and brush. The model ends the pickets near the
  bend at Z 38 m. The exact last post is uncertain on both sides.
- `wide.png` shows extensive woodland across the highway and open farmland
  behind the orchard. Broken belts of trees frame the fields. Check the
  visible gaps at eye level against 3797–3800 and the 3803 panorama.

## Confidence and next checks

- The main house footprint and recorded parcel dimensions come from the property
  records. The position of the house within the boundary and the north angle are estimates.
- The roof profile, openings, sheds, fences, plants, visible utility runs and furnishings
  use visual estimates. The wooden pickets stop around X −10 m on the east side.
  Repeated sightings of gate caps, picket tops and feet in 3773 at 0–15, 24–35
  and 82–95 s place the gate and wicket at X 5.85–9.95 m, near Z −17.35 m.
  The October views at 442–461 s suggest about 3.1 m of asphalt within a
  roughly 6 m strip that includes the two shoulders.
  The ground falls roughly 0.44 m from the house to the gate.
  The visible gate and the parcel line at Z −16.10 m are separate
  estimates. The proposals still follow the parcel line. A measured setback
  and levels at both ends of the fence would help resolve this discrepancy.
- The north angle is estimated at 2.8° from the maps. The highway and service
  lane turn about 2° relative to the frontage. Check the orientation against
  shadows in dated photos before drawing conclusions about hours of sun.
- IMG_3773 and IMG_3803 have 473 and 811 estimated camera poses respectively.
  The recorded fit has a 9 cm RMS residual and a 28 cm maximum check error.
  Neither figure measures the accuracy of the finished geometry. The stored lens fit
  is for rectified frames, so the edges of raw frames can differ from renders.
  Compare shared landmarks across views. Projecting onto the ground plane
  displaces elevated features such as roof ridges and tree crowns.
- Map scale and alignment are approximate. Use property plans first, then
  manual measurements. The maps alone cannot establish road widths, ground
  levels, building heights or precise offsets from the boundary.
- The late November footage shows bare trees and a damp courtyard close to sunset.
  The overcast setting adds shallow pools in the worn approach and near the
  thresholds, based on IMG_3743 and IMG_3773 at 138 and 169 s. Their location
  and extent are visual estimates. Other seasons extrapolate from October and
  November. Tree species, crown density, soil relief and the surroundings beyond
  the property are approximate.
- New measurements of eaves, ridge, window openings, gate posts and ground levels
  would improve the silhouette and shadow estimates. A timestamped sunny view with
  a known vertical height would help check orientation.
