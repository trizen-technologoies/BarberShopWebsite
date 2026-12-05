"""Builds every web-ready media file for the Strop site.

Sources (never edited):
  media/Barber_cutting_client_hair_0b8775a4_1080p.mp4  the opening film from Google Flow, 1080p
  media/images/S1.png ... S11.png                       ChatGPT stills for the sections

Output (rebuilt from scratch each run, never edit by hand):
  public/media/hero/    the opening film as a sequence of pictures, one per frame: frames/ at 1920
                        for computers, frames-sm/ for small landscape screens, frames-tall/ an
                        upright strip that follows the subject, for phones held upright; film.json
                        describing them
  public/media/stills/  section photos, graded to match, in a large and a small size
  public/media/faces/   small square portraits of the three barbers, for the booking and the
                        owner's side

Needs ffmpeg on the PATH, and Python with numpy, Pillow and scipy.
Run with:  npm run media

The opening film
----------------
- Only its first 252 frames (10.5 seconds) are used: the closed doors, the doors opening, the push
  through the shop, the arrival at the chair and one pass of the clippers. The 4.4 seconds after
  that repeat the same close-up, so on a scrolled film they would only be more scrolling for nothing.
  KEEP sets how many frames are used.
- The Gemini sparkle near the bottom-right corner is removed. It is a white star laid over the
  picture at partial opacity, so rather than blurring over it, its exact opacity is measured from
  the film itself (the inside of the star against the picture just around it, across every frame)
  and the blend is reversed, which gives back the picture that was underneath. Only the star's soft
  edge, which compression smeared, is rebuilt from the pixels on either side of it. This is done on
  the video's own brightness and colour planes, so no colour fringe is left.
- It is saved as one picture per frame. The site draws whichever frame matches the scroll position,
  which is instant in either direction, where seeking inside a video file is not.

The stills
----------
- S3 (Dev) came back with a green tint on his thumb and fingers. HANDS marks where; there, the
  green is replaced with the skin colour of the same hand, keeping the light and shade.
- Every still gets the same light grade (a touch more contrast, a little less saturation, warmer
  highlights), so photos made one at a time sit together as one shoot.
"""

import json
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import binary_dilation, distance_transform_edt, gaussian_filter, label

ROOT = Path(__file__).resolve().parent.parent
MEDIA = ROOT / "media"
FILM = MEDIA / "Barber_cutting_client_hair_0b8775a4_1080p.mp4"
IMAGES = MEDIA / "images"
OUT = ROOT / "public" / "media"

W, H, FPS = 1920, 1080, 24
FRAME_BYTES = W * H * 3 // 2  # one yuv420p frame
# The film's colours are BT.709, limited range. WebP pictures use BT.601, so they are converted.
COLOURS = "in_color_matrix=bt709:in_range=tv:out_color_matrix=bt601:out_range=tv"

# How many frames of the film to use, from the start.
KEEP = 252

# The first frame of each new shot. The film is one unbroken take, so there are none.
CUTS = []

# A square around the sparkle: left, top and size, all even so the colour samples line up.
MARK_X, MARK_Y, MARK = 1680, 840, 120
# How far either side of the star's outline its edge is rebuilt, and how widely the picture around
# it is sampled, in pixels.
SEAM_REACH, SEAM_SIGMA = 1, 1.0
# The radius of the disc at the star's centre that is filled in from around it, in pixels.
DOT_RADIUS = 4

# Which part of the picture to keep in view on a screen narrower than the film, as a fraction of the
# film's width, at these frames (in between, it moves smoothly from one to the next): the doors are
# centred; in the shop the barber stands left of centre; in the close-up the clippers and the
# client's head sit right of centre.
FOCUS = [[0, 0.5], [70, 0.5], [110, 0.46], [170, 0.42], [196, 0.47], [216, 0.57], [KEEP - 1, 0.58]]

# Suffix: kind, frame width and height, WebP quality. See filmSize() in src/hero/frames.js for which
# screen gets which. The strip is an upright cut from the film's full height, centred on FOCUS.
SIZES = {
    "": ("whole", 1920, 1080, 72),
    "-sm": ("whole", 1280, 720, 66),
    "-tall": ("strip", 648, 1080, 70),
}

