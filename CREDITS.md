# Credits

The map and scenery are original renderings made from open data. No game files
or game artwork are used.

| Used for | Source | Terms |
| --- | --- | --- |
| Roads, coastline, parks, railways, building heights, street backdrop | [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors | ODbL 1.0, credit shown on the map |
| Local streets, inland water | US Census Bureau, TIGER/Line 2023 | Public domain |
| Terrain in the landscapes | [Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/) (USGS 3DEP, SRTM and others) | Open, attribution |
| Moon | NASA's Scientific Visualization Studio, CGI Moon Kit (LRO) | Public domain |
| Source Serif 4, Figtree, IBM Plex Mono | Adobe, Erik Kennedy, IBM, via Fontsource | SIL Open Font License 1.1 |

`src/map/data/city.bin` and `network.json` are derived from OpenStreetMap, so
they are also available under the ODbL.

## Rebuilding

Needs Python 3 with numpy, scipy and Pillow. Run from the project root:

    python scripts/world/fetch_data.py
    python scripts/world/build_map.py
    python scripts/world/build_scenery.py

To put a project somewhere new, add its coordinates to `PLACES` in
`build_map.py`, rebuild the map, and use that name as the project's `nodeId`.
