"""
Builds the Work map from open data. Writes:
  src/map/data/city.bin       vector layers drawn by the map worker
  src/map/data/network.json   the road graph that routes run on
  src/assets/map/relief.webp  land colour and hill shading
Sources: OpenStreetMap (ODbL), US Census TIGER/Line, AWS Terrain Tiles.
"""
import heapq, math, struct, zipfile
from collections import defaultdict
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter
from geo import *

PLACES = {
    "start": (-118.3965, 34.0212),       # Culver City
    "skimroom": (-118.1445, 34.1458),    # Pasadena, Colorado Blvd
    "shade": (-118.2505, 34.0510),       # Downtown
    "claribb": (-118.2916, 34.1090),     # Los Feliz, below Griffith Observatory
    "openbooklm": (-118.4452, 34.0637),  # Westwood
    "lumen-ex": (-118.1890, 33.7700),    # Long Beach
    "shell-java": (-118.3290, 33.8450),  # Torrance
    "sarvam-ai": (-118.4955, 34.0125),   # Santa Monica Pier
}


def shapes(name, wanted):
    """Minimal reader for zipped TIGER shapefiles: yields (attributes, parts)."""
    archive = zipfile.ZipFile(f"{RAW}/{name}.zip")
    files = {n.rsplit(".", 1)[1]: archive.read(n) for n in archive.namelist() if n.endswith((".shp", ".dbf"))}
    dbf, shp = files["dbf"], files["shp"]
    count, head, size = struct.unpack("<IHH", dbf[4:12])
    fields, at = [], 1
    for i in range(32, head - 1, 32):
        label = dbf[i : i + 11].split(b"\0")[0].decode()
        fields.append((label, at, dbf[i + 16]))
        at += dbf[i + 16]
    offset = 100
    for row in range(count):
        length = struct.unpack(">I", shp[offset + 4 : offset + 8])[0] * 2
        body = shp[offset + 8 : offset + 8 + length]
        offset += 8 + length
        record = dbf[head + row * size : head + (row + 1) * size]
        info = {f: record[a : a + n].decode("latin-1").strip() for f, a, n in fields}
        if not wanted(info) or struct.unpack("<I", body[:4])[0] == 0:
            continue
        parts, points = struct.unpack("<II", body[36:44])
        starts = [*struct.unpack(f"<{parts}I", body[44 : 44 + 4 * parts]), points]
        xy = np.frombuffer(body, "<f8", points * 2, 44 + 4 * parts).reshape(-1, 2)
        yield info, [[project(*p) for p in xy[a:b]] for a, b in zip(starts, starts[1:])]


def area(ring):
    return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(ring, ring[1:] + ring[:1])) / 2


# --- Land -----------------------------------------------------------------
islands, coast = rings([line(w) for w in load("coast")])
coast.sort(key=len, reverse=True)
main = coast[0]
if main[0][0] > main[-1][0]:
    main = main[::-1]
print("coast", len(coast), "loose,", len(islands), "islands, main", len(main), main[0], main[-1])
land = [main + [(WIDTH + 900, main[-1][1]), (WIDTH + 900, -900), (main[0][0], -900)]]
land += [r for r in islands if abs(area(r)) > 3]

# --- Roads ----------------------------------------------------------------
major = load("major")
CLASS = {"motorway": "motorway", "trunk": "arterial", "primary": "arterial", "secondary": "secondary",
         "motorway_link": "ramp", "trunk_link": "ramp"}
layers = defaultdict(list)
for way in major:
    layers[CLASS[way["tags"]["highway"]]] += clip(line(way))
minor = load("tertiary")
for way in minor:
    layers["tertiary"] += clip(line(way))
for county in ("037", "059", "111"):
    for _, parts in shapes(f"roads{county}", lambda i: i["MTFCC"] == "S1400"):
        for part in parts:
            layers["local"] += clip(part, 0)
for way in load("rail"):
    layers["rail"] += clip(line(way))

TOLERANCE = {"motorway": 0.12, "arterial": 0.12, "secondary": 0.15, "tertiary": 0.18, "ramp": 0.15, "rail": 0.25, "local": 0.22}
for name, tolerance in TOLERANCE.items():
    joined = join(layers[name]) if name != "local" else layers[name]
    layers[name] = [s for l in joined if len(s := simplify(l, tolerance)) > 1
                    and sum(math.dist(a, b) for a, b in zip(s, s[1:])) > (2.4 if name == "local" else 0.8)]

# --- Areas ----------------------------------------------------------------
layers["land"] = [simplify(r, 0.12) for r in land]
water = []
for county in ("037", "059", "111"):
    for info, parts in shapes(f"water{county}", lambda i: i["MTFCC"] not in ("H2051", "H2053", "H2081")):
        water += [p for p in parts if abs(area(p)) > 12]
