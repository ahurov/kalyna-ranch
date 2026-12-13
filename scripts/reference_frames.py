"""Build private review material from the walkthroughs. Run from the project root.

    python3 scripts/reference_frames.py 3720 3773 3803
    python3 scripts/reference_frames.py 20261013
    python3 scripts/reference_frames.py 3720 3773 3803 20261013 --sheets
    python3 scripts/reference_frames.py 3773 --scores --ortho

Requires ffprobe and ffmpeg. Existing complete frame folders are reused. Move a
folder aside to re-extract. Contact sheets require Pillow and NumPy.
Scores and ground maps require NumPy and OpenCV and
replace the selected per-video reports in capture/review. Scores are headerless
CSV rows of seconds, Laplacian variance and mean blue, green, red. Ortho JPEGs
assume flat ground at Y=0 and estimated poses. They distort elevated features
and are for visual reference only. Pixel (600-20X,1120-20Z) represents (X,Z).
"""

import argparse
import json
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

CAPTURE = Path(__file__).resolve().parents[1] / "capture"
SOURCES = {
    "3720": "raw/IMG_3720.MOV",
    "3773": "raw/IMG_3773.MOV",
    "3803": "raw/IMG_3803.MOV",
    "20261013": "raw/older-footage-added-dec-13/20261013_143753.mp4",
}
# The phone turned to landscape at decoded frame 72 (~2.4 s), but its
# clockwise display rotation covers the whole file. Count sampled frames here.
PORTRAIT_FRAMES = {"20261013": 24}


def extract(movie, folder):
    # Use decoded frame order and presentation times even when cadence changes.
    result = subprocess.run([
        "ffprobe", "-v", "error", "-select_streams", "v:0",
        "-show_entries", "frame=best_effort_timestamp_time:frame_side_data=",
        "-of", "default=nw=1", str(movie),
    ], check=True, stdout=subprocess.PIPE, text=True)
    stamps = [float(line.split("=")[1]) for line in result.stdout.splitlines()
              if line.startswith("best_effort_timestamp_time=")][::3]
    with TemporaryDirectory(dir=folder.parent) as tmp:
        stage = Path(tmp) / folder.name
        stage.mkdir()
        portrait = PORTRAIT_FRAMES.get(folder.name, 0)
        command = ["ffmpeg", "-nostdin", "-v", "error"]
        if portrait:
            command.extend(["-noautorotate", "-display_rotation:v:0", "0"])
        command.extend(["-i", str(movie)])
        size = "360:640" if folder.name == "3720" else "640:360"
        sample = rf"select=not(mod(n\,3)),scale={size}"
        outputs = [(0, sample)]
        if portrait:
            outputs = [
                (0, f"{sample},trim=end_frame={portrait},transpose=clock"),
                (portrait, f"{sample},trim=start_frame={portrait}"),
            ]
        for start, filters in outputs:
            command.extend([
                "-map", "0:v:0", "-vf", filters, "-fps_mode", "passthrough",
                "-q:v", "4", "-start_number", str(start), str(stage / "%05d.jpg"),
            ])
        subprocess.run(command, check=True)
        if not stamps or len(list(stage.glob("*.jpg"))) != len(stamps):
            raise ValueError(f"{movie}: frame and timestamp counts disagree")
        (stage / "times.txt").write_text("".join(f"{t:.6f}\n" for t in stamps))
        stage.rename(folder)


