# Lion's Head world data

The 3D world and the atlas use the same local coordinates: `x` is metres east of 81.25° W, `z` is metres south of 44.99° N. The local approximation uses 78,850 metres per longitude degree and 111,132 per latitude degree. Elevations are in metres, with the game lake surface at 176.15 m. The atlas links out to Google Maps by coordinate; no Google map tiles, panoramas, buildings or elevation data are bundled.

## Sources and reuse

- **Natural Resources Canada.** Contains information licensed under the [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada). [Bruce Peninsula 2023 high-resolution LiDAR](https://datacube.services.geo.ca/api/collections/hrdem-lidar/items/ON-ON_Bruce_Peninsula_UTM17_2023-1m), 1 m digital terrain and surface models. The generator reprojects the source data, samples the 5 × 4 km core at 2 m, and samples the distant terrain at 32 m. `terrain.png` encodes ground elevation and canopy height; `horizon.png`, `relief.png` and `shore.png` supply distant relief, shaded map and shoreline distance. The water colour is an effect, not bathymetry.
- **[© OpenStreetMap contributors](https://www.openstreetmap.org/copyright)** for roads, paths, piers, beaches and 53 building outlines. **[Microsoft Global ML Building Footprints](https://github.com/microsoft/GlobalMLBuildingFootprints)** for 410 additional outlines from the February 2026 Canada extract, quadkey `030223100`. Both sources are under the [Open Database Licence 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The combined, modified database is distributed under that licence as [lions-head.json](public/geo/lions-head.json). The game also uses its rasterized surface mask, `routes.png`.
- **[Poly Haven](https://polyhaven.com/license)**, CC0: [Rock Face 03](https://polyhaven.com/a/rock_face_03), [Rocky Trail](https://polyhaven.com/a/rocky_trail), [Forest Ground 04](https://polyhaven.com/a/forest_ground_04) and [Aerial Grass Rock](https://polyhaven.com/a/aerial_grass_rock). The local WebP textures use the 1K diffuse maps.

## Interpretation

The combined database includes another 82 candidate roofs estimated from the difference between the LiDAR surface and bare ground. Each building has a `source` field. Footprints can be missing, merged, out of date or misclassified. Heights are estimates; wall finishes, windows, roofs, street furniture, vegetation and vehicles are modeled, not surveyed. The cottage, café and vault are fictional. Small areas are levelled for gameplay, with safe walking approaches at the cave and lookout. Do not use the game for real-world navigation or property boundaries.

## Rebuilding the data

The checked-in files in `public/geo` are sufficient to run the game. To refresh the survey and vector extract, use Python 3 in a virtual environment from `chapter-1`:

```sh
python -m pip install numpy scipy pillow requests rasterio pyproj 'shapely>=2'
python scripts/terrain.py
```

The generator reads remote GeoTIFF ranges, a Microsoft extract and a bounded OSM extract. It caches inputs under `kd-geo` in the system temporary directory. Use a fresh temporary directory for an updated extract. Live sources can change. Review the generated geometry and rerun `/tests/walk.html` in the development server after changing the map. The script does not replace the WebP materials.