layers["water"] = [simplify(r, 0.2) for r in water if any(0 < x < WIDTH and 0 < y < HEIGHT for x, y in r)]
for item in load("green"):
    tags = item["tags"]
    kind = ("airport" if tags.get("aeroway") == "aerodrome" else "runway" if tags.get("aeroway") == "runway"
            else "beach" if tags.get("natural") == "beach" else "park")
    if item["type"] == "relation":
        closed, _ = rings([line(m) for m in item["members"] if m["type"] == "way" and m.get("role") != "inner" and "geometry" in m])
    else:
        closed = [line(item)]
    for ring in closed:
        if kind == "runway" or (abs(area(ring)) > 6 and ring[0] == ring[-1]):
            if any(0 < x < WIDTH and 0 < y < HEIGHT for x, y in ring):
                layers[kind].append(simplify(ring, 0.25))

# --- Vector file ----------------------------------------------------------
ORDER = ["land", "park", "beach", "airport", "water", "runway", "rail", "local", "tertiary", "secondary", "ramp", "arterial", "motorway"]
out = bytearray()


def varint(value):
    while value > 127:
        out.append(value & 127 | 128)
        value >>= 7
    out.append(value)


signed = lambda v: varint(v * 2 if v >= 0 else -v * 2 - 1)
for name in ORDER:
    before = len(out)
    varint(len(layers[name]))
    for points in layers[name]:
        varint(len(points))
        px = py = 0
        for x, y in points:
            qx, qy = round(x * 8), round(y * 8)
            signed(qx - px), signed(qy - py)
            px, py = qx, qy
    print(f"{name:10} {len(layers[name]):6} lines {(len(out) - before) // 1024:5} KB")
os.makedirs("src/map/data", exist_ok=True)
os.makedirs("src/assets/map", exist_ok=True)
open("src/map/data/city.bin", "wb").write(out)

# --- Relief ---------------------------------------------------------------
S = 0.75
w, h = int(WIDTH * S), int(HEIGHT * S)
gx, gy = np.meshgrid((np.arange(w) + 0.5) / S, (np.arange(h) + 0.5) / S)
lon, lat = unproject(gx, gy)
height = gaussian_filter(Elevation(12).at(lon, lat), 0.7)
cell = METRES / S
dy, dx = np.gradient(height, cell)
slope = np.hypot(dx, dy)


def shade(azimuth, altitude, exaggerate):
    a, e = math.radians(azimuth), math.radians(altitude)
    norm = np.sqrt((dx * exaggerate) ** 2 + (dy * exaggerate) ** 2 + 1)
    return (-dx * exaggerate * math.sin(a) + dy * exaggerate * math.cos(a)) / norm * math.cos(e) + math.sin(e) / norm


light = 0.65 * shade(315, 42, 2.4) + 0.35 * shade(270, 50, 2.4)
streets = Image.new("L", (w, h))
draw = ImageDraw.Draw(streets)
for l in layers["local"]:
    draw.line([(x * S, y * S) for x, y in l], fill=255, width=2)
