#!/usr/bin/env python3
"""
preprocess.py
- Reads crime shapefile (.shp/.dbf)
- Reads streetlights from a CSV or Berkeley API (optional)
- Builds an OSM road graph around the area (using osmnx)
- Computes a safety index for each edge based on nearby lights (positive)
  and nearby crimes (negative)
- Implements thresholding (DSU-style) and extracts a path when start/end
  become connected; also computes shortest path on the thresholded subgraph.
- Exports:
    - edges_with_safety.geojson  (LineString features with safety attribute)
    - safest_route.json          (path node list + coordinates)
"""

import argparse
import json
import math
import os
from collections import defaultdict
from tqdm import tqdm

import geopandas as gpd
import numpy as np
import networkx as nx
import osmnx as ox
import pandas as pd
import requests
from shapely.geometry import Point, LineString
from scipy.spatial import cKDTree

# ---------------------------
# Helper utilities
# ---------------------------
def haversine_km(lat1, lon1, lat2, lon2):
    # calculates distance in kilometers
    R = 6371.0
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi/2)**2 + math.cos(phi1)*math.cos(phi2)*math.sin(dlambda/2)**2
    return R * (2 * math.atan2(math.sqrt(a), math.sqrt(1-a)))

# DSU implementation (for union-find thresholding)
class DSU:
    def __init__(self, n):
        self.parent = list(range(n))
        self.rank = [0]*n
    def find(self, x):
        while self.parent[x] != x:
            self.parent[x] = self.parent[self.parent[x]]
            x = self.parent[x]
        return x
    def union(self, x, y):
        rx = self.find(x); ry = self.find(y)
        if rx == ry: return False
        if self.rank[rx] < self.rank[ry]:
            self.parent[rx] = ry
        else:
            self.parent[ry] = rx
            if self.rank[rx] == self.rank[ry]:
                self.rank[rx] += 1
        return True

# ---------------------------
# Main workflow
# ---------------------------
def load_crimes(shp_path):
    gdf = gpd.read_file(shp_path)

    for col in gdf.columns:
        if col.lower().startswith('priority'):
            gdf.rename(columns={col: 'Priority'}, inplace=True)
            break

    if 'Priority' in gdf.columns and gdf['Priority'].dtype == object:
        gdf['Priority'] = gdf['Priority'].astype(str).str.extract(r'(\d+)').astype(float)

    if 'Priority' not in gdf.columns:
        print("Warning: 'Priority' column not found in shapefile. Using default priority=3")
        gdf['Priority'] = 3

    gdf = gdf[['Priority', 'geometry']].dropna().copy()
    gdf['lat'] = gdf.geometry.y
    gdf['lon'] = gdf.geometry.x

    # normalize column names
    gdf = gdf.rename(columns={'Priority':'priority'})

    return gdf


def load_streetlights_from_csv(csv_path):
    df = pd.read_csv(csv_path)
    # Normalize column names
    if 'LATITUDE' in df.columns and 'LONGITUDE' in df.columns:
        df = df.rename(columns={'LATITUDE':'latitude', 'LONGITUDE':'longitude'})
    elif 'lat' in df.columns and 'lon' in df.columns:
        df = df.rename(columns={'lat':'latitude', 'lon':'longitude'})
    else:
        raise ValueError("CSV must contain latitude/longitude columns")
    df["latitude"] = df["latitude"].astype(float)
    df["longitude"] = df["longitude"].astype(float)
    df = df.dropna(subset=['latitude','longitude']).copy()
    return df

def fetch_berkeley_streetlights(app_token, page_size=1000):
    # Simple fetch: you can improve with pagination
    base = 'https://data.cityofberkeley.info/resource/dz4s-un9u.json'
    params = {'$limit': page_size}
    if app_token:
        params['$$app_token'] = app_token
    resp = requests.get(base, params=params)
    resp.raise_for_status()
    j = resp.json()
    # transform
    items = []
    for item in j:
        lat = item.get('latitude')
        lng = item.get('longitude')
        if lat and lng:
            items.append({
                'latitude': float(lat),
                'longitude': float(lng),
                'wattage': int(item.get('wattage') or 0),
                'address': item.get('address')
            })
    return pd.DataFrame(items)

def build_osm_graph(center_point, dist_meters=2000):
    # center_point is (lat, lon)
    return ox.graph_from_point(center_point, dist=dist_meters, network_type='drive')

