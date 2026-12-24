"""
Renders the landscapes behind the site from real terrain, streets and building
heights. Night and day share a viewpoint and cross-fade.
  night    Downtown Los Angeles and the San Gabriel Mountains from Baldwin Hills
  sunrise  The same view with the June sun coming up behind it, and its sky
  contact  Santa Monica Bay, looking out to sea, by night and in the morning
The stored about-night.webp and map/backdrop.webp come from an earlier version of
this script; rendering them again gives the same scenes with small differences.
Usage: python scripts/world/build_scenery.py [night|sunrise|contact|moon|backdrop]
"""
import re
import sys as _sys
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, gaussian_filter1d, map_coordinates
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


def overlook():
    """The Baldwin Hills viewpoint. Its heading puts downtown right of centre, clear of the copy."""
    cam = Camera(-118.3655, 34.0125, 158, 64.2, 25, 2560, 820, 430)
    elevation = Elevation(11)
    # Marching over the terrain takes most of a minute, so the result is kept.
    cache = f"{RAW}/overlook.npz"
    if not os.path.exists(cache):
        depth, light, ground, top = terrain(cam, elevation, 260, 52_000, 1500)
        np.savez(cache, depth=depth, light=light, ground=ground, top=top)
    view = np.load(cache)
    return cam, elevation, *(view[k] for k in ("depth", "light", "ground", "top"))


def ridge(width):
    """Top edge of the brush in the foreground, the same by night and day."""
    xs, noise = np.arange(width), np.random.default_rng(3)
    line = sum(gaussian_filter1d(noise.normal(0, 1, width), size) * tall for size, tall in ((3, 9), (9, 26), (30, 46)))
    return 628 + 30 * np.sin(xs / 610 + 0.6) + 12 * np.sin(xs / 233 + 2) - 74 * np.exp(-(((xs - 60) / 520) ** 2)) + line


def night():
    cam, elevation, depth, light, ground, top = overlook()
    W, H = cam.width, cam.tall
    solid = np.isfinite(depth)

    # Moonlit land, almost black
    hill = np.clip((ground - 170) / 260, 0, 1)[..., None]
    night = (rgb("0d1520") * (1 - hill) + rgb("18222f") * hill) * (0.35 + 1.05 * np.clip(light, 0, 1))[..., None]
    night = haze(night, depth, rgb("141d2a"), 30_000, 0.9)

    x, y, ahead, warm, power = street_lights(cam, elevation, 30_000)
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
    night_layer = Image.new("RGBA", (W * S, H * S))
    nd = ImageDraw.Draw(night_layer)
    windows = np.zeros((H, W, 3), np.float32)
    eight = lambda c: tuple(int(v) for v in np.clip(c, 0, 1) * 255) + (255,)
    for distance, right, ahead, base, tall in boxes:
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
            nd.polygon(shape, fill=eight(rgb("0b111a") * (0.6 + 0.8 * sunlit) * (1 - fade) + rgb("18222f") * fade))
        if tall > 24:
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
    towers = shrink(night_layer)
    cover = towers[..., 3:]
    night = night * (1 - cover) + towers[..., :3] * cover
    lights = lights * (1 - cover * 0.9) + windows
    glow = lights + bloom(lights, None, [(1.0, 0.8), (4, 0.8), (18, 0.9), (70, 1.2)])
    night = 1 - (1 - np.clip(night, 0, 1)) * np.exp(-glow * 1.15)

    # Foreground ridge: brush on the overlook itself, out of focus
    brush = ridge(W)
    inside = np.clip((np.arange(H)[:, None] - brush) / 5, 0, 1)
    leaf = fbm((H, W), 5, 4)
    shade = np.clip((np.arange(H)[:, None] - brush) / 110, 0, 1)
    fore_night = (rgb("0a0f16") * (1 - 0.5 * shade)[..., None]) * (1 + leaf[..., None] * 0.16)
    inside = gaussian_filter(inside, 1.2)[..., None]
    night = night * (1 - inside) + fore_night * inside

    rows = np.arange(H)[:, None]
    edge = np.clip(rows - top + 1, 0, 1)
    alpha = np.maximum(edge * solid, np.maximum(cover[..., 0], inside[..., 0]))
    # Hidden pixels take the haze colour, so edges carry no dark fringe.
    behind = (np.clip(alpha, 0, 1) ** 2)[..., None]
    night = night * behind + rgb("18222e") * (1 - behind)
    save("about-night", night, alpha, 82)


# Morning light: cool air away from the sun, gold towards it.
AIR, GOLD = rgb("aeb4c4"), rgb("ffc983")
SUN_X = 0.70


