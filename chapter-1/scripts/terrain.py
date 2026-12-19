"""Build the offline Lion's Head atlas. Run from chapter-1, not during npm install.
pip install numpy scipy pyproj rasterio shapely pillow requests
"""
import gzip
import json
import tempfile
import xml.etree.ElementTree as ET
from pathlib import Path

import numpy as np
import pyproj
import rasterio
import requests
from PIL import Image, ImageDraw
from rasterio.windows import Window
from scipy import ndimage as ndi
from shapely.geometry import LineString, Polygon, MultiPoint, box, mapping, shape
from shapely import STRtree, affinity

ROOT = Path(__file__).resolve().parents[1] / 'public/geo'
CACHE = Path(tempfile.gettempdir()) / 'kd-geo'
CACHE.mkdir(exist_ok=True)
COG = ('https://canelevation-dem.s3.ca-central-1.amazonaws.com/hrdem-lidar/'
       'ON-ON_Bruce_Peninsula_UTM17_2023-1m-{}.tif')
EXTENT = '-81.2691,44.9809,-81.2055,45.0171'
LAKE = 176.15
BUILDINGS = ('https://minedbuildings.z5.web.core.windows.net/global-buildings/'
             '2026-02-03/global-buildings.geojsonl/RegionName=Canada/quadkey=030223100/'
             'part-00087-4feead82-d499-422b-94cb-c036c212127a.c000.csv.gz')