def build_kdtrees(crimes_gdf, lights_df):
    crime_coords = np.column_stack((crimes_gdf['lat'].values, crimes_gdf['lon'].values)) if len(crimes_gdf)>0 else np.zeros((0,2))
    light_coords = np.column_stack((lights_df['latitude'].values, lights_df['longitude'].values)) if len(lights_df)>0 else np.zeros((0,2))
    crime_tree = cKDTree(crime_coords) if len(crime_coords)>0 else None
    light_tree = cKDTree(light_coords) if len(light_coords)>0 else None
    return crime_tree, light_tree

def compute_crime_penalty_at_point(lat, lon, crimes_gdf, crime_tree, radius_m=200):
    """Compute a crime penalty: higher if severe crimes close by.
       radius_m is in meters. Returns a non-negative penalty."""
    if crime_tree is None or len(crimes_gdf)==0:
        return 0.0
    # convert radius in meters to ~degrees (approx): 1 degree ~ 111km; so deg = meters / 111000
    radius_deg = radius_m / 111000.0
    idxs = crime_tree.query_ball_point([lat, lon], r=radius_deg)
    if not idxs:
        return 0.0
    total = 0.0
    for i in idxs:
        r = crimes_gdf.iloc[i]
        # severity weight: priority 1 is most severe -> high weight
        priority = float(r['priority']) if not pd.isna(r['priority']) else 3.0
        # distance
        d_km = haversine_km(lat, lon, r['lat'], r['lon'])
        # weight decreases with distance; small stable denom
        weight = (7.0 - priority) / (0.001 + d_km)  # priority 1 => (6)/(~dist)
        total += weight
    return float(total)

def count_lights_near_point(lat, lon, lights_df, light_tree, radius_m=50):
    if light_tree is None or len(lights_df)==0:
        return 0
    radius_deg = radius_m / 111000.0
    idxs = light_tree.query_ball_point([lat, lon], r=radius_deg)
    return len(idxs)

def normalize_array(arr):
    if len(arr)==0: return arr
    mn = np.min(arr); mx = np.max(arr)
    if mx == mn:
        return np.ones_like(arr) * 0.5
    return (arr - mn) / (mx - mn)

# ---------------------------
# Safety computation for graph edges
# ---------------------------
def compute_edge_safety(G, crimes_gdf, lights_df, crime_tree, light_tree,
                        weight_light=1.0, weight_crime=5.0,
                        light_radius_m=50, crime_radius_m=200):
    edges_info = []
    # Build mapping node index -> position
    nodes_pos = {}
    for n, data in G.nodes(data=True):
        nodes_pos[n] = (data.get('y'), data.get('x'))  # lat, lon

    for u, v, key, data in tqdm(G.edges(keys=True, data=True), desc="Edges"):
        # get geometry if present, else use midpoint of nodes
        if 'geometry' in data and isinstance(data['geometry'], LineString):
            line = data['geometry']
            mid = line.interpolate(0.5, normalized=True)
            mid_lat, mid_lon = mid.y, mid.x
            length_km = data.get('length', line.length / 1000.0)
        else:
            lat1, lon1 = nodes_pos[u]
            lat2, lon2 = nodes_pos[v]
            mid_lat, mid_lon = (lat1 + lat2) / 2.0, (lon1 + lon2) / 2.0
            length_km = haversine_km(lat1, lon1, lat2, lon2)

        lights_count = count_lights_near_point(mid_lat, mid_lon, lights_df, light_tree, radius_m=light_radius_m)
        crime_penalty = compute_crime_penalty_at_point(mid_lat, mid_lon, crimes_gdf, crime_tree, radius_m=crime_radius_m)

        raw_score = weight_light * lights_count - weight_crime * crime_penalty

        edges_info.append({
            'u': u, 'v': v, 'key': key,
            'mid_lat': mid_lat, 'mid_lon': mid_lon,
            'length_km': length_km,
            'lights': lights_count,
            'crime_penalty': crime_penalty,
            'raw_score': raw_score
        })

    # Normalize raw_score to 0..1 where 1 is safest
    raw = np.array([e['raw_score'] for e in edges_info], dtype=float)
    norm = normalize_array(raw)
    for i, e in enumerate(edges_info):
        e['safety'] = float(norm[i])
    return edges_info

