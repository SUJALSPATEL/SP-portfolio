"""
Downloads the open data behind the map and scenery into scripts/world/raw
(about 200 MB, ignored by git). Finished files are kept, so it can be re-run.
"""
import concurrent.futures as pool, math, os, time, urllib.parse, urllib.request

RAW = os.environ.get("GEO_RAW", "scripts/world/raw")
AGENT = {"User-Agent": "portfolio-map-build/1.0", "Accept": "*/*"}


def get(url, path, data=None, tries=5):
    path = f"{RAW}/{path}"
    if os.path.exists(path):
        return
    for attempt in range(tries):
        try:
            body = urllib.request.urlopen(urllib.request.Request(url, data, AGENT), timeout=150).read()
            if data and b'"elements"' not in body[:3000]:
                raise OSError("unexpected Overpass reply")
            with open(path, "wb") as file:
                file.write(body)
            return print(path, len(body) // 1024, "KB", flush=True)
        except OSError as error:
            print(path, "retrying:", error, flush=True)
            time.sleep(5 * (attempt + 1))
    raise SystemExit(f"could not download {path}")


def tiles(zoom, west, east, south, north):
    n = 2**zoom
    column = lambda lon: int((lon + 180) / 360 * n)
    row = lambda lat: int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n)
    for x in range(column(west), column(east) + 1):
        for y in range(row(north), row(south) + 1):
            yield f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{zoom}/{x}/{y}.png", f"dem/{zoom}_{x}_{y}.png"


for folder in ("dem", "osm"):
    os.makedirs(f"{RAW}/{folder}", exist_ok=True)

files = [*tiles(11, -119.05, -117.6, 33.5, 34.45), *tiles(12, -118.86, -117.83, 33.6, 34.25)]
files.append(("https://svs.gsfc.nasa.gov/vis/a000000/a004700/a004720/lroc_color_poles_2k.tif", "moon_2k.tif"))
for county in ("037", "059", "111"):
    for kind, folder in (("roads", "ROADS"), ("areawater", "AREAWATER")):
        files.append((f"https://www2.census.gov/geo/tiger/TIGER2023/{folder}/tl_2023_06{county}_{kind}.zip",
                      f"{kind.replace('area', '')}{county}.zip"))
with pool.ThreadPoolExecutor(8) as workers:
    list(workers.map(lambda file: get(*file), files))

BOX = "33.59,-118.86,34.24,-117.83"
QUERIES = {
    "major": f'[bbox:{BOX}];way[highway~"^(motorway|trunk|primary|secondary|motorway_link|trunk_link)$"]',
    "tertiary": f"[bbox:{BOX}];way[highway=tertiary]",
    "green": f'[bbox:{BOX}];(way[leisure~"^(park|golf_course|nature_reserve)$"];way[landuse=cemetery];'
             'way[aeroway~"^(aerodrome|runway)$"];way[natural=beach];relation[leisure~"^(park|nature_reserve)$"];)',
    "rail": f"[bbox:{BOX}];way[railway=rail][!service]",
    "coast": "[bbox:33.5,-119.1,34.24,-117.9];way[natural=coastline]",
    "towers": '[bbox:34.035,-118.275,34.065,-118.235];(way[building][height];way[building]["building:levels"];)',
}
for name, query in QUERIES.items():
    body = urllib.parse.urlencode({"data": f"[out:json][timeout:120]{query};out body geom qt;"}).encode()
    get("https://overpass-api.de/api/interpreter", f"osm/{name}.json", body)