def smooth(low, high, value):
    t = np.clip((value - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


def tree_line(noise, width, unit):
    """An uneven canopy seen from the side; `unit` is pixels per metre."""
    total = np.zeros(width, np.float32)
    for metres, weight in ((4, 0.34), (9, 0.75), (22, 1.0), (70, 0.8), (240, 0.7)):
        layer = gaussian_filter1d(noise.normal(0, 1, width), max(0.55, metres * unit / 2.2), mode="wrap")
        total += layer / layer.std() * weight
    return total / 1.7


def sunrise():
    """
    In June the sun rises right behind downtown from here. Everything is lit
    from behind, so the view is built from silhouettes and lit haze, not colour.
    """
    cam, elevation, depth, light, ground, top = overlook()
    W, H = cam.width, cam.tall
    solid = np.isfinite(depth)
    far = np.where(solid, depth, 0)
    rows, columns = np.mgrid[0:H, 0:W].astype(np.float32)
    sun_x, sun_y = SUN_X * W, 0.33 * H
    warmth = lambda x, y: np.exp(-np.hypot((x - sun_x) * 0.8, (y - sun_y) * 1.1) / 430)
    near = warmth(columns, rows)[..., None]
    tint = AIR * (1 - near) + GOLD * near

    # Mountains and basin, with a little relief and a lot of air in front
    relief = np.clip(0.5 + (light - gaussian_filter(light, 14)) * 1.6, 0, 1)[..., None]
    hill = np.clip((ground - 170) / 260, 0, 1)[..., None]
    day = rgb("1b2324") * (1 - hill) + rgb("22344a") * (0.5 + 0.95 * relief) * hill
    thin = np.exp(-far / 62_000)
    low = 1 - np.exp(-np.maximum(far - 900, 0) / 8_500 * np.exp(-np.maximum(ground - 60, 0) / 260))
    clear = (thin * (1 - low * 0.93))[..., None]
    day = day * clear + tint * (1 - clear)

    # Downtown against the light. A few rooms still have the lamps on.
    S = 3
    layer = Image.new("RGBA", (W * S, H * S))
    draw = ImageDraw.Draw(layer)
    windows, rim = np.zeros((H, W, 3), np.float32), np.zeros((H, W), np.float32)
    boxes = []
    for ring, tall in building_list():
        lon, lat = np.array(ring).T
        right, ahead = cam.local(lon, lat)
        boxes.append((ahead.mean(), right, ahead, float(elevation.at([lon.mean()], [lat.mean()])[0]), tall))
    for distance, right, ahead, base, tall in sorted(boxes, key=lambda b: -b[0]):
        across, _ = cam.screen(right, ahead, base)
        x0, x1 = float(across.min()), float(across.max())
        y0, y1 = (cam.screen(0, distance, base + z)[1] for z in (tall, 0))
        gold = float(warmth((x0 + x1) / 2, (y0 + y1) / 2))
        air = AIR * (1 - gold) + GOLD * gold
        fade = 1 - math.exp(-distance / (36_000 if tall > 40 else 24_000))
        tone = rgb("263245") * rng.uniform(0.72, 1.15) * (1 if tall > 40 else 0.8)
        block = slice(max(0, int(y0)), int(y1) + 1), slice(max(0, round(x0)), max(0, round(x1)) + 1)
        windows[block] = rim[block] = 0
        left = x0 + x1 < 2 * sun_x
        walls = [((ahead[i] + ahead[i + 1]) / 2, i) for i in range(len(right) - 1)]
        for _, i in sorted(walls, reverse=True):
            facing = math.atan2(right[i + 1] - right[i], ahead[i + 1] - ahead[i])
            shade = 0.8 + 0.38 * abs(math.sin(facing + (0.5 if left else -0.5)))
            corners = [(i, base + tall), (i + 1, base + tall), (i + 1, base - 8), (i, base - 8)]
            shape = [tuple(v * S for v in cam.screen(right[n], ahead[n], z)) for n, z in corners]
            colour = np.clip(tone * shade * (1 - fade) + air * fade, 0, 1) * 255
            draw.polygon(shape, fill=(*(int(v) for v in colour), 255))
        if tall <= 20:
            continue
        floors, bays = max(4, int((y1 - y0) / 2.6)), max(2, int((x1 - x0) / 2.1))
        glass = rng.random((floors, bays))
        for picked, colour, spread in ((glass < 0.5, air * 0.6 + rgb("9fb4c8") * 0.4, 0.05), (glass > 0.965, rgb("ffca86"), 0.22)):
            f, c = np.nonzero(picked)
            wx, wy = x0 + (c + 0.5) * (x1 - x0) / bays, y1 + (y0 - y1) * (f + 0.5) / floors
            splat(windows, wx, wy, np.repeat(colour[None], len(f), 0), rng.gamma(2, spread, len(f)))
        # The side towards the sun catches an edge of light.
        edge, lit = round(x1 if left else x0), max(0, block[0].stop - 3 - block[0].start)
        if 0 < edge < W - 1:
            rim[block[0].start : block[0].start + lit, edge] = np.linspace(0.8, 0, lit) ** 1.5 * (0.1 + 0.8 * gold)
    towers = np.asarray(layer.resize((W, H), Image.LANCZOS), np.float32) / 255
    cover = towers[..., 3:]
    day = day * (1 - cover) + towers[..., :3] * cover
    glints = windows + rim[..., None] * rgb("ffd9a0") * 0.8 * cover
    glow = glints + bloom(glints, None, [(1.0, 0.5), (4, 0.45), (16, 0.5)])
    day = 1 - (1 - np.clip(day, 0, 1)) * np.exp(-glow * 0.8)

    # Mist fills the low ground in front of the towers ...
    bank = gaussian_filter(rng.normal(0, 1, (H // 4, W // 4)).astype(np.float32), (2.2, 34))
    bank = np.asarray(Image.fromarray(bank / bank.std()).resize((W, H), Image.BICUBIC))
    mist = smooth(416, 500, rows + bank * 8)[..., None] * 0.84
    day = day * (1 - mist) + tint * mist
    # ... and wooded rises stand out of it, one behind another.
    noise = np.random.default_rng(8)
    sight = (np.arange(W) + 0.5 - W / 2) / cam.f
    rises = [(11_500, 3), (8200, 5), (6000, 8), (4500, 11), (3400, 15), (2600, 19), (1950, 24), (1500, 0)]
    for n, ((away, wander), (following, _)) in enumerate(zip(rises, rises[1:])):
        unit = cam.f / away
        floor = gaussian_filter1d(np.minimum(elevation.at(*cam.world(sight * away, away)), 75), 60)
        drift = gaussian_filter1d(noise.normal(0, 1, W), 210, mode="wrap")
        trees = np.clip(6 + 4 * tree_line(noise, W, unit), 0, 20) * unit
        line = cam.screen(0, away, floor)[1] - trees - drift / drift.std() * wander
        spacing = cam.screen(0, following, 50)[1] - cam.screen(0, away, 50)[1]
        soft = 0.9 + 0.05 * unit
        inside = smooth(-soft, soft, rows - line)[..., None]
        sink = smooth(-0.05, 1, (rows - gaussian_filter1d(line, 70)) / (spacing * 1.3 + 7 * unit))[..., None]
        sink = sink * 0.72 * (1 - 0.064 * n)
        faded = (1 - math.exp(-away / 6400)) * 0.93
        rise = (rgb("17212a") * (1 - faded) + tint * faded) * (1 - sink) + tint * (0.94 - 0.03 * n) * sink
        day = day * (1 - inside) + rise * inside

    # The overlook: dark brush with the light just catching its top
    brush = rows - ridge(W)
    inside = gaussian_filter(np.clip(brush / 5, 0, 1), 1.2)[..., None]
    leaf = fbm((H, W), 4, 4)[..., None]
    lip = np.exp(-np.clip(brush, 0, None) / 9)[..., None] * np.clip(0.5 + leaf * 0.5, 0, 1.4)
    gold = np.exp(-np.abs(columns - sun_x) / 760)[..., None]
    fore = rgb("171a1b") * (1 - 0.55 * np.clip(brush / 150, 0, 1)[..., None]) * (1 + leaf * 0.16)
    fore = fore + lip * (rgb("d99a55") * gold * 0.62 + rgb("6b7680") * 0.16)
    day = day * (1 - inside) + fore * inside

    # Glare spills over whatever stands in front of the sun.
    spill = np.exp(-np.hypot(columns - sun_x, (rows - sun_y) * 1.05) / 210)[..., None] * 0.46 * (1 - 0.72 * inside)
    day = 1 - (1 - np.clip(day, 0, 1)) * (1 - spill * GOLD)
    alpha = np.maximum(np.clip(rows - top + 1, 0, 1) * solid, np.maximum(cover[..., 0], inside[..., 0]))
    behind = (np.clip(alpha, 0, 1) ** 2)[..., None]
    save("about-day", day * behind + tint * (1 - behind), alpha, 82)
    sunrise_sky()


def gradient(at, stops):
    colours = np.array([rgb(c) for _, c in stops])
    return np.dstack([np.interp(at, [p for p, _ in stops], colours[:, c]) for c in range(3)]).astype(np.float32)


def sunrise_sky():
    """Two decks of high cloud, lit from below by a sun at SUN_X, 62% of the way down."""
    W, H = 2560, 1500
    noise = np.random.default_rng(5)

    def field(power, stretch=1.0):
        """Tiling fractal noise with a chosen roughness."""
        n = 2048
        r = np.hypot(np.fft.fftfreq(n)[:, None] * stretch, np.fft.rfftfreq(n)[None])
        r[0, 0] = 1
        wave = np.fft.rfft2(noise.normal(0, 1, (n, n))) * r**-power
        wave[0, 0] = 0
        out = np.fft.irfft2(wave, (n, n))
        return (out / out.std()).astype(np.float32)

    rows, columns = np.mgrid[0:H, 0:W].astype(np.float32)
    up = np.clip(1 - rows / (0.68 * H), 0, 1)
    x = columns / W - SUN_X
    near = np.exp(-np.hypot(x * 0.8, (rows - 0.62 * H) / W * 1.25) / 0.23)
    cool = gradient(up, [(0, "e9c3a0"), (0.1, "e6c9ae"), (0.26, "c9cfcb"), (0.5, "93b3c6"), (0.75, "5f8db0"), (1, "3c6c99")])
    warm = gradient(up, [(0, "ffb765"), (0.1, "ffc981"), (0.26, "fbdcab"), (0.5, "c6cfc9"), (0.75, "7ba0b9"), (1, "44739c")])
    sky = cool * (1 - near[..., None]) + warm * near[..., None]
    shaded = gradient(up, [(0, "c89a86"), (0.3, "a29aa6"), (0.6, "8497ab"), (1, "6485a3")])
    bright = gradient(up, [(0, "ffc070"), (0.3, "ffd59c"), (0.6, "fbe3c6"), (1, "e6e6e2")])
    # Fewer clouds low down, and behind the name and introduction.
    calm = 1 - 0.62 * np.exp(-(((x + SUN_X - 0.2) / 0.2) ** 2) - ((up - 0.42) / 0.3) ** 2)

    fine, broad, rolls = field(1.55), field(2.1), field(1.45, 0.42)
    for texture, size, cover, soft, height, squash, amount in (
        (rolls + broad * 0.45, 620, 0.5, 1.1, 1.3, 0.8, 0.6),
        (fine * 0.7 + broad * 0.7, 260, 0.22, 1.25, 1.0, 1.0, 0.82),
    ):
        # The deck is a flat sheet overhead, so it closes up towards the horizon.
        away = height / np.maximum(np.tan(up * 0.62) + 0.02, 0.02)
        across = x * 1.5 * away
        reach = np.hypot(across, 40 - away)
        sample = lambda step: smooth(
            cover,
            cover + soft,
            map_coordinates(
                texture,
                [(away + (40 - away) / reach * step) * size * squash, (across - across / reach * step) * size],
                order=1,
                mode="wrap",
            ),
        )
        density = sample(0)
        lit = np.exp(-0.85 * (sample(0.1) + sample(0.26)))
        lit = np.clip(lit * (0.62 + 0.75 * near) + (1 - density) * 0.35, 0, 1)[..., None]
        cloud = (density * smooth(0.02, 0.16, up) * calm * amount)[..., None]
        sky = sky * (1 - cloud) + (shaded * (1 - lit) + bright * lit) * cloud
    sky = 1 - (1 - np.clip(sky, 0, 1)) * (1 - 0.34 * near[..., None] * rgb("ffd9a0"))
    out = np.clip(sky * 255 + noise.uniform(-0.6, 0.6, (H, W, 1)), 0, 255).astype(np.uint8)
    path = "src/assets/scenery/sky-day.webp"
    Image.fromarray(out).save(path, quality=84, method=6)
    print(path, W, H, os.path.getsize(path) // 1024, "KB")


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
    # The morning sea mirrors the sky: gold under the sun, cool to either side.
    near = np.exp(-np.abs(columns / W - 0.72) / 0.3)[..., None]
    day_far = AIR * (1 - near) + rgb("f3c892") * near
    day_sea = (rgb("3c5a6b") * (1 - 0.35 * near) + GOLD * 0.18 * near) * fade + day_far * (1 - fade)
    night = night_sea * np.exp(0.3 * wave)[..., None]
    day = day_sea * np.exp(0.17 * wave)[..., None]
    sea = np.clip(rows - (cam.horizon + dip) + 0.5, 0, 1)

    land = np.isfinite(depth) & (ground > 0) & (rows < cam.horizon + dip + 2)
    day_land = haze(rgb("22344a") * (0.5 + 0.8 * np.clip(light, 0, 1))[..., None], depth, day_far, 26_000, 0.94)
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
    jobs = {"night": night, "sunrise": sunrise, "contact": contact, "moon": moon, "backdrop": backdrop}
    for job in _sys.argv[1:] or jobs:
        jobs[job]()