# ---------------------------
# Find safest path by thresholding + shortest-path extraction
# ---------------------------
def find_safest_path_by_threshold(G, edges_info, start_point, end_point, nodes_pos):
    """
    1. Sort edges desc by safety.
    2. DSU-union nodes as we add edges until start and end are connected.
    3. When connected, build a subgraph with edges with safety >= threshold found and compute real shortest path on it.
    """
    # Map node to index
    node_to_index = {}
    nodes_list = list(G.nodes())
    for i, n in enumerate(nodes_list):
        node_to_index[n] = i

    # sort edges
    sorted_edges = sorted(edges_info, key=lambda e: -e['safety'])

    dsu = DSU(len(nodes_list))
    # union edges until connected
    threshold = None
    for e in sorted_edges:
        iu = node_to_index[e['u']]
        iv = node_to_index[e['v']]
        dsu.union(iu, iv)
        if dsu.find(node_to_index[start_point]) == dsu.find(node_to_index[end_point]):
            threshold = e['safety']  # safety threshold where connectivity was achieved
            break

    if threshold is None:
        # Not connected even after adding all edges
        return None, None

    # Build subgraph of edges with safety >= threshold
    H = nx.Graph()
    for e in edges_info:
        if e['safety'] + 1e-12 >= threshold:
            # add with length as numeric weight (length_km)
            H.add_edge(e['u'], e['v'], length=e['length_km'], safety=e['safety'])

    # Compute shortest path (by length) in H
    try:
        path_nodes = nx.shortest_path(H, source=start_point, target=end_point, weight='length')
    except nx.NetworkXNoPath:
        # fallback: try connectivity but no shortest path in H
        path_nodes = None

    return threshold, path_nodes

# ---------------------------
# Save outputs
# ---------------------------
def save_edges_geojson(edges_info, G, out_path='edges_with_safety.geojson'):
    features = []
    for e in edges_info:
        u, v, k = e['u'], e['v'], e['key']
        data = G.get_edge_data(u, v, k)
        geom = data.get('geometry') if data else None
        if geom is None:
            # create LineString between nodes
            lat1, lon1 = G.nodes[u]['y'], G.nodes[u]['x']
            lat2, lon2 = G.nodes[v]['y'], G.nodes[v]['x']
            geom = LineString([(lon1, lat1),(lon2, lat2)])  # (x,y)
        feature = {
            "type": "Feature",
            "geometry": json.loads(gpd.GeoSeries([geom], crs='EPSG:4326').to_json())['features'][0]['geometry'],
            "properties": {
                'u': e['u'], 'v': e['v'], 'safety': e['safety'],
                'lights': int(e['lights']), 'crime_penalty': float(e['crime_penalty']),
                'length_km': float(e['length_km'])
            }
        }
        features.append(feature)
    geo = {"type": "FeatureCollection", "features": features}
    with open(out_path, 'w') as f:
        json.dump(geo, f)
    print("Saved", out_path)

def save_route_json(path_nodes, G, out_path='safest_route.json'):
    if path_nodes is None:
        data = {'path': None}
    else:
        coords = []
        for n in path_nodes:
            coords.append({
                'node': int(n),  # cast NumPy int64 to Python int
                'lat': float(G.nodes[n]['y']),
                'lon': float(G.nodes[n]['x'])
            })
        data = {'path': coords}
    with open(out_path, 'w') as f:
        json.dump(data, f, indent=2)
    print("Saved", out_path)


# ---------------------------
# CLI
# ---------------------------
def parse_args():
    p = argparse.ArgumentParser()
    p.add_argument('--crime-shp', required=True, help='path to crime shapefile .shp')
    p.add_argument('--streetlights-csv', required=False, help='path to streetlights CSV (latitude,longitude,wattage...)')
    p.add_argument('--berkeley-token', required=False, help='Berkeley API app token (optional)')
    p.add_argument('--center-lat', required=False, type=float, help='center latitude for OSM graph (optional)')
    p.add_argument('--center-lon', required=False, type=float, help='center longitude for OSM graph (optional)')
    p.add_argument('--start-lat', required=True, type=float, help='start latitude')
    p.add_argument('--start-lon', required=True, type=float, help='start longitude')
    p.add_argument('--end-lat', required=True, type=float, help='end latitude')
    p.add_argument('--end-lon', required=True, type=float, help='end longitude')
    p.add_argument('--out-dir', default='output', help='output directory')
    p.add_argument('--dist-meters', type=int, default=2000, help='radius to build OSM graph (meters)')
    # weights
    p.add_argument('--w-light', type=float, default=1.0, help='weight for lights count')
    p.add_argument('--w-crime', type=float, default=5.0, help='weight for crime penalty')
    return p.parse_args()

