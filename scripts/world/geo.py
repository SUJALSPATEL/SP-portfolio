"""Shared geography: the map sheet's projection, elevation and OSM loading."""
import json, math, os, sys
import numpy as np
from PIL import Image

sys.stdout.reconfigure(encoding="utf-8")
RAW = os.environ.get("GEO_RAW", "scripts/world/raw")

# The sheet: 4000 x 3000 units over Los Angeles, about 23.4 m per unit.
WEST, EAST, NORTH = -118.85, -117.8375, 34.235
WIDTH, HEIGHT = 4000, 3000
KX = WIDTH / (EAST - WEST)
KY = KX / math.cos(math.radians(33.93))
METRES = 111_320 * math.cos(math.radians(33.93)) / KX


def project(lon, lat):
    return (lon - WEST) * KX, (NORTH - lat) * KY


def unproject(x, y):
    return WEST + x / KX, NORTH - y / KY


def load(name):
    with open(f"{RAW}/osm/{name}.json", encoding="utf-8") as file:
        return json.load(file)["elements"]


def line(way):
    return [project(p["lon"], p["lat"]) for p in way["geometry"]]


class Elevation:
    """Terrarium tiles at one zoom level, sampled bilinearly in lon/lat."""

    def __init__(self, zoom):
        names = [n[:-4].split("_") for n in os.listdir(f"{RAW}/dem") if n.startswith(f"{zoom}_")]
        xs = sorted({int(n[1]) for n in names})
        ys = sorted({int(n[2]) for n in names})
        self.scale, self.x0, self.y0 = 2**zoom * 256, xs[0] * 256, ys[0] * 256
        self.data = np.zeros((len(ys) * 256, len(xs) * 256), np.float32)
        for _, x, y in names:
            tile = np.asarray(Image.open(f"{RAW}/dem/{zoom}_{x}_{y}.png").convert("RGB"), np.float32)
            r, c = (int(y) - ys[0]) * 256, (int(x) - xs[0]) * 256
            self.data[r : r + 256, c : c + 256] = tile @ np.array([256, 1, 1 / 256], np.float32) - 32768

    def at(self, lon, lat):
        from scipy.ndimage import map_coordinates

        px = (np.asarray(lon) + 180) / 360 * self.scale - self.x0
        py = (1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * self.scale - self.y0
        return map_coordinates(self.data, [py, px], order=1, mode="nearest")


def simplify(points, tolerance):
    """Douglas-Peucker, iterative."""
    if len(points) < 3:
        return list(points)
    keep = [False] * len(points)
    keep[0] = keep[-1] = True
    stack = [(0, len(points) - 1)]
    while stack:
        a, b = stack.pop()
        (ax, ay), (bx, by) = points[a], points[b]
        dx, dy = bx - ax, by - ay
        length = math.hypot(dx, dy)
        worst, index = tolerance, 0
        for i in range(a + 1, b):
            px, py = points[i][0] - ax, points[i][1] - ay
            d = abs(px * dy - py * dx) / length if length else math.hypot(px, py)
            if d > worst:
                worst, index = d, i
        if index:
            keep[index] = True
            stack += [(a, index), (index, b)]
    return [p for p, k in zip(points, keep) if k]


def clip(points, margin=30):
    """Splits a line into the runs that lie on the sheet."""
    runs, run, last = [], [], None
    for p in points:
        inside = -margin < p[0] < WIDTH + margin and -margin < p[1] < HEIGHT + margin
        if inside:
            if not run and last:
                run.append(last)
            run.append(p)
        elif run:
            run.append(p)
            runs.append(run)
            run = []
        last = p
    if len(run) > 1:
        runs.append(run)
    return runs


def join(lines):
    """Chains lines that share an end point, so strokes have no visible seams."""
    from collections import defaultdict

    key = lambda p: (round(p[0], 2), round(p[1], 2))
    ends = defaultdict(set)
    for i, l in enumerate(lines):
        ends[key(l[0])].add(i)
        ends[key(l[-1])].add(i)
    used, out = set(), []
    for i in range(len(lines)):
        if i in used:
            continue
        used.add(i)
        chain = list(lines[i])
        for _ in range(2):
            while True:
                nearby = ends[key(chain[-1])] - used
                if len(nearby) != 1:
                    break
                j = nearby.pop()
                used.add(j)
                other = lines[j]
                chain += other[1:] if key(other[0]) == key(chain[-1]) else other[::-1][1:]
            chain.reverse()
        out.append(chain)
    return out


def rings(ways):
    """Joins way fragments into closed rings (for multipolygons and coastline)."""
    closed, loose = [], []
    for chain in join(ways):
        (closed if chain[0] == chain[-1] and len(chain) > 3 else loose).append(chain)
    return closed, loose
