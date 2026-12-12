"""Build private review material from the exterior walks. Run from the project root.

    python3 scripts/reference_frames.py 3773 3803
    python3 scripts/reference_frames.py 3773 --scores --ortho

Requires ffprobe and ffmpeg. Existing complete frame folders are reused. Move a
folder aside to re-extract. Optional analyses require NumPy and OpenCV and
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
        subprocess.run([
            "ffmpeg", "-nostdin", "-v", "error", "-i", str(movie), "-map", "0:v:0",
            "-vf", r"select=not(mod(n\,3)),scale=640:360", "-fps_mode", "passthrough",
            "-q:v", "4", "-start_number", "0", str(stage / "%05d.jpg"),
        ], check=True)
        if not stamps or len(list(stage.glob("*.jpg"))) != len(stamps):
            raise ValueError(f"{movie}: frame and timestamp counts disagree")
        (stage / "times.txt").write_text("".join(f"{t:.6f}\n" for t in stamps))
        stage.rename(folder)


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
        if frame is None or frame.shape != (360, 640, 3):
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
    parser.add_argument("videos", nargs="+", choices=["3773", "3803"])
    parser.add_argument("--scores", action="store_true", help="write per-frame colour and sharpness CSV")
    parser.add_argument("--ortho", action="store_true", help="write approximate ground JPEG and weighted NPZ")
    args = parser.parse_args()
    if args.scores or args.ortho:
        try:
            import cv2
            import numpy
        except ImportError:
            parser.error("--scores and --ortho need OpenCV and NumPy in this Python environment")
    review = CAPTURE / "review"
    review.mkdir(exist_ok=True)
    cameras = json.loads((CAPTURE / "camera-poses.json").read_text())["videos"] if args.ortho else {}
    for video in args.videos:
        source = f"raw/IMG_{video}.MOV"
        folder = review / video
        if not folder.exists():
            extract(CAPTURE / source, folder)
        stamps = [float(t) for t in (folder / "times.txt").read_text().splitlines()]
        if not stamps or any(not (folder / f"{i:05d}.jpg").is_file() for i in range(len(stamps))):
            parser.error(f"Incomplete frame set in {folder}. Move it aside and retry.")
        print(f"{folder}: {len(stamps)} frames")
        if args.scores or args.ortho:
            analyse(folder, stamps, cameras[source] if args.ortho else None, args.scores)


if __name__ == "__main__":
    main()