def contact_sheets(folder, stamps):
    """Keep one sharp, relatively still view from each three-second interval."""
    import numpy as np
    from PIL import Image, ImageDraw

    output = folder / "sheets"
    output.mkdir(exist_ok=True)
    portrait = folder.name == "3720"
    width, height = (144, 256) if portrait else (256, 144)
    cols, rows = (8, 4) if portrait else (6, 6)
    previous = None
    selections = {}
    with (output / "frames.csv").open("w") as report:
        print("index,seconds,sharpness,luma,change", file=report)
        for index, stamp in enumerate(stamps):
            path = folder / f"{index:05d}.jpg"
            with Image.open(path) as frame:
                frame.draft("RGB", (128, 72))
                gray = np.asarray(frame.resize((128, 72)).convert("L"), dtype=np.float32)
            sharp = (4 * gray[1:-1, 1:-1] - gray[2:, 1:-1] - gray[:-2, 1:-1]
                     - gray[1:-1, 2:] - gray[1:-1, :-2]).var()
            change = np.abs(gray - previous).mean() if previous is not None else 0
            previous = gray
            print(f"{index},{stamp:.6f},{sharp:.4f},{gray.mean():.4f},{change:.4f}", file=report)
            score = sharp / (1 + change / 16)
            interval = int((stamp - stamps[0]) / 3)
            if interval not in selections or score > selections[interval][0]:
                selections[interval] = (score, path, stamp)
    selected = list(selections.values())
    page = cols * rows
    for start in range(0, len(selected), page):
        sheet = Image.new("RGB", (width * cols, (height + 18) * rows), "#151515")
        draw = ImageDraw.Draw(sheet)
        for slot, (_, path, stamp) in enumerate(selected[start:start+page]):
            x, y = slot % cols * width, slot // cols * (height + 18)
            with Image.open(path) as frame:
                frame.thumbnail((width, height))
                sheet.paste(frame, (x + (width - frame.width) // 2, y))
            draw.text((x + 3, y + height + 2), f"{stamp:.1f} s  {path.name}")
        sheet.save(output / f"{start // page:03d}.jpg", quality=88)


def project_ground(camera, pose, frame, sharpness, image, best):
    """Keep the clearest near-centre observation of each ground pixel."""
    import numpy as np

    forward, up = np.array(pose["forward"]), np.array(pose["up"])
    rotation = np.array([np.cross(forward, up), -up, forward])
    cx, cy, cz = pose["position"]
    x0, y0 = round(600 - 20 * cx), round(1120 - 20 * cz)
    y, x = np.mgrid[max(0, y0-170):min(1880, y0+170),
                    max(0, x0-170):min(1200, x0+170)]
    local = np.stack([(600-x)/20 - cx, np.full_like(x, -cy, dtype=float), (1120-y)/20 - cz])
    a, b, depth = rotation @ local.reshape(3, -1)
    with np.errstate(divide="ignore", invalid="ignore"):
        u = (camera["fx"] * a / depth + camera["cx"]) * 640 / camera["width"]
        v = (camera["fy"] * b / depth + camera["cy"]) * 360 / camera["height"]
    valid = (depth > 0) & (v >= 200) & (v < 354) & (u >= 25) & (u < 610)
    u, v = u[valid].astype(int), v[valid].astype(int)
    y, x = y.ravel()[valid], x.ravel()[valid]
    weight = (1 - abs(u-320)/430) * min(1, (sharpness/120)**0.35) / (depth[valid]**2 + 1)
    keep = weight > best[y, x]
    best[y[keep], x[keep]] = weight[keep]
    image[y[keep], x[keep]] = frame[v[keep], u[keep]]


def analyse(folder, stamps, camera, scores):
    import cv2
    import numpy as np

    cv2.setNumThreads(2)
    rows = []
    if camera:
        poses = {pose["seconds"]: pose for pose in camera["frames"]}
        times = np.array(sorted(poses))
        best = np.zeros((1880, 1200), np.float32)
        image = np.full((*best.shape, 3), 32, np.uint8)
    for index, stamp in enumerate(stamps):
        pose = None
        if camera:
            nearest = times[np.abs(times - stamp).argmin()]
            if abs(nearest - stamp) <= 0.052:
                pose = poses[nearest]
        if not scores and pose is None:
            continue
        path = folder / f"{index:05d}.jpg"
        frame = cv2.imread(str(path))
        portrait = folder.name == "3720" or index < PORTRAIT_FRAMES.get(folder.name, 0)
        expected = (640, 360, 3) if portrait else (360, 640, 3)
        if frame is None or frame.shape != expected:
            raise ValueError(f"Missing or invalid frame {path}")
        gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        sharpness = float(cv2.Laplacian(gray, cv2.CV_32F).var())
        if scores:
            rows.append((stamp, sharpness, *cv2.mean(frame)[:3]))
        if pose:
            project_ground(camera, pose, frame, sharpness, image, best)
    if scores:
        np.savetxt(f"{folder}-scores.csv", rows, fmt="%.4f", delimiter=",")
    if camera:
        if not best.any():
            raise ValueError(f"No ground matches for {folder}")
        np.savez(f"{folder}-ortho.npz", img=image, weight=best)
        if not cv2.imwrite(f"{folder}-ortho.jpg", image):
            raise OSError(f"Cannot save map for {folder}")


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("videos", nargs="+", choices=SOURCES)
    parser.add_argument("--sheets", action="store_true", help="write timed contact sheets and frame metrics")
    parser.add_argument("--scores", action="store_true", help="write per-frame colour and sharpness CSV")
    parser.add_argument("--ortho", action="store_true", help="write approximate ground JPEG and weighted NPZ")
    args = parser.parse_args()
    if args.sheets:
        try:
            import numpy
            import PIL
        except ImportError:
            parser.error("--sheets needs Pillow and NumPy in this Python environment")
    cameras = {}
    if args.ortho:
        pose_file = CAPTURE / "camera-poses.json"
        if not pose_file.is_file():
            parser.error(f"--ortho needs estimated camera poses in {pose_file}")
        cameras = json.loads(pose_file.read_text())["videos"]
        for video in args.videos:
            if SOURCES[video] not in cameras:
                parser.error(f"No estimated camera poses for {video}. Run it without --ortho.")
    if args.scores or args.ortho:
        try:
            import cv2
            import numpy
        except ImportError:
            parser.error("--scores and --ortho need OpenCV and NumPy in this Python environment")
    review = CAPTURE / "review"
    review.mkdir(exist_ok=True)
    for video in args.videos:
        source = SOURCES[video]
        folder = review / video
        if not folder.exists():
            extract(CAPTURE / source, folder)
        stamps = [float(t) for t in (folder / "times.txt").read_text().splitlines()]
        if not stamps or any(not (folder / f"{i:05d}.jpg").is_file() for i in range(len(stamps))):
            parser.error(f"Incomplete frame set in {folder}. Move it aside and retry.")
        print(f"{folder}: {len(stamps)} frames")
        if args.sheets:
            contact_sheets(folder, stamps)
        if args.scores or args.ortho:
            analyse(folder, stamps, cameras.get(source), args.scores)


if __name__ == "__main__":
    main()