density = gaussian_filter(np.asarray(streets, np.float32) / 255, 9)
flat = np.clip(1 - (gaussian_filter(slope, 5) - 0.05) / 0.16, 0, 1)
urban = np.clip((density - 0.05) / 0.2, 0, 1) * (0.35 + 0.65 * flat)
rgb = lambda s: np.array([int(s[i : i + 2], 16) for i in (0, 2, 4)], np.float32)
high = np.clip(height / 700, 0, 1)[..., None]
wild = rgb("7d8067") * (1 - high) + rgb("8a8871") * high
noise = gaussian_filter(np.random.default_rng(5).normal(0, 1, (h, w)), 2.2)
wild = wild * (1 + np.clip(noise * 0.12, -0.05, 0.05)[..., None] * 1.6)
colour = wild * (1 - urban[..., None]) + rgb("a7a49b") * urban[..., None]
factor = 1 + (light - math.sin(math.radians(45))) * 0.95
colour = np.clip(colour * factor[..., None], 0, 255).astype(np.uint8)
Image.fromarray(colour).save("src/assets/map/relief.webp", quality=72, method=6)
print("relief", w, h, os.path.getsize("src/assets/map/relief.webp") // 1024, "KB; peak", int(height.max()), "m")

# --- Road graph -----------------------------------------------------------
links = defaultdict(list)
position, quiet = {}, set()
SPEED = {"motorway": 105, "trunk": 60, "primary": 52, "secondary": 46, "motorway_link": 50, "trunk_link": 42, "tertiary": 32}
for way in major + minor:
    kind, tags = way["tags"]["highway"], way["tags"]
    points = line(way)
    one = tags.get("oneway")
    forward = one != "-1"
    back = one == "-1" or not (one == "yes" or kind.startswith("motorway") or tags.get("junction") == "roundabout")
    for a, b, p, q in zip(way["nodes"], way["nodes"][1:], points, points[1:]):
        position[a], position[b] = p, q
        cost = math.dist(p, q) / SPEED[kind]
        if forward:
            links[a].append((b, cost))
        if back:
            links[b].append((a, cost))
        if kind in ("primary", "secondary", "trunk", "tertiary"):
            quiet |= {a, b}


def explore(source, graph):
    best, previous, heap = {source: 0}, {}, [(0, source)]
    while heap:
        cost, node = heapq.heappop(heap)
        if cost > best[node]:
            continue
        for other, step in graph[node]:
            if cost + step < best.get(other, 1e9):
                best[other] = cost + step
                previous[other] = node
                heapq.heappush(heap, (cost + step, other))
    return best, previous


reverse = defaultdict(list)
for a, out_links in links.items():
    for b, cost in out_links:
        reverse[b].append((a, cost))
hub = min(quiet, key=lambda n: math.dist(position[n], project(*PLACES["start"])))
usable = set(explore(hub, links)[0]) & set(explore(hub, reverse)[0]) & quiet
nodes = {}
for name, at in PLACES.items():
    nodes[name] = min(usable, key=lambda n: math.dist(position[n], project(*at)))
    print(f"{name:12} {math.dist(position[nodes[name]], project(*at)) * METRES:5.0f} m from its landmark")

used = defaultdict(float)
for a in nodes.values():
    best, previous = explore(a, links)
    for b in nodes.values():
        while b != a:
            p = previous[b]
            used[(p, b)] = best[b] - best[p]
            b = p
following, preceding = defaultdict(set), defaultdict(set)
for a, b in used:
    following[a].add(b)
    preceding[b].add(a)
keep = set(nodes.values()) | {n for n in set(following) | set(preceding)
                              if len(following[n]) != 1 or len(preceding[n]) != 1}
label = {n: name for name, n in nodes.items()}
for n in keep:
    label.setdefault(n, f"j{len(label)}")
edges = []
for a in keep:
    for b in following[a]:
        cost, path = used[(a, b)], [a, b]
        while b not in keep:
            c = next(iter(following[b]))
            cost += used[(b, c)]
            path.append(c)
            b = c
        points = simplify([position[n] for n in path], 0.12)
        edges.append({"from": label[a], "to": label[b], "cost": round(cost, 3),
                      "points": [round(v, 1) for p in points for v in p]})
json.dump({"places": {name: [round(v, 1) for v in position[n]] for name, n in nodes.items()}, "edges": edges},
          open("src/map/data/network.json", "w"), separators=(",", ":"))
print("graph", len(keep), "junctions", len(edges), "edges", os.path.getsize("src/map/data/network.json") // 1024, "KB")

# --- Route shields, snapped onto the road they name -------------------------
SHIELDS = {
    "I 405": [(-118.47, 34.13), (-118.375, 33.93), (-118.24, 33.83)],
    "I 10": [(-118.42, 34.03), (-118.31, 34.037), (-118.12, 34.07)],
    "US 101": [(-118.55, 34.17), (-118.36, 34.13), (-118.30, 34.09)],
    "I 110": [(-118.28, 33.97), (-118.285, 33.83)],
    "I 5": [(-118.29, 34.15), (-118.15, 34.0)],
    "I 105": [(-118.32, 33.925), (-118.17, 33.91)],
    "I 710": [(-118.175, 33.95), (-118.205, 33.81)],
    "I 605": [(-118.105, 33.90)],
    "CA 1": [(-118.62, 34.04), (-118.39, 33.87)],
    "CA 91": [(-118.18, 33.875)],
    "CA 134": [(-118.23, 34.153)],
    "CA 2": [(-118.23, 34.12)],
    "CA 60": [(-118.13, 34.035)],
}
points_by_ref = defaultdict(list)
for way in major:
    if not way["tags"]["highway"].endswith("_link"):
        for ref in way["tags"].get("ref", "").split(";"):
            points_by_ref[ref.strip()] += line(way)
shields = []
for ref, spots in SHIELDS.items():
    for spot in spots:
        at = min(points_by_ref[ref], key=lambda p: math.dist(p, project(*spot)))
        assert math.dist(at, project(*spot)) < 90, (ref, spot)
        shields.append([ref.split()[1], round(at[0], 1), round(at[1], 1)])
json.dump(shields, open("src/map/data/shields.json", "w"))
