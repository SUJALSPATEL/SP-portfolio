"""
Renders the two landscapes behind the site from real terrain, streets and
building heights, each as an aligned night and day image with a transparent sky.
  about    Downtown Los Angeles and the San Gabriel Mountains from Baldwin Hills
  contact  Santa Monica Bay, looking out to sea
Usage: python scripts/world/build_scenery.py [about|contact]
"""
import re
import sys as _sys
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, map_coordinates
from geo import *

rng = np.random.default_rng(12)
EARTH = 6_371_000 * 7 / 6  # includes standard refraction
rgb = lambda s: np.array([int(s[i : i + 2], 16) for i in (0, 2, 4)], np.float32) / 255


class Camera:
    def __init__(self, lon, lat, height, heading, fov, width, tall, horizon):
        self.lon, self.lat, self.z = lon, lat, height
        self.width, self.tall, self.horizon = width, tall, horizon
        self.f = width / 2 / math.tan(math.radians(fov / 2))
        self.heading = math.radians(heading)
        self.mx = 111_320 * math.cos(math.radians(lat))

    def local(self, lon, lat):
        """Metres right of and ahead of the camera."""
        e, n = (np.asarray(lon) - self.lon) * self.mx, (np.asarray(lat) - self.lat) * 111_320
        s, c = math.sin(self.heading), math.cos(self.heading)
        return e * c - n * s, e * s + n * c

    def world(self, right, ahead):
        s, c = math.sin(self.heading), math.cos(self.heading)
        return self.lon + (right * c + ahead * s) / self.mx, self.lat + (-right * s + ahead * c) / 111_320

    def screen(self, right, ahead, z):
        drop = ahead**2 / (2 * EARTH)
        return self.width / 2 + self.f * right / ahead, self.horizon - self.f * (z - drop - self.z) / ahead


def fbm(shape, scale, octaves=5, stretch=1.0):
    total, weight = np.zeros(shape, np.float32), 0
    for o in range(octaves):
        layer = gaussian_filter(rng.normal(0, 1, shape).astype(np.float32), (scale / 2**o / stretch, scale / 2**o), mode="wrap")
        total += layer / layer.std() * 0.55**o
        weight += 0.55**o
    return total / weight


def terrain(cam, elevation, near, far, steps, sea_level=1.0):
    """Marches outwards over the elevation model; returns depth, light and class per pixel."""
    ahead = near * (far / near) ** (np.arange(steps) / (steps - 1))
    column = (np.arange(cam.width) + 0.5 - cam.width / 2) / cam.f
    depth = np.full((cam.tall, cam.width), np.inf, np.float32)
    light = np.zeros((cam.tall, cam.width), np.float32)
    ground = np.zeros((cam.tall, cam.width), np.float32)
    top = np.full(cam.width, float(cam.tall))
    rows = np.arange(cam.tall)[:, None]
    sun = math.radians(250), math.radians(32)
    for d in ahead:
        right = column * d
        lon, lat = cam.world(right, d)
        z = elevation.at(lon, lat)
        gap = max(45, d * 0.004)
        zx = elevation.at(*cam.world(right + gap, d)) - z
        zy = elevation.at(*cam.world(right, d + gap)) - z
        relative = sun[0] - cam.heading
        nx, ny = -zx / gap * 1.5, -zy / gap * 1.5
        lit = (nx * math.sin(relative) + ny * math.cos(relative)) * math.cos(sun[1]) + math.sin(sun[1])
        lit = lit / np.sqrt(nx**2 + ny**2 + 1)
        _, y = cam.screen(right, d, z)
        band = (rows >= np.floor(y)) & (rows < np.ceil(top))
        depth[band] = d
        light = np.where(band, lit, light)
        ground = np.where(band, z, ground)
        top = np.minimum(top, np.maximum(0, y))
    return depth, light, ground, top


def haze(colour, depth, tint, reach, strength=1.0):
    amount = (1 - np.exp(-np.where(np.isfinite(depth), depth, 0) / reach)) * strength
    return colour * (1 - amount[..., None]) + tint * amount[..., None]


def bloom(points, shape, sizes):
    """Adds soft light around bright points: tight cores plus wide glow."""
    return sum(gaussian_filter(points, (s, s, 0)) * w for s, w in sizes)