# The stills: source name, output name, large width, small width.
STILLS = [
    ("S1", "s1-outside", 1536, 900),
    ("S2", "s2-inside", 1536, 900),
    ("S3", "s3-dev", 1024, 640),
    ("S4", "s4-sully", 1024, 640),
    ("S5", "s5-jade", 1024, 640),
    ("S6", "s6-fade", 1024, 640),
    ("S7", "s7-razor", 1254, 720),
    ("S8", "s8-towel", 1536, 900),
    ("S9", "s9-chair", 1024, 640),
    ("S10", "s10-kit", 1536, 900),
    ("S11", "s11-mirror", 1254, 720),
]

# The three portraits share one framing, so one square holds each face: left, top, right, bottom.
FACES = {"s3-dev": "dev", "s4-sully": "sully", "s5-jade": "jade"}
FACE_BOX = (322, 92, 738, 508)

# Where S3's fingers came back green: left, top, right, bottom, in the still's own pixels.
HANDS = {"S3": [(676, 916, 750, 1114), (526, 1190, 626, 1290)]}


def focus_at(frame):
    for (f0, v0), (f1, v1) in zip(FOCUS, FOCUS[1:]):
        if frame <= f1:
            return v1 if f1 - f0 <= 1 else v0 + (v1 - v0) * max(0, frame - f0) / (f1 - f0)
    return FOCUS[-1][1]


def frames(video, count=None):
    """Yields the frames of a video (every one, or the first `count`) as raw yuv420p bytes."""
    limit = ["-frames:v", str(count)] if count else []
    process = subprocess.Popen(["ffmpeg", "-v", "error", "-i", str(video), *limit, "-f", "rawvideo", "-pix_fmt", "yuv420p", "-"],
                               stdout=subprocess.PIPE)
    while True:
        data = process.stdout.read(FRAME_BYTES)
        if len(data) < FRAME_BYTES:
            break
        yield data
    process.stdout.close()
    process.wait()