def main():
    args = parse_args()
    os.makedirs(args.out_dir, exist_ok=True)

    print("Loading crimes shapefile...")
    crimes_gdf = load_crimes(args.crime_shp)
    print("Loaded crimes:", len(crimes_gdf))

    if args.streetlights_csv:
        print("Loading streetlights from CSV...")
        lights_df = load_streetlights_from_csv(args.streetlights_csv)
    elif args.berkeley_token:
        print("Fetching streetlights from Berkeley API (may be limited)...")
        lights_df = fetch_berkeley_streetlights(args.berkeley_token)
    else:
        print("No streetlights source provided: continuing with empty lights dataset (you can pass --streetlights-csv or --berkeley-token).")
        lights_df = pd.DataFrame(columns=['latitude','longitude','wattage'])

    print("Loaded streetlights:", len(lights_df))

    # determine center point
    if args.center_lat is None or args.center_lon is None:
        center_lat = (args.start_lat + args.end_lat) / 2.0
        center_lon = (args.start_lon + args.end_lon) / 2.0
    else:
        center_lat = args.center_lat; center_lon = args.center_lon

    print("Building OSM graph around center:", center_lat, center_lon)
    G = build_osm_graph((center_lat, center_lon), dist_meters=args.dist_meters)
    print("Graph nodes:", len(G.nodes()), "edges:", len(G.edges()))

    # map start and end to nearest nodes
    start_node = ox.distance.nearest_nodes(G, X=[args.start_lon], Y=[args.start_lat])[0]
    end_node = ox.distance.nearest_nodes(G, X=[args.end_lon], Y=[args.end_lat])[0]
    print("Nearest nodes:", start_node, end_node)

    crime_tree, light_tree = build_kdtrees(crimes_gdf, lights_df)

    print("Computing safety for each edge (this can take a while)...")
    edges_info = compute_edge_safety(G, crimes_gdf, lights_df, crime_tree, light_tree,
                                     weight_light=args.w_light, weight_crime=args.w_crime)

    # Save edges with safety to GeoJSON for visualization
    edges_geo_path = os.path.join(args.out_dir, 'edges_with_safety.geojson')
    save_edges_geojson(edges_info, G, out_path=edges_geo_path)

    # find safest path by DSU-thresholding
    print("Finding safest path by thresholding (DSU style) and extracting shortest path in thresholded subgraph...")
    threshold, path_nodes = find_safest_path_by_threshold(G, edges_info, start_node, end_node, None)

    if threshold is None:
        print("Could not connect start and end using edges in this graph (increase dist or change graph radius).")
    else:
        print(f"Found connectivity threshold: {threshold:.4f}")
    route_path = os.path.join(args.out_dir, 'safest_route.json')
    save_route_json(path_nodes, G, out_path=route_path)

    # also save edges_info as JSON (useful if Node wants to read)
    edges_info_path = os.path.join(args.out_dir, 'edges_info.json')
    with open(edges_info_path, 'w') as f:
        # only saving essential fields
        for e in edges_info:
            # ensure json-serializable
            e['u'] = int(e['u'])
            e['v'] = int(e['v'])
        json.dump(edges_info, f)
    print("Saved", edges_info_path)
    print("Done.")

def run_from_api(start_lat, start_lon, end_lat, end_lon,
                 crime_shp, streetlights_csv=None, berkeley_token=None, out_dir="output"):
    """Wrapper for Node backend"""
    class Args:
        pass
    args = Args()
    args.crime_shp = crime_shp
    args.streetlights_csv = streetlights_csv
    args.berkeley_token = berkeley_token
    args.start_lat = start_lat
    args.start_lon = start_lon
    args.end_lat = end_lat
    args.end_lon = end_lon
    args.center_lat = (start_lat + end_lat) / 2
    args.center_lon = (start_lon + end_lon) / 2
    args.out_dir = out_dir
    args.dist_meters = 2000
    args.w_light = 1.0
    args.w_crime = 5.0

    os.makedirs(out_dir, exist_ok=True)

    crimes_gdf = load_crimes(args.crime_shp)
    if args.streetlights_csv:
        lights_df = load_streetlights_from_csv(args.streetlights_csv)
    elif args.berkeley_token:
        lights_df = fetch_berkeley_streetlights(args.berkeley_token)
    else:
        lights_df = pd.DataFrame(columns=['latitude','longitude','wattage'])

    G = build_osm_graph((args.center_lat, args.center_lon), dist_meters=args.dist_meters)
    start_node = ox.distance.nearest_nodes(G, X=[args.start_lon], Y=[args.start_lat])[0]
    end_node = ox.distance.nearest_nodes(G, X=[args.end_lon], Y=[args.end_lat])[0]
    crime_tree, light_tree = build_kdtrees(crimes_gdf, lights_df)
    edges_info = compute_edge_safety(G, crimes_gdf, lights_df, crime_tree, light_tree,
                                     weight_light=args.w_light, weight_crime=args.w_crime)
    threshold, path_nodes = find_safest_path_by_threshold(G, edges_info, start_node, end_node, None)

    # Save & return
    route_path = os.path.join(out_dir, 'safest_route.json')
    save_route_json(path_nodes, G, out_path=route_path)
    return route_path

if __name__ == '__main__':
    main()