def grid(name, step=2, bounds=(-1500, -3000, 3500, 1000)):
    """Read only the needed ranges of the multi-GB GeoTIFFs and reproject to local metres."""
    cache = CACHE / f'bruce-{name}-{step}.npy'
    if cache.exists():
        return np.load(cache)
    x0, z0, x1, z1 = bounds
    tr = pyproj.Transformer.from_crs(4326, 3979, always_xy=True)
    x = np.arange(x0, x1 + 1, step)
    z = np.arange(z0, z1 + 1, step)
    lon, lat = np.meshgrid(x / 78850 - 81.25, 44.99 - z / 111132)
    east, north = tr.transform(lon, lat)
    factor = max(1, step // 2)
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', GDAL_HTTP_MAX_RETRY='3'):
        with rasterio.open('/vsicurl/' + COG.format(name)) as src:
            col, row = ~src.transform * (east, north)
            a, b = int(col.min()) - factor, int(row.min()) - factor
            w = int((col.max() - a) / factor) + 3
            h = int((row.max() - b) / factor) + 3
            data = src.read(1, window=Window(a, b, w * factor, h * factor), out_shape=(h, w))
    data[data < 100] = LAKE - 2
    samples = ndi.map_coordinates(data, [(row-b)/factor-.5, (col-a)/factor-.5], order=1)
    np.save(cache, samples)
    return samples


def local(polygon):
    return affinity.scale(affinity.translate(polygon, 81.25, -44.99), 78850, -111132, origin=(0, 0))


def buildings(features, bounds):
    """Union open footprints, preferring surveyed OSM geometry in overlaps.
    Detect additional broad, planar roof surfaces in the 1m cloud rasters.
    Only geometry, roof estimates and source are exported, not address records.
    """
    path = CACHE / 'bruce-ms.gz'
    if not path.exists():
        response = requests.get(BUILDINGS, timeout=90)
        response.raise_for_status()
        path.write_bytes(response.content)
    models = [f for f in features if f['properties']['kind'] == 'building']
    polygons = [local(shape(f['geometry'])) for f in models]
    index = STRtree(polygons)
    with gzip.open(path) as rows:
        for row in rows:
            poly = shape(json.loads(row)['geometry'])
            if not bounds.contains(poly) or not poly.is_valid:
                continue
            p = local(poly)
            if any(p.intersection(polygons[i]).area > .2*min(p.area, polygons[i].area)
                   for i in index.query(p)):
                continue
            polygons.append(p)
            models.append(dict(type='Feature', properties={'kind': 'building', 'source': 'Microsoft'}))
    ground = grid('dtm', 1)
    surface = grid('dsm', 1)
    height = surface - ground
    # A roof has relatively straight slopes and a small second derivative.
    # Reject cliffs, vehicles, small specks, and fragmented crowns in the forest.
    smooth = (abs(ndi.laplace(surface)) < .53) & (height > 2.1) & (height < 13)
    roofs = ndi.binary_closing(ndi.binary_opening(smooth, structure=np.ones((2, 2))), iterations=2)
    regions, _ = ndi.label(roofs)
    index = STRtree(polygons)
    roads = STRtree([local(shape(f['geometry'])) for f in features if f['properties']['kind'] == 'street'])
    for i, (rows, cols) in enumerate(ndi.find_objects(regions), 1):
        pixel_z, pixel_x = np.where(regions[rows, cols] == i)
        if len(pixel_x) < 15:
            continue
        points = MultiPoint(np.column_stack((pixel_x + cols.start - 1500, pixel_z + rows.start - 3000)))
        rect = points.minimum_rotated_rectangle
        if rect.area < 7 or len(pixel_x) < .64*rect.area or rect.area > 1800:
            continue
        p = rect.buffer(1.18, join_style=2)
        dist = roads.geometries[roads.nearest(p)].distance(p)
        if dist < 3.5 or dist > 95 or index.query(p.buffer(.6), predicate='intersects').size:
            continue
        # A shed should have an abrupt edge above lower surrounding ground,
        # not be a small piece of a continuous tree canopy or a parked boat.
        ring = p.buffer(1.5).exterior
        xy = [ring.interpolate(t / 32, normalized=True).coords[0] for t in range(32)]
        around = height[tuple(np.clip(np.rint(np.array(xy)[:, ::-1] + [3000, 1500]).astype(int),
                                      [0, 0], [4000, 5000]).T)]
        h = height[pixel_z + rows.start, pixel_x + cols.start]
        if np.median(h) < 2.45 or np.median(h) > 10 or np.mean(around < 1.7) < .46:
            continue
        if np.std(h) > 1.35 or np.min(ground[rows, cols]) < LAKE + .42:
            continue
        polygons.append(p)
        models.append(dict(type='Feature', properties={'kind': 'building', 'source': 'LiDAR estimate'}))
    for model, p in zip(models, polygons):
        props = model['properties']
        props.setdefault('source', 'OpenStreetMap')
        lonlat = affinity.translate(affinity.scale(p, 1/78850, -1/111132, origin=(0, 0)), -81.25, 44.99)
        coords = [[round(x, 7), round(y, 7)] for x, y in lonlat.exterior.coords]
        model['geometry'] = dict(type='Polygon', coordinates=[coords])
        x0, z0, x1, z1 = p.bounds
        mask = Image.new('1', (int(x1-x0)+2, int(z1-z0)+2))
        ImageDraw.Draw(mask).polygon([(x-x0, z-z0) for x, z in p.exterior.coords], 1)
        z, x = np.where(mask)
        values = height[(z+round(z0)+3000).clip(0, 4000), (x+round(x0)+1500).clip(0, 5000)]
        values = values[(values > 1.8) & (values < 15)]
        if len(values) > 5:
            props['height'] = round(float(np.percentile(values, 72)), 1)
        if props['source'] != 'OpenStreetMap':
            features.append(model)
    print(f'{len(models)} building outlines')


def vectors():
    path = CACHE / 'lions.osm'
    if not path.exists():
        response = requests.get('https://api.openstreetmap.org/api/0.6/map?bbox=' + EXTENT, timeout=90)
        response.raise_for_status()
        path.write_bytes(response.content)
    osm = ET.parse(path)
    points = {n.get('id'): (float(n.get('lon')), float(n.get('lat'))) for n in osm.iter('node')}
    features = []
    bounds = box(*map(float, EXTENT.split(',')))
    for way in osm.iter('way'):
        tags = {t.get('k'): t.get('v') for t in way.findall('tag')}
        road = tags.get('highway')
        if tags.get('amenity') == 'parking' or tags.get('parking'):
            kind = 'parking'
        elif road:
            kind = 'trail' if road in ['path', 'footway', 'steps', 'track'] else 'street'
        elif tags.get('man_made') in ['pier', 'breakwater']:
            kind = 'pier'
        elif 'building' in tags:
            kind = 'building'
        elif tags.get('natural') == 'beach':
            kind = 'beach'
        else:
            continue
        coords = [points[n.get('ref')] for n in way.findall('nd') if n.get('ref') in points]
        if len(coords) < (3 if kind in ['beach', 'building', 'parking'] else 2):
            continue
        shape = Polygon if kind in ['beach', 'building', 'parking'] else LineString
        geom = shape(coords).intersection(bounds)
        for part in getattr(geom, 'geoms', [geom]):
            if part.is_empty or not isinstance(part, shape):
                continue
            # Keep driveway / parking-aisle tags so the street mesh can widen them.
            road_class = tags.get('service') or road or tags.get('man_made') or tags.get('parking') or ''
            props = {'kind': kind, 'name': tags.get('name', ''), 'class': road_class}
            if tags.get('surface'):
                props['surface'] = tags['surface']
            features.append(dict(type='Feature', properties=props, geometry=mapping(part)))
    buildings(features, bounds)
    collection = dict(type='FeatureCollection', name="Lion's Head", features=features,
                      note='ODbL 1.0 · © OpenStreetMap contributors · Microsoft Global ML Building Footprints · Contains information licensed under the Open Government Licence – Canada (Natural Resources Canada)')
    (ROOT / 'lions-head.json').write_text(json.dumps(collection, separators=(',', ':')) + '\n')
    # Vector surface classifications, 1.25 metres per pixel.
    mask = Image.new("RGB", (4000, 3200))
    draw = ImageDraw.Draw(mask)
    for feature in features:
        props = feature['properties']
        kind = props['kind']
        coords = feature['geometry']['coordinates']
        polygon = feature['geometry']['type'] == 'Polygon'
        pixels = [(((lon+81.25)*78850+1500)*.8, ((44.99-lat)*111132+3000)*.8)
                  for lon, lat in (coords[0] if polygon else coords)]
        if polygon:
            if kind == 'parking':
                # Red channel paints asphalt in the terrain shader; a little green
                # marks painted stall fields so the ground can lighten the lines.
                draw.polygon(pixels, (210, 48, 0))
            else:
                draw.polygon(pixels, (0, 0, 255 if kind == 'building' else 110))
        elif kind == 'street':
            width = (
                3 if props['class'] == 'driveway' else
                4 if props['class'] in ('service', 'parking_aisle', 'alley') else
                8 if props['name'] == 'Main Street' else 6
            )
            draw.line(pixels, (255, 0, 0), width, joint='curve')
        elif kind == 'trail':
            draw.line(pixels, (0, 255, 0), 2, joint='curve')
    mask.save(ROOT / 'routes.png')


def render():
    vectors()
    # Keep the terrain and canopy rasters independent of the OSM extract.
    ground = grid('dtm')
    surface = grid('dsm')
    far = grid('dtm', 32, (-8192, -12288, 8192, 4096))
    Image.fromarray(np.clip(far - 155, 0, 255).astype('uint8')).save(ROOT / 'horizon.png')
    water = ground < LAKE
    height = np.rint((np.where(water, LAKE - 2, ground) - 170) * 10).astype('uint16')
    canopy = np.clip(ndi.maximum_filter(surface-ground, 3), 0, 32)
    canopy[water] = 0
    Image.fromarray(np.dstack((height >> 8, height & 255, canopy)).astype('uint8')).save(ROOT / 'terrain.png')
    # Shaded relief, depth tint by distance from land (not bathymetry).
    distance = ndi.distance_transform_edt(water) * 2
    Image.fromarray(np.clip(distance, 0, 255).astype('uint8')).resize((1250, 1000)).save(ROOT / 'shore.png')
    dx, dy = np.gradient(ndi.gaussian_filter(ground, 2), 2)
    sun = np.clip((dx + dy + .8) / np.sqrt(1 + dx*dx + dy*dy), -.6, 1.3)
    shade = (.72 + .34*sun - .07*(canopy > 4) - .075*((ground % 10) < .58))
    relief = np.zeros((*ground.shape, 3), dtype=np.uint8)
    for channel, (inland, shore, deep) in enumerate(zip([154, 171, 125], [107, 187, 181], [23, 73, 88])):
        land = shade * (inland + (ground - 200)*.22)
        sea = deep + (shore-deep)*np.exp(-distance/102)
        relief[:, :, channel] = np.clip(np.where(water, sea, land), 0, 255)
    Image.fromarray(relief).quantize(128, dither=Image.Dither.NONE).save(ROOT / 'relief.png')


if __name__ == '__main__':
    render()