def planes(data):
    """Views of the brightness and two colour planes of one frame."""
    flat = np.frombuffer(data, np.uint8) if isinstance(data, bytes) else data
    y = flat[: W * H].reshape(H, W)
    u = flat[W * H: W * H * 5 // 4].reshape(H // 2, W // 2)
    v = flat[W * H * 5 // 4:].reshape(H // 2, W // 2)
    return y, u, v


def regress(inside, outside):
    """Fits inside = (1 - opacity) * outside + opacity * colour across frames."""
    slope, offset = np.linalg.lstsq(np.vstack([outside, np.ones_like(outside)]).T, inside, rcond=None)[0]
    opacity = 1 - slope
    return opacity, offset / opacity


def measure_mark(video):
    """Measures the sparkle: its shape, its opacity pixel by pixel, and its white level."""
    ys, cs = [], []
    for data in frames(video):
        y, u, v = planes(data)
        ys.append(y[MARK_Y:MARK_Y + MARK, MARK_X:MARK_X + MARK])
        c = MARK // 2
        cs.append(np.stack([u[MARK_Y // 2:MARK_Y // 2 + c, MARK_X // 2:MARK_X // 2 + c],
                            v[MARK_Y // 2:MARK_Y // 2 + c, MARK_X // 2:MARK_X // 2 + c]]))
    Y = np.array(ys, np.float32)
    C = np.array(cs, np.float32)

    # In the darkest moment behind each pixel, almost all that shows is the star itself.
    low = Y.min(0)
    floor = np.median(np.concatenate([low[:6].ravel(), low[-6:].ravel()]))
    top = np.median(low[MARK // 2 - 6:MARK // 2 + 6, MARK // 2 - 6:MARK // 2 + 6])
    shape = np.clip((low - floor) / (top - floor), 0, 1)
    # The star itself (the largest bright shape), and its soft edge: a thin band either side of its
    # outline. Faint patches that happen to stay a little bright in every frame are left alone.
    regions, _ = label(shape > 0.5)
    star = regions == np.argmax(np.bincount(regions.ravel())[1:]) + 1
    reach = 2.5 * W / 1920
    band = (distance_transform_edt(~star) <= reach) & (distance_transform_edt(star) <= reach)
    shape = np.where(star | band, shape, 0)
    core, edge = (shape >= 0.97) & star, (shape > 0.03) & (shape < 0.97) & band

    # Opacity and white level: the inside of the star near its edge against the picture just outside.
    outside = distance_transform_edt(shape < 0.03)
    inside = distance_transform_edt(core)
    ring = (shape < 0.03) & (outside > 1.5) & (outside < 6)
    near = core & (inside > 1.5) & (inside < 6)
    opacity, white = regress(Y[:, near].mean(1), Y[:, ring].mean(1))

    # The soft edge, pixel by pixel: which opacity makes each pixel agree with its blurred surroundings.
    alpha = opacity * shape
    zone = binary_dilation(edge, iterations=2)
    for _ in range(4):
        clean = (Y - alpha * white) / (1 - alpha)
        around = gaussian_filter(clean, (0, 2.0, 2.0))
        fit = ((Y - around) * (white - around)).sum(0) / ((white - around) ** 2).sum(0)
        alpha = np.where(core, opacity, np.where(zone, np.clip(fit, 0, 0.6), 0))

    # Colour: the star is white, so it pulls colour towards neutral grey (128), at half resolution.
    half = MARK // 2
    cshape = shape.reshape(half, 2, half, 2).mean((1, 3))
    cout = distance_transform_edt(cshape < 0.03)
    cring, ccore = (cshape < 0.03) & (cout > 1) & (cout < 4), cshape > 0.97
    colour_opacity = np.mean([regress(C[:, k][:, ccore].mean(1), C[:, k][:, cring].mean(1))[0] for k in (0, 1)])
    calpha = np.clip(alpha.reshape(half, 2, half, 2).mean((1, 3)) * colour_opacity / opacity, 0, 0.6)

    seam = binary_dilation(edge, iterations=SEAM_REACH)

    # What is left is faint but the same in every frame (compression smeared the star's edge). For
    # every frame, compare the cleaned picture with what the picture around the star suggests should
    # be there. Averaged over many frames the picture cancels out and only the leftover remains, so
    # it can be measured and taken away, separately for darker and brighter frames.
    clean = np.array([unblend(f, alpha, white, seam, SEAM_SIGMA) for f in Y], np.float32)
    outside_star = (~binary_dilation(alpha > 0, iterations=3)).astype(np.float32)
    sigma = 6 * W / 1920
    around = gaussian_filter(clean * outside_star, (0, sigma, sigma)) / np.maximum(gaussian_filter(outside_star, sigma), 1e-3)
    leftover = clean - around
    level = Y.mean((1, 2))
    bounds = np.percentile(level, np.linspace(0, 100, 7))
    zone = gaussian_filter(binary_dilation(alpha > 0, iterations=4).astype(np.float32), 1.0)
    centres, outlines = [], []
    for low_, high_ in zip(bounds[:-1], bounds[1:]):
        group = (level >= low_) & (level <= high_)
        centres.append(level[group].mean())
        outlines.append(leftover[group].mean(0) * zone)

    # The star's very centre comes out a few pixels too dark (compression packs its four points
    # together there), so a small disc at its centre is filled from the cleaned picture around it.
    cy, cx = np.argwhere(core).mean(0)
    yy, xx = np.mgrid[:MARK, :MARK]
    dot = (yy - cy) ** 2 + (xx - cx) ** 2 <= DOT_RADIUS ** 2

    print(f"  sparkle: opacity {opacity:.3f} (colour {colour_opacity:.3f}), white level {white:.0f}")
    return {"alpha": alpha, "white": white, "calpha": calpha, "seam": seam, "cseam": seam.reshape(half, 2, half, 2).any((1, 3)),
            "centres": np.array(centres), "outlines": np.array(outlines), "dot": dot}


def outline_for(mark, level):
    """The leftover outline for a frame of this brightness, between the measured ones."""
    centres, outlines = mark["centres"], mark["outlines"]
    if level <= centres[0]:
        return outlines[0]
    if level >= centres[-1]:
        return outlines[-1]
    i = int(np.searchsorted(centres, level)) - 1
    t = (level - centres[i]) / (centres[i + 1] - centres[i])
    return outlines[i] * (1 - t) + outlines[i + 1] * t


def unblend(plane, alpha, white, seam, sigma):
    """Reverses the star's blend, then rebuilds its thin edge from the pixels either side of it."""
    clean = (plane.astype(np.float32) - alpha * white) / (1 - alpha)
    keep = (~seam).astype(np.float32)
    filled = gaussian_filter(clean * keep, sigma) / np.maximum(gaussian_filter(keep, sigma), 1e-6)
    return np.clip(np.where(seam, filled, clean) + 0.5, 0, 255).astype(np.uint8)


def remove_mark(data, mark):
    frame = np.frombuffer(data, np.uint8).copy()
    y, u, v = planes(frame)
    box = (slice(MARK_Y, MARK_Y + MARK), slice(MARK_X, MARK_X + MARK))
    cbox = (slice(MARK_Y // 2, (MARK_Y + MARK) // 2), slice(MARK_X // 2, (MARK_X + MARK) // 2))
    level = float(y[box].mean())
    clean = unblend(y[box], mark["alpha"], mark["white"], mark["seam"], SEAM_SIGMA).astype(np.float32)
    clean = clean - outline_for(mark, level)
    keep = (~mark["dot"]).astype(np.float32)
    filled = gaussian_filter(clean * keep, DOT_RADIUS) / np.maximum(gaussian_filter(keep, DOT_RADIUS), 1e-6)
    y[box] = np.clip(np.where(mark["dot"], filled, clean) + 0.5, 0, 255).astype(np.uint8)
    u[cbox] = unblend(u[cbox], mark["calpha"], 128.0, mark["cseam"], SEAM_SIGMA / 2)
    v[cbox] = unblend(v[cbox], mark["calpha"], 128.0, mark["cseam"], SEAM_SIGMA / 2)
    return frame


def resample(plane, box, size):
    """Enlarges one region of a picture plane (a box in fractional pixels) to `size`."""
    return np.asarray(Image.fromarray(np.ascontiguousarray(plane)).resize(size, Image.LANCZOS, box=box))


def export_frames(film, folder, size):
    """Saves every frame as a numbered WebP picture: 0000.webp, 0001.webp..."""
    kind, width, height, quality = SIZES[size]
    folder.mkdir(parents=True, exist_ok=True)
    source = f"{width}x{height}" if kind == "strip" else f"{W}x{H}"
    command = [
        "ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "yuv420p", "-s", source, "-r", str(FPS), "-i", "-",
        "-vf", f"scale={width}:{height}:flags=lanczos:{COLOURS}",
        "-c:v", "libwebp", "-quality", str(quality), "-compression_level", "5",
        "-start_number", "0", str(folder / "%04d.webp"),
    ]
    process = subprocess.Popen(command, stdin=subprocess.PIPE)
    count = 0
    for index, frame in enumerate(film):
        if kind == "strip":
            # The strip's shape cut from the film's full height, centred on what to keep in view.
            y, u, v = planes(frame)
            cw = H * width / height
            left = min(max(focus_at(index) * W - cw / 2, 0), W - cw)
            half = (left / 2, 0, (left + cw) / 2, H / 2)
            strip = [resample(y, (left, 0, left + cw, H), (width, height)),
                     resample(u, half, (width // 2, height // 2)), resample(v, half, (width // 2, height // 2))]
            process.stdin.write(b"".join(np.ascontiguousarray(plane).tobytes() for plane in strip))
        else:
            process.stdin.write(frame.tobytes())
        count += 1
    process.stdin.close()
    if process.wait():
        raise RuntimeError(f"saving the frames for {folder.name} failed")
    return count


def cleaned(mark):
    """The kept frames of the film, one at a time, with the sparkle taken out."""
    for data in frames(FILM, KEEP):
        yield remove_mark(data, mark)


def build_hero(hero_dir):
    print("  measuring the sparkle")
    mark = measure_mark(FILM)
    count = 0
    for size, (_, width, height, _) in SIZES.items():
        folder = hero_dir / f"frames{size}"
        count = export_frames(cleaned(mark), folder, size)
        total = sum(f.stat().st_size for f in folder.iterdir())
        print(f"  frames{size}: {count} frames, {width}x{height}, {total / 1e6:.1f} MB")
    (hero_dir / "film.json").write_text(json.dumps({
        "fps": FPS,
        "frames": count,
        "cuts": CUTS,
        "sizes": {size: [width, height] for size, (_, width, height, _) in SIZES.items()},
        "focus": FOCUS,
    }, indent=2))


def hue_of(part):
    """Hue in degrees, saturation and value of an RGB array (0 to 1)."""
    r, g, b = part[..., 0], part[..., 1], part[..., 2]
    value = part.max(-1)
    chroma = value - part.min(-1)
    safe = np.maximum(chroma, 1e-6)
    hue = np.where(value == r, (g - b) / safe % 6, np.where(value == g, (b - r) / safe + 2, (r - g) / safe + 4)) * 60
    return hue, chroma / np.maximum(value, 1e-6), value


def fix_hands(picture, boxes):
    """Replaces a green tint on skin with the skin colour of the same hands, keeping light and shade."""
    rgb = np.asarray(picture, np.float32) / 255
    # The hands' own colour, from their untinted skin, as shares of its brightest channel.
    samples = []
    for left, top, right, bottom in boxes:
        part = rgb[top:bottom, left:right]
        hue, saturation, value = hue_of(part)
        samples.append(part[(hue > 4) & (hue < 28) & (saturation > 0.22) & (value > 0.3)])
    reference = np.median(np.concatenate(samples), 0)
    ratio = reference / reference.max()
    for left, top, right, bottom in boxes:
        part = rgb[top:bottom, left:right]
        hue, saturation, value = hue_of(part)
        # Tinted skin is a bright yellow-green; the apron behind is darker and bluer, and stays.
        green = (hue > 32) & (hue < 100) & (saturation > 0.06) & (value > 0.28)
        mask = gaussian_filter(binary_dilation(green, iterations=2).astype(np.float32), 1.6)
        mask = np.clip(mask * 1.6, 0, 1)[..., None]
        rgb[top:bottom, left:right] = part * (1 - mask) + value[..., None] * ratio * mask
    return Image.fromarray(np.clip(rgb * 255 + 0.5, 0, 255).astype(np.uint8))


def grade(picture):
    """The house grade: a touch more contrast, a little less saturation, warmer highlights."""
    rgb = np.asarray(picture, np.float32) / 255
    s = rgb * rgb * (3 - 2 * rgb)
    rgb = rgb * 0.84 + s * 0.16
    lum = (rgb * [0.2126, 0.7152, 0.0722]).sum(-1, keepdims=True)
    rgb = lum + (rgb - lum) * 0.93
    rgb = rgb + lum * [0.018, 0.004, -0.02]
    return Image.fromarray(np.clip(rgb * 255 + 0.5, 0, 255).astype(np.uint8))


def save_webp(picture, target, width, quality):
    height = round(picture.height * width / picture.width)
    picture.resize((width, height), Image.LANCZOS).save(target, "WEBP", quality=quality, method=6)


def build_stills(stills_dir, faces_dir):
    for source, name, large, small in STILLS:
        picture = Image.open(IMAGES / f"{source}.png").convert("RGB")
        if source in HANDS:
            picture = fix_hands(picture, HANDS[source])
        picture = grade(picture)
        save_webp(picture, stills_dir / f"{name}.webp", min(large, picture.width), 84)
        save_webp(picture, stills_dir / f"{name}-sm.webp", small, 80)
        if name in FACES:
            save_webp(picture.crop(FACE_BOX), faces_dir / f"{FACES[name]}.webp", 256, 84)
        print(f"  {name}")


def empty(folder):
    """Empties a folder (rather than deleting it, which Windows refuses while it is open somewhere)."""
    folder.mkdir(parents=True, exist_ok=True)
    for item in folder.iterdir():
        if item.is_dir():
            empty(item)
            try:
                item.rmdir()
            except OSError:
                pass  # in use somewhere: leave the empty folder
        else:
            item.unlink()


def main():
    empty(OUT)
    hero_dir, stills_dir, faces_dir = OUT / "hero", OUT / "stills", OUT / "faces"
    for folder in (hero_dir, stills_dir, faces_dir):
        folder.mkdir(parents=True, exist_ok=True)
    print("Stills")
    build_stills(stills_dir, faces_dir)
    print("Hero film")
    build_hero(hero_dir)
    print("Done")


if __name__ == "__main__":
    main()