def save(name, colour, alpha, quality):
    image = np.dstack([np.clip(colour, 0, 1), np.clip(alpha, 0, 1)])
    dither = rng.uniform(-0.5, 0.5, image.shape[:2])[..., None]
    out = np.clip(image * 255 + dither * [1, 1, 1, 0], 0, 255).astype(np.uint8)
    os.makedirs("src/assets/scenery", exist_ok=True)
    path = f"src/assets/scenery/{name}.webp"
    Image.fromarray(out, "RGBA").save(path, quality=quality, method=6, alpha_quality=85)
    print(path, out.shape[1], out.shape[0], os.path.getsize(path) // 1024, "KB")


def street_lights(cam, elevation, reach):
    """Lamps along the real streets, projected into the view."""
    lamps = []
    for name, gap, warm, power in [("major", 38, 0.85, 1.0), ("tertiary", 45, 0.75, 0.7)]:
        for way in load(name):
            pts = [(p["lon"], p["lat"]) for p in way["geometry"]]
            for (a, b), (c, d) in zip(pts, pts[1:]):
                n = max(1, int(math.hypot((c - a) * cam.mx, (d - b) * 111_320) / gap))
                t = (np.arange(n) + rng.random(n)) / n
                lamps.append(np.column_stack([a + (c - a) * t, b + (d - b) * t, np.full(n, warm), np.full(n, power)]))
    lamps = np.vstack(lamps)
    # Houses: a scatter around the lamps fills the blocks between main streets.
    homes = np.repeat(lamps, 3, 0)
    homes[:, 0] += rng.normal(0, 0.0022, len(homes))
    homes[:, 1] += rng.normal(0, 0.0019, len(homes))
    homes[:, 2] = rng.choice([0.9, 0.6, 0.15], len(homes), p=[0.6, 0.28, 0.12])
    homes[:, 3] = rng.gamma(1.2, 0.22, len(homes))
    lamps = np.vstack([lamps, homes])
    right, ahead = cam.local(lamps[:, 0], lamps[:, 1])
    ok = (ahead > 500) & (ahead < reach) & (np.abs(right) < ahead * cam.width / cam.f * 0.52)
    lamps, right, ahead = lamps[ok], right[ok], ahead[ok]
    z = elevation.at(lamps[:, 0], lamps[:, 1])
    keep = z > 1.5
    lamps, right, ahead, z = lamps[keep], right[keep], ahead[keep], z[keep]
    x, y = cam.screen(right, ahead, z + 9)
    return x, y, ahead, lamps[:, 2], lamps[:, 3]


def splat(image, x, y, colour, power):
    xi, yi = np.floor(x).astype(int), np.floor(y).astype(int)
    ok = (xi >= 0) & (yi >= 0) & (xi < image.shape[1] - 1) & (yi < image.shape[0] - 1)
    xi, yi, fx, fy = xi[ok], yi[ok], (x - np.floor(x))[ok], (y - np.floor(y))[ok]
    for ox, oy, w in [(0, 0, (1 - fx) * (1 - fy)), (1, 0, fx * (1 - fy)), (0, 1, (1 - fx) * fy), (1, 1, fx * fy)]:
        np.add.at(image, (yi + oy, xi + ox), colour[ok] * (power[ok] * w)[:, None])


AMBER, WHITE, COOL = rgb("ffb566"), rgb("fff0d8"), rgb("cfe0ff")
mix = lambda warm: np.where((warm > 0.7)[:, None], AMBER, np.where((warm > 0.4)[:, None], WHITE, COOL))


def building_list():
    out = []
    for way in load("towers"):
        tags = way["tags"]
        try:
            tall = float(re.findall(r"[\d.]+", tags["height"])[0]) if "height" in tags else float(tags["building:levels"]) * 3.9
        except (IndexError, ValueError):
            continue
        if tall > 13:
            out.append(([(p["lon"], p["lat"]) for p in way["geometry"]], min(tall, 336)))
    return out


def about():
    W, H = 2560, 820
    # Baldwin Hills overlook. Heading puts downtown right of centre, clear of the copy.
    cam = Camera(-118.3655, 34.0125, 158, 64.2, 25, W, H, 430)
    elevation = Elevation(11)
    depth, light, ground, top = terrain(cam, elevation, 260, 52_000, 1500)
    solid = np.isfinite(depth)
    texture = fbm((H, W), 5, 4)

    # Daylight colour
    hill = np.clip((ground - 170) / 260, 0, 1)[..., None]
    city = rgb("8d8c80") * (1 + texture[..., None] * 0.05)
    slope = rgb("77725c") * (1 + texture[..., None] * 0.06)
    day = city * (1 - hill) + slope * hill
    day = day * (0.42 + 0.95 * np.clip(light, 0, 1))[..., None]
    # Moonlight: the same land, almost black
    night = (rgb("0d1520") * (1 - hill) + rgb("18222f") * hill) * (0.35 + 1.05 * np.clip(light, 0, 1))[..., None]
    day = haze(day, depth, rgb("c3ced6"), 21_000, 0.93)
    night = haze(night, depth, rgb("141d2a"), 30_000, 0.9)

    # Roofs and treetops of the basin, painted far to near
    x, y, ahead, warm, power = street_lights(cam, elevation, 30_000)
    roofs = Image.new("RGBA", (W, H))
    draw = ImageDraw.Draw(roofs)
    order = np.argsort(-ahead)
    order = order[(ahead[order] < 16_000) & (y[order] < H) & (rng.random(len(order)) < 0.8)]
    order = np.repeat(order, 3)
    tones = [rgb(c) for c in ("bdb8ac", "aca294", "978a7e", "cbc8bf", "8c8c88")]
    for i in order:
        d = ahead[i]
        unit = cam.f / d
        fade = (1 - math.exp(-d / 12_000)) * 0.95
        paint = lambda tone: tuple(int(v * 255) for v in tone * (1 - fade) + rgb("bccad3") * fade) + (255,)
        cx, cy = x[i] + rng.normal(0, 55) * unit, y[i] + rng.uniform(0, 9) * unit
        if rng.random() < 0.6:
            tone = rgb("545c48") * rng.uniform(0.85, 1.15)
            for _ in range(4):
                size = rng.uniform(1.6, 4.2) * unit
                ox, oy = cx + rng.normal(0, 6) * unit, cy - rng.uniform(2, 7) * unit
                draw.ellipse([ox - size, oy - size * 0.8, ox + size, oy + size * 0.8], fill=paint(tone * rng.uniform(0.9, 1.1)))
        else:
            wide, high = rng.uniform(8, 17) * unit, rng.uniform(3, 5) * unit
            tone = tones[int(rng.integers(5))] * rng.uniform(0.8, 1.0)
            draw.rectangle([cx - wide / 2, cy - high, cx + wide / 2, cy - high * 0.45], fill=paint(tone))
            draw.rectangle([cx - wide / 2, cy - high * 0.45, cx + wide / 2, cy], fill=paint(tone * 0.74))
    roofs = np.asarray(roofs, np.float32) / 255
    cover = gaussian_filter(roofs[..., 3], 0.7)[..., None] * (ground < 190)[..., None]
    roofs = gaussian_filter(roofs[..., :3], (0.8, 0.8, 0))
    day = day * (1 - cover) + roofs * cover

    lights = np.zeros((H, W, 3), np.float32)
    xi, yi = np.clip(x.astype(int), 0, W - 1), np.clip(y.astype(int), 0, H - 1)
    seen = ahead < depth[np.clip(yi + 2, 0, H - 1), xi] * 1.06 + 60
    near = np.clip(ahead / 2600, 0.25, 1) ** 1.2
    strength = power * near * 1.5 * np.exp(-ahead / 26_000) * np.clip(7000 / ahead, 0.3, 1.5)
    splat(lights, x[seen], y[seen], mix(warm[seen]), strength[seen])

    # Downtown, drawn far to near at triple resolution so edges stay clean
    S = 3
    boxes = []
    for ring, tall in building_list():
        lon, lat = np.array(ring).T
        right, ahead = cam.local(lon, lat)
        base = float(elevation.at([lon.mean()], [lat.mean()])[0])
        boxes.append((ahead.mean(), right, ahead, base, tall))
    boxes.sort(key=lambda b: -b[0])
    day_layer = Image.new("RGBA", (W * S, H * S))
    night_layer = Image.new("RGBA", (W * S, H * S))
    dd, nd = ImageDraw.Draw(day_layer), ImageDraw.Draw(night_layer)
    windows = np.zeros((H, W, 3), np.float32)
    facades = ["8f979d", "a59d90", "7c8890", "b0aaa0", "6e7b85", "958d84"]
    eight = lambda c: tuple(int(v) for v in np.clip(c, 0, 1) * 255) + (255,)
    for distance, right, ahead, base, tall in boxes:
        paint = rgb(facades[int(rng.integers(len(facades)))])
        fade = 1 - math.exp(-distance / 21_000)
        occupied = rng.uniform(0.12, 0.42)
        tone = [AMBER * 0.75 + WHITE * 0.25, AMBER * 0.25 + WHITE * 0.75, COOL * 0.4 + WHITE * 0.6][int(rng.choice(3, p=[0.62, 0.3, 0.08]))]
        walls = []
        for i in range(len(right) - 1):
            r0, a0, r1, a1 = right[i], ahead[i], right[i + 1], ahead[i + 1]
            walls.append(((a0 + a1) / 2, r0, a0, r1, a1))
        ox0, _ = cam.screen(right, ahead, base)
        x0, x1 = float(ox0.min()), float(ox0.max())
        _, y0 = cam.screen(0, distance, base + tall)
        _, y1 = cam.screen(0, distance, base)
        # A nearer building hides the windows of those behind it.
        windows[max(0, int(y0)) : int(y1) + 1, max(0, round(x0)) : max(0, round(x1)) + 1] = 0
        for _, r0, a0, r1, a1 in sorted(walls, key=lambda w: -w[0]):
            facing = math.atan2(r1 - r0, a1 - a0)
            sunlit = 0.62 + 0.38 * abs(math.sin(facing + 0.5))
            corners = [cam.screen(r, a, z) for r, a, z in [(r0, a0, base + tall), (r1, a1, base + tall), (r1, a1, base - 8), (r0, a0, base - 8)]]
            shape = [(cx * S, cy * S) for cx, cy in corners]
            dd.polygon(shape, fill=eight(paint * sunlit * 0.98 * (1 - fade) + rgb("c3ced6") * fade))
            nd.polygon(shape, fill=eight(rgb("0b111a") * (0.6 + 0.8 * sunlit) * (1 - fade) + rgb("18222f") * fade))
        if tall > 24:
            # Floors and bays, so facades are not blank in daylight
            line = eight(rgb("3d4954") * (1 - fade) + rgb("c3ced6") * fade)[:3] + (125,)
            veil = Image.new("RGBA", (max(1, int((x1 - x0) * S)), max(1, int((y1 - y0) * S))))
            vd = ImageDraw.Draw(veil)
            for v in np.arange(3, veil.height, 5.4):
                vd.line([(0, v), (veil.width, v)], fill=line, width=2)
            for v in np.arange(0, veil.width, 9.0):
                vd.line([(v, 0), (v, veil.height)], fill=line[:3] + (75,), width=2)
            corner = (int(x0 * S), int(y0 * S))
            if corner[0] >= 0 and corner[0] + veil.width < W * S:
                region = day_layer.crop((*corner, corner[0] + veil.width, corner[1] + veil.height))
                merged = Image.alpha_composite(region, veil)
                day_layer.paste(merged, corner, region.getchannel("A"))
            floors = max(4, int((y1 - y0) / 2.6))
            across = max(2, int((x1 - x0) / 2.1))
            lit = rng.random((floors, across)) < occupied
            lit &= rng.random((floors, 1)) < 0.86
            f, c = np.nonzero(lit)
            wx = x0 + (c + 0.5) * (x1 - x0) / across
            wy = y1 + (y0 - y1) * (f + 0.5) / floors
            splat(windows, wx, wy, np.repeat(tone[None], len(f), 0), rng.gamma(2.0, 0.42, len(f)))
        if tall > 190:
            splat(windows, np.array([(x0 + x1) / 2]), np.array([y0 - 1.0]), rgb("ff5040")[None], np.array([1.6]))
    shrink = lambda layer: np.asarray(layer.resize((W, H), Image.LANCZOS), np.float32) / 255
    towers_day, towers_night = shrink(day_layer), shrink(night_layer)
    cover = towers_day[..., 3:]
    day = day * (1 - cover) + towers_day[..., :3] * cover
    night = night * (1 - cover) + towers_night[..., :3] * cover
    lights = lights * (1 - cover * 0.9) + windows
    glow = lights + bloom(lights, None, [(1.0, 0.8), (4, 0.8), (18, 0.9), (70, 1.2)])
    night = 1 - (1 - np.clip(night, 0, 1)) * np.exp(-glow * 1.15)

    # Foreground ridge: brush on the overlook itself, out of focus
    xs = np.arange(W)
    profile = 628 + 30 * np.sin(xs / 610 + 0.6) + 12 * np.sin(xs / 233 + 2) - 74 * np.exp(-((xs - 60) / 520) ** 2)
    line = gaussian_filter(rng.normal(0, 1, W), 3) * 9 + gaussian_filter(rng.normal(0, 1, W), 9) * 26 + gaussian_filter(rng.normal(0, 1, W), 30) * 46
    brush = profile + line
    inside = np.clip((np.arange(H)[:, None] - brush) / 5, 0, 1)
    leaf = fbm((H, W), 5, 4)
    shade = np.clip((np.arange(H)[:, None] - brush) / 110, 0, 1)
    fore_day = (rgb("6d7160") * (1.04 - 0.3 * shade)[..., None]) * (1 + leaf[..., None] * 0.05)
    fore_night = (rgb("0a0f16") * (1 - 0.5 * shade)[..., None]) * (1 + leaf[..., None] * 0.16)
    inside = gaussian_filter(inside, 1.2)[..., None]
    day = day * (1 - inside) + fore_day * inside
    night = night * (1 - inside) + fore_night * inside

    rows = np.arange(H)[:, None]
    edge = np.clip(rows - top + 1, 0, 1)
    alpha = np.maximum(edge * solid, np.maximum(cover[..., 0], inside[..., 0]))
    # Hidden pixels take the haze colour, so edges carry no dark fringe.
    behind = (np.clip(alpha, 0, 1) ** 2)[..., None]
    day = day * behind + rgb("c3ced6") * (1 - behind)
    night = night * behind + rgb("18222e") * (1 - behind)
    save("about-night", night, alpha, 82)
    save("about-day", day, alpha, 80)


def contact():
    W, H = 2560, 900
    # From the bluffs at Santa Monica, with Palos Verdes to the left.
    cam = Camera(-118.512, 34.021, 34, 173, 40, W, H, 200)
    elevation = Elevation(11)
    elevation.data = np.where(elevation.data < 2, -60, elevation.data)
    depth, light, ground, top = terrain(cam, elevation, 2500, 60_000, 900)
    rows, columns = np.mgrid[0:H, 0:W].astype(np.float32)
    dip = cam.f * math.sqrt(2 * cam.z / EARTH)
    below = np.maximum(rows - (cam.horizon + dip), 0.0)
    distance = cam.f * cam.z / np.maximum(below, 0.35)
    across = (columns - W / 2) / cam.f * distance

    # Swell: noise sampled on the sea surface, so it compresses towards the horizon
    noise = fbm((1024, 1024), 9, 5, 2.6)
    wave = np.zeros((H, W), np.float32)
    for size, weight in [(0.22, 0.6), (0.7, 0.75), (2.4, 0.6), (11.0, 0.32)]:
        blur = np.clip(size * 9 / (distance**2 / (cam.f * cam.z) + 0.01), 0, 1)
        wave += weight * blur * map_coordinates(noise, [distance / size, across / size + 37 * size], order=1, mode="wrap")
    fade = np.exp(-distance / 3500)[..., None]
    night_sea = rgb("0f1820") * fade + rgb("1c2732") * (1 - fade)
    day_sea = rgb("4d6b7b") * fade + rgb("9fb4c0") * (1 - fade)
    night = night_sea * np.exp(0.3 * wave)[..., None]
    day = day_sea * np.exp(0.13 * wave)[..., None]
    sea = np.clip(rows - (cam.horizon + dip) + 0.5, 0, 1)

    land = np.isfinite(depth) & (ground > 0) & (rows < cam.horizon + dip + 2)
    day_land = haze(rgb("6d705c") * (0.5 + 0.8 * np.clip(light, 0, 1))[..., None], depth, rgb("b9c7d0"), 17_000, 0.94)
    night_land = haze(rgb("0c131c") * (0.5 + 0.9 * np.clip(light, 0, 1))[..., None], depth, rgb("151e2a"), 40_000, 0.9)
    mask = land[..., None].astype(np.float32)
    day, night = day * (1 - mask) + day_land * mask, night * (1 - mask) + night_land * mask

    lights = np.zeros((H, W, 3), np.float32)
    x, y, ahead, warm, power = street_lights(cam, elevation, 42_000)
    xi, yi = np.clip(x.astype(int), 0, W - 1), np.clip(y.astype(int) + 2, 0, H - 1)
    seen = (ahead < depth[yi, xi] * 1.08 + 80) & (rng.random(len(x)) < 0.5)
    splat(lights, x[seen], y[seen], mix(warm[seen]), power[seen] * 0.5 * np.clip(16000 / ahead[seen], 0.3, 1.2))
    lights = np.minimum(lights, 1.6)
    # Shore lights smear downwards on the water
    shore = lights.sum(0)
    fall = np.exp(-below / 34)[..., None] * (below > 0)[..., None]
    ripple = np.clip(0.5 + 0.9 * wave, 0, 2)[..., None]
    streaks = gaussian_filter(shore, (2.0, 0))[None] * fall * ripple * 0.05
    glow = lights + bloom(lights, None, [(1.2, 0.5), (5, 0.6), (22, 0.7)]) + streaks * (1 - mask)
    night = 1 - (1 - np.clip(night, 0, 1)) * np.exp(-glow)

    alpha = np.maximum(sea, mask[..., 0] * np.clip(rows - top + 1, 0, 1))
    save("contact-night", night, alpha, 82)
    save("contact-day", day, alpha, 78)

    # Glitter: where wave faces tilt to mirror a light low over the horizon
    path = np.exp(-(((columns - W / 2) / (34 + below * 0.34)) ** 2))
    sparkle = np.clip((wave - 0.25) * 1.5, 0, 1) ** 1.5
    veil = np.exp(-below / 300) * 0.16
    strength = path * (sparkle * 0.95 + veil) * np.clip(below / 3, 0, 1) * np.exp(-below / 520)
    strength = strength[int(cam.horizon + dip) :]
    crop = slice(W // 2 - 480, W // 2 + 480)
    image = np.dstack([np.full((len(strength), 960, 3), 255, np.uint8), (np.clip(strength[:, crop], 0, 1) * 255).astype(np.uint8)])
    Image.fromarray(image, "RGBA").save("src/assets/scenery/glitter.webp", quality=70, method=6)
    print("glitter", os.path.getsize("src/assets/scenery/glitter.webp") // 1024, "KB")


def backdrop():
    """The daytime view far out of focus, toned olive and sand. It lies behind the map's water."""
    view = Image.open("src/assets/scenery/about-day.webp").convert("RGBA")
    sky = Image.new("RGBA", view.size, (196, 206, 208, 255))
    scene = Image.alpha_composite(sky, view).convert("L").crop((500, 120, 2300, 820)).resize((640, 400))
    tone = gaussian_filter(np.asarray(scene, np.float32) / 255, 1.5)
    # Large out-of-focus shapes, so the calm sky is not one flat tone.
    tone = gaussian_filter(tone + 0.2 * fbm(tone.shape, 46, 2, 1.6), 9)
    tone = (tone - tone.min()) / (tone.max() - tone.min())
    stops = np.array([rgb(c) for c in ("0d100b", "272d1b", "565433", "93835a", "b7a57c")])
    at = np.linspace(0, 1, len(stops))
    colour = np.dstack([np.interp(tone, at, stops[:, c]) for c in range(3)])
    out = np.clip(colour * 255 + rng.uniform(-0.5, 0.5, tone.shape)[..., None], 0, 255).astype(np.uint8)
    Image.fromarray(out).save("src/assets/map/backdrop.webp", quality=82, method=6)


def moon():
    """The near side as photographed by NASA's Lunar Reconnaissance Orbiter."""
    source = np.asarray(Image.open(f"{RAW}/moon_2k.tif").convert("RGB"), np.float32) / 255
    size = 640
    v, u = np.mgrid[0:size, 0:size]
    x, y = (u + 0.5) / size * 2 - 1, 1 - (v + 0.5) / size * 2
    r2 = x**2 + y**2
    z = np.sqrt(np.clip(1 - r2, 0, 1))
    lat, lon = np.arcsin(np.clip(y, -1, 1)), np.arctan2(x, z)
    rows, cols = (0.5 - lat / math.pi) * source.shape[0] - 0.5, (0.5 + lon / (2 * math.pi)) * source.shape[1] - 0.5
    disc = np.dstack([map_coordinates(source[..., c], [rows, cols], order=3, mode="nearest") for c in range(3)])
    disc = np.clip((disc - 0.06) * 1.75, 0, 1) ** 0.8
    # A nearly full moon: the terminator just softens the lower left limb.
    lit = np.clip(x * 0.34 + y * 0.2 + z * 0.92, 0, 1) ** 0.55
    disc = disc * lit[..., None] * np.array([1.0, 0.985, 0.95])
    # The dark limb is simply not visible against the sky, rather than black.
    alpha = np.clip((1 - np.sqrt(r2)) * size / 2 / 1.4, 0, 1) * np.clip((lit - 0.12) * 2.2, 0, 1)
    save("moon", disc, alpha, 88)


if __name__ == "__main__":
    jobs = {"about": about, "contact": contact, "moon": moon, "backdrop": backdrop}
    for job in _sys.argv[1:] or jobs:
        jobs[job]()
