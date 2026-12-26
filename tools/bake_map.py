#!/usr/bin/env python3
"""Bakes the campaign map: province outlines, road courses and the painted ground in three seasons.

    pip install numpy scipy scikit-image pillow
    python3 tools/bake_map.py CACHE_DIR [geo|paint|all]

Reads js/data/places.js (through node) and writes js/data/geo.js and assets/*.webp.
CACHE_DIR keeps the downloaded terrain tiles and Natural Earth files between runs.
The game itself never runs this: it is only needed after changing places or the look of the ground."""
import sys, os, json, math, heapq, subprocess, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as ndi
from skimage.graph import route_through_array

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.abspath(sys.argv[1]); WHAT = sys.argv[2] if len(sys.argv) > 2 else 'all'
os.makedirs(CACHE, exist_ok=True)
NE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/'
DEM = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/%d/%d/%d.png'

# ---------- projection: Lambert conformal conic, kilometres (same formulas in js/rules/map.js) ----------
R = 6371.0; RAD = math.pi / 180
class Proj:
    def __init__(s, lon0, lat0, p1, p2):
        t = lambda a: np.tan(np.pi / 4 + np.asarray(a) * RAD / 2); s.t = t
        s.n = math.log(math.cos(p1*RAD) / math.cos(p2*RAD)) / math.log(t(p2) / t(p1))
        s.F = math.cos(p1*RAD) * t(p1) ** s.n / s.n; s.r0 = R * s.F / t(lat0) ** s.n; s.lon0 = lon0
    def fwd(s, lon, lat):
        r = R * s.F / s.t(lat) ** s.n; th = s.n * (np.asarray(lon) - s.lon0) * RAD
        return r * np.sin(th), -(s.r0 - r * np.cos(th))          # y grows southward
    def inv(s, x, y):
        yy = s.r0 + np.asarray(y); r = np.hypot(x, yy); th = np.arctan2(x, yy)
        return s.lon0 + th / s.n / RAD, (2 * np.arctan((R * s.F / r) ** (1 / s.n)) - np.pi / 2) / RAD

MAIN = dict(p=Proj(14.2, 51.0, 49.0, 53.0), x0=-430, y0=-410, w=860, h=765, z=9)
EAST = dict(p=Proj(21.2, 54.7, 54.0, 55.5), x0=-115, y0=-120, w=230, h=200, z=8)

# the ground of the June 1757 episode, painted closer; same projection, so places fall where the main map puts them
JUNE = dict(p=MAIN['p'], x0=-6, y0=72, w=118, h=84, z=11)

def fetch(url, path):
    if not os.path.exists(path):
        for k in range(4):
            try:
                d = urllib.request.urlopen(url, timeout=60).read(); open(path, 'wb').write(d); break
            except Exception:
                if k == 3: raise
    return path

def ne(name): return json.load(open(fetch(NE + name + '.geojson', os.path.join(CACHE, name + '.json'))))['features']

def dem(v, ppk):
    """Elevation in metres on the map grid, ppk pixels per kilometre."""
    W, H = int(v['w'] * ppk), int(v['h'] * ppk); z = v['z']; N = 2 ** z * 256
    X, Y = np.meshgrid(v['x0'] + (np.arange(W) + .5) / ppk, v['y0'] + (np.arange(H) + .5) / ppk)
    lon, lat = v['p'].inv(X, Y)
    px = (lon + 180) / 360 * N; s = np.sin(lat * RAD); py = (0.5 - np.log((1 + s) / (1 - s)) / (4 * np.pi)) * N
    tx0, tx1, ty0, ty1 = int(px.min() // 256), int(px.max() // 256), int(py.min() // 256), int(py.max() // 256)
    jobs = [(x, y) for x in range(tx0, tx1 + 1) for y in range(ty0, ty1 + 1)]
    with ThreadPoolExecutor(16) as ex:
        list(ex.map(lambda t: fetch(DEM % (z, *t), f'{CACHE}/dem_{z}_{t[0]}_{t[1]}.png'), jobs))
    big = np.zeros(((ty1 - ty0 + 1) * 256, (tx1 - tx0 + 1) * 256), np.float32)
    for x, y in jobs:
        a = np.asarray(Image.open(f'{CACHE}/dem_{z}_{x}_{y}.png').convert('RGB')).astype(np.float32)
        big[(y-ty0)*256:(y-ty0+1)*256, (x-tx0)*256:(x-tx0+1)*256] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
    return ndi.map_coordinates(big, [py - ty0 * 256 - .5, px - tx0 * 256 - .5], order=1, mode='nearest')

def rings(geom):
    if geom['type'] == 'Polygon': return [geom['coordinates']]
    if geom['type'] == 'MultiPolygon': return geom['coordinates']
    return []
def lines(geom):
    if not geom: return []
    if geom['type'] == 'LineString': return [geom['coordinates']]
    if geom['type'] == 'MultiLineString': return geom['coordinates']
    return []
def topx(v, pts, ppk):
    a = np.asarray(pts, float)[:, :2]; x, y = v['p'].fwd(a[:, 0], a[:, 1])
    return np.stack([(x - v['x0']) * ppk, (y - v['y0']) * ppk], 1)
def mask(v, feats, ppk, pad=6):
    W, H = int(v['w'] * ppk), int(v['h'] * ppk); im = Image.new('L', (W, H)); d = ImageDraw.Draw(im)
    for f in feats:
        for poly in rings(f['geometry']):
            a = np.asarray(poly[0])[:, :2]
            if a[:, 0].max() < 4 or a[:, 0].min() > 60 or a[:, 1].max() < 44 or a[:, 1].min() > 62: continue
            for i, r in enumerate(poly):
                a = np.clip(np.asarray(r, float)[:, :2], [-20, 38], [60, 66])
                q = topx(v, a, ppk); d.polygon([tuple(p) for p in q], fill=0 if i else 255)
    return np.asarray(im) > 127
_riv = None
def rivers(v):
    global _riv
    if _riv is None: _riv = ne('ne_10m_rivers_lake_centerlines') + ne('ne_10m_rivers_europe')
    out = []
    for f in _riv:
        pr = f['properties']; 
        if 'anal' in str(pr.get('name')) or 'anal' in str(pr.get('featurecla')) : continue
        for l in lines(f['geometry']):
            q = topx(v, l, 1)
            if (q[:, 0].max() < -10) or (q[:, 0].min() > v['w'] + 10) or (q[:, 1].max() < -10) or (q[:, 1].min() > v['h'] + 10): continue
            out.append((float(pr.get('scalerank') or 9), str(pr.get('name')), q))
    return out

PLACES = json.loads(subprocess.check_output(['node', '-e', "require('./js/data/places.js');console.log(JSON.stringify(FRD.places))"], cwd=ROOT))

# ---------- extra points that pull the province outlines toward their 1757 shape ----------
EXTRA = {
 'brandenburg': [(11.86,53.07),(12.49,53.16),(12.34,52.61),(12.55,52.41),(14.25,52.17),(13.5,53.12),(14.28,53.06),(11.5,53.09),(13.35,52.15)],
 'magdeburg': [(11.15,52.85),(11.4,52.53),(12.24,51.83),(11.97,51.75),(11.74,51.79),(12.2,52.25)],
 'halberstadt': [(11.46,51.76),(10.79,51.83),(11.4,51.58)],
 'pomerania': [(16.18,54.19),(17.03,54.46),(16.7,53.71),(17.75,54.54),(13.03,53.9),(13.93,53.87),(13.26,53.72),(13.99,53.51),(14.25,53.91),(15.4,53.75),(14.9,54.0)],
 'neumark': [(15.62,52.08),(15.53,52.22),(15.78,52.87),(15.39,53.17),(15.8,53.53),(14.9,52.9),(15.1,52.35)],
 'glogau': [(15.5,51.93),(16.52,51.66),(15.59,51.11),(16.19,51.05)],
 'breslau': [(17.72,51.08),(17.28,51.53),(17.7,51.3),(17.07,50.78),(17.06,51.31),(16.64,51.38),(17.38,51.21)],
 'schweidnitz': [(15.75,50.8),(16.65,50.72),(16.81,50.59),(16.28,50.77)],
 'neisse': [(18.21,50.97),(18.42,50.9),(18.86,50.44),(18.92,50.35),(18.95,49.98),(17.82,50.2),(18.66,50.29),(18.5,50.6)],
 'glatz': [(16.65,50.3),(16.5,50.58),(16.67,50.15),(16.88,50.36),(16.4,50.4)],
 'leipzig': [(12.72,51.23),(12.34,51.52),(11.6,51.38),(12.74,51.37)],
 'wittenberg': [(13.24,51.69),(12.59,52.14),(13.08,51.99),(12.45,51.66)],
 'dresden': [(14.05,50.92),(13.3,51.31),(13.12,51.12),(14.07,51.05)],
 'erzgebirge': [(12.49,50.72),(13.0,50.58),(13.3,50.72),(12.35,50.42),(12.95,51.0)],
 'upperlusatia': [(14.1,51.27),(14.24,51.44),(14.72,51.48),(15.28,51.12),(14.55,51.02)],
 'lowerlusatia': [(13.71,51.85),(14.38,51.6),(15.14,51.72),(14.64,51.74),(14.33,51.76),(13.6,51.63),(14.4,52.0)],
 'thuringia': [(10.79,51.5),(10.45,51.21),(10.32,50.97),(11.36,50.65),(10.42,50.57),(12.08,50.88),(12.43,50.99),(11.59,50.93),(11.1,51.3)],
 'leitmeritz': [(14.53,50.97),(15.08,50.92),(14.54,50.69),(13.55,50.33),(13.83,50.64),(14.2,50.78)],
 'prague': [(14.07,49.96),(14.09,50.23),(14.47,50.35),(14.69,49.78),(13.73,50.1),(14.86,50.07),(14.0,49.69)],
 'kolin': [(15.67,49.72),(15.4,50.15),(15.27,49.75),(15.77,50.04)],
 'koniggratz': [(15.6,50.63),(15.35,50.44),(16.27,50.16),(16.6,50.08),(16.55,49.93),(16.33,50.58),(16.27,49.72)],
 'eger': [(13.29,49.4),(12.63,49.8),(12.93,49.44),(12.92,50.36),(13.0,50.0),(13.6,49.5)],
 'tabor': [(14.15,49.31),(14.0,49.01),(14.32,48.81),(15.0,49.14),(15.22,49.43),(14.77,48.95),(13.6,49.15),(14.4,49.6)],
 'moravia': [(15.33,49.0),(15.88,49.22),(16.66,49.76),(17.13,48.85),(16.97,49.97),(17.46,49.99),(17.7,50.09),(17.2,50.23),(18.55,49.72),(18.01,49.59),(17.39,49.3),(17.46,49.03),(17.65,49.03),(17.99,49.34),(16.5,48.8),(16.6,49.5)],
 'austria': [(15.6,48.41),(15.63,48.2),(16.24,47.81),(15.17,48.6),(16.57,48.57),(16.88,48.35),(15.09,47.96),(15.1,48.85),(15.8,47.9)],
 'swedpom': [(13.38,54.1),(13.74,54.07),(13.43,54.42),(13.1,53.98),(12.75,54.28),(13.1,54.12),(13.6,54.5)],
 '-': [(10.52,52.27),(9.73,52.37),(9.93,51.53),(10.41,53.25),(10.56,52.97),(10.07,52.62),(10.34,51.81),(9.99,53.55),(10.96,50.26),(9.49,51.31),(9.68,50.55),(10.9,49.9),(11.32,50.24),(11.58,49.95),(11.92,50.32),(11.08,49.45),(9.95,49.8),(12.1,49.02),(11.86,49.44),(12.66,49.22),(13.43,48.57),(13.1,48.9),(14.29,48.31),(14.5,48.51),(14.42,48.04),(11.42,48.76),
   (17.11,48.14),(17.59,48.37),(18.04,48.89),(18.74,49.22),(16.59,47.68),(17.6,47.7),(15.45,47.3),(19.0,49.0),(17.4,48.75),
   (16.32,51.81),(16.57,51.84),(16.9,51.64),(17.44,51.7),(17.99,51.28),(18.57,51.22),(19.12,50.8),(19.13,50.32),(19.22,50.03),(15.62,52.44),(16.92,52.41),(15.95,52.6),(16.46,53.27),(17.56,53.7),(18.1,51.76),(18.6,54.35),(18.0,53.12),(19.0,52.2),(19.9,50.06),(16.05,52.95),(16.5,52.9),(17.9,54.1),(18.8,51.7),(20.5,51.5),(19.05,49.8),(16.0,52.1),
   (11.4,53.63),(12.14,54.09),(12.18,53.8),(13.06,53.36),(13.26,53.56),(12.68,53.52),(11.85,53.43),(12.77,53.74),(12.5,53.95),(11.2,53.4),(10.7,53.87),(12.45,54.25)],
}

def grow(v):
    """Every square kilometre goes to the province it is easiest to reach: ridges, big rivers and the old Bohemian border are hard to cross."""
    W, H = v['w'], v['h']; h = dem(v, 1); h = ndi.gaussian_filter(h, 1)
    land = mask(v, ne('ne_10m_land'), 1)
    cz = mask(v, [f for f in ne('ne_10m_admin_0_countries') if f['properties'].get('ADM0_A3') == 'CZE'], 1)
    cost = 1 + np.hypot(*np.gradient(h)) / 14 + np.clip(h - 500, 0, 900) / 160
    im = Image.new('L', (W, H)); d = ImageDraw.Draw(im)
    for rank, name, q in rivers(v):
        if rank <= 7: d.line([tuple(p) for p in q], fill=255, width=1)
    cost += (np.asarray(im) > 0) * 5.0
    cost = np.where(land, cost, 60)
    ids = list(PLACES['provinces']); lab = np.full((H, W), -1, int); dist = np.full((H, W), 1e18); heap = []
    def seed(lon, lat, k):
        x, y = v['p'].fwd(lon, lat); i, j = int(y - v['y0']), int(x - v['x0'])
        i = min(max(i, 0), H - 1); j = min(max(j, 0), W - 1); dist[i, j] = 0; lab[i, j] = k; heapq.heappush(heap, (0, i, j, k))
    for t in PLACES['towns'].values(): seed(t['lon'], t['lat'], ids.index(t['prov']) + 1)
    for key, pts in EXTRA.items():
        for p in pts: seed(*p, 0 if key == '-' else ids.index(key) + 1)
    C = cost.tolist(); Z = cz.tolist(); D = dist.tolist(); L = lab.tolist(); nb = [(0,1,1),(1,0,1),(0,-1,1),(-1,0,1),(1,1,1.414),(1,-1,1.414),(-1,1,1.414),(-1,-1,1.414)]
    while heap:
        c, i, j, k = heapq.heappop(heap)
        if c > D[i][j]: continue
        for di, dj, s in nb:
            a, b = i + di, j + dj
            if 0 <= a < H and 0 <= b < W:
                n = c + s * (C[i][j] + C[a][b]) / 2 + (300 if Z[i][j] != Z[a][b] else 0)
                if n < D[a][b]: D[a][b] = n; L[a][b] = k; heapq.heappush(heap, (n, a, b, k))
    lab = np.array(L)
    # majority smoothing, then drop crumbs
    for _ in range(3):
        best = np.stack([ndi.uniform_filter((lab == k).astype(np.float32), 5) for k in range(len(ids) + 1)]); lab = best.argmax(0)
    lab = np.where(land, lab, 0)
    for k in range(1, len(ids) + 1):
        cc, n = ndi.label(lab == k); sz = ndi.sum(lab == k, cc, range(1, n + 1))
        for q in range(n):
            if sz[q] < (60 if ids[k-1] != 'swedpom' else 25): 
                m = cc == q + 1; ring = ndi.binary_dilation(m, iterations=1) & ~m; vals = lab[ring]; lab[m] = np.bincount(vals).argmax() if len(vals) else 0
    return lab, ids, h, land

def arcs(lab):
    """Shared borders as chains between the corners where three lands meet, so neighbours always fit together."""
    H, W = lab.shape; P = np.pad(lab, 1, constant_values=0); nbr = {}
    def add(a, b, l, r): nbr.setdefault(a, []).append((b, l, r)); nbr.setdefault(b, []).append((a, r, l))
    ys, xs = np.nonzero(P[1:-1, :-1] != P[1:-1, 1:])
    for y, x in zip(ys, xs): add((x, y), (x, y + 1), P[y + 1, x + 1], P[y + 1, x])
    ys, xs = np.nonzero(P[:-1, 1:-1] != P[1:, 1:-1])
    for y, x in zip(ys, xs): add((x, y), (x + 1, y), P[y, x + 1], P[y + 1, x + 1])
    used = set(); out = []
    def walk(a, b, l, r):
        pts = [a, b]; used.add((a, b)); used.add((b, a))
        while len(nbr[pts[-1]]) == 2 and pts[-1] != pts[0]:
            nx = [e for e in nbr[pts[-1]] if e[0] != pts[-2]]
            if not nx or (pts[-1], nx[0][0]) in used: break
            used.add((pts[-1], nx[0][0])); used.add((nx[0][0], pts[-1])); pts.append(nx[0][0])
        out.append((pts, int(l), int(r)))
    for a in [n for n in nbr if len(nbr[n]) != 2]:
        for b, l, r in nbr[a]:
            if (a, b) not in used: walk(a, b, l, r)
    for a in list(nbr):
        for b, l, r in nbr[a]:
            if (a, b) not in used: walk(a, b, l, r)
    return out

def soften(pts, sig, closed=False):
    a = np.asarray(pts, float)
    if len(a) < 4: return a
    if closed:
        b = ndi.gaussian_filter1d(a[:-1], sig, axis=0, mode='wrap'); return np.vstack([b, b[:1]])
    b = np.vstack([2 * a[0] - a[1:][::-1], a, 2 * a[-1] - a[:-1][::-1]]); b = ndi.gaussian_filter1d(b, sig, axis=0)[len(a) - 1:2 * len(a) - 1]
    b[0], b[-1] = a[0], a[-1]; return b
def rdp(a, eps):
    if len(a) < 3: return a
    d = a[-1] - a[0]; n = np.hypot(*d); q = a - a[0]
    e = np.abs(q[:, 0] * d[1] - q[:, 1] * d[0]) / n if n > 1e-9 else np.hypot(q[:, 0], q[:, 1])
    i = int(e.argmax())
    return np.vstack([rdp(a[:i + 1], eps)[:-1], rdp(a[i:], eps)]) if e[i] > eps else np.vstack([a[0], a[-1]])
flat = lambda a: [round(float(t), 1) for p in a for t in p]

def geo():
    v = MAIN; lab, ids, h, land = grow(v); off = np.array([v['x0'], v['y0']])
    A = []
    for pts, l, r in arcs(lab):
        closed = pts[0] == pts[-1]
        A.append(dict(l=l, r=r, p=rdp(soften(pts, 2.2, closed), .35) + off, a=pts[0], b=pts[-1]))
    prov = {}
    for k, pid in enumerate(ids, 1):
        segs = [(i, 1, q['a'], q['b']) for i, q in enumerate(A) if q['l'] == k] + [(i, -1, q['b'], q['a']) for i, q in enumerate(A) if q['r'] == k]
        rs = []
        while segs:
            s = segs.pop(); ring = [s]; 
            while ring[-1][3] != ring[0][2]:
                n = next((t for t in segs if t[2] == ring[-1][3]), None)
                if n is None: raise SystemExit('open ring in ' + pid)
                segs.remove(n); ring.append(n)
            rs.append([(t[0] + 1) * t[1] for t in ring])
        cells = np.argwhere(lab == k); dt = ndi.distance_transform_edt(lab == k); big = dt.argmax(); cy, cx = np.unravel_index(big, dt.shape)
        prov[pid] = dict(rings=rs, at=[round(cx + .5 + v['x0'], 1), round(cy + .5 + v['y0'], 1)], km2=int(len(cells)))
    # neighbours by land
    near = sorted({tuple(sorted((ids[a['l']-1], ids[a['r']-1]))) for a in A if a['l'] and a['r'] and a['l'] != a['r']})
    # roads: cheapest course over the ground, sharing earlier roads where that is easy
    slope = np.hypot(*np.gradient(h)); base = 1 + slope / 11 + np.clip(h - 350, 0, 1200) / 420
    im = Image.new('L', (v['w'], v['h'])); d = ImageDraw.Draw(im)
    for rank, name, q in rivers(v):
        if rank <= 7: d.line([tuple(p) for p in q], fill=255, width=1)
    base += (np.asarray(im) > 0) * 2.5; rs = np.random.default_rng(1757); nz = ndi.gaussian_filter(rs.random(base.shape), 5); base *= 1 + (nz - nz.mean()) / nz.std() * .09
    base = np.where(land, base, 80); base = np.maximum(base, .5)
    def cell(t): x, y = v['p'].fwd(t['lon'], t['lat']); return x - v['x0'], y - v['y0']
    roads = []
    for r in PLACES['roads']:
        (xa, ya), (xb, yb) = cell(PLACES['towns'][r['a']]), cell(PLACES['towns'][r['b']])
        path, _ = route_through_array(base, (int(ya), int(xa)), (int(yb), int(xb)), fully_connected=True, geometric=True)
        for i, j in path[2:-2]: base[i, j] = max(base[i, j] * .92, .75)
        p = np.array([(j + .5, i + .5) for i, j in path]); p[0], p[-1] = (xa, ya), (xb, yb); p = soften(p, 2.0)
        km = float(np.hypot(*np.diff(p, axis=0).T).sum())
        ii = np.clip(p[:, 1].astype(int), 0, v['h'] - 1); jj = np.clip(p[:, 0].astype(int), 0, v['w'] - 1); climb = float(np.abs(np.diff(h[ii, jj])).sum())
        roads.append(dict(a=r['a'], b=r['b'], km=round(km, 1), climb=round(climb), **({'pass': 1} if r['pass'] else {}), p=flat(rdp(p, .3) + off)))
    out = dict(proj=dict(lon0=14.2, lat0=51.0, p1=49.0, p2=53.0), box=[v['x0'], v['y0'], v['w'], v['h']],
               arcs=[dict(l=(ids[a['l']-1] if a['l'] else ''), r=(ids[a['r']-1] if a['r'] else ''), p=flat(a['p'])) for a in A], provinces=prov, near=near, roads=roads)
    ex = lambda n, lo, la: dict(name=n, x=round(float(EAST['p'].fwd(lo, la)[0]), 1), y=round(float(EAST['p'].fwd(lo, la)[1]), 1))
    out['east'] = dict(box=[EAST['x0'], EAST['y0'], EAST['w'], EAST['h']], towns=[ex('Königsberg', 20.51, 54.71), ex('Memel', 21.14, 55.71), ex('Tilsit', 21.89, 55.08), ex('Insterburg', 21.8, 54.64)])
    js = json.dumps(out, ensure_ascii=False, separators=(',', ':')).replace('},{', '},\n{')
    open(ROOT + '/js/data/geo.js', 'w').write('/* Written by tools/bake_map.py. Do not edit by hand. Kilometres, x east and y south. */\n(function(){const F=(globalThis.FRD=globalThis.FRD||{});F.geo=' + js + ';})();\n')
    np.save(CACHE + '/lab.npy', lab); print('geo', len(A), 'arcs', {k: p['km2'] for k, p in prov.items()})

# ---------- the painted ground ----------
def noise(shape, scale, seed, octaves=4):
    rs = np.random.default_rng(seed); out = np.zeros(shape, np.float32); amp = 1.; tot = 0
    for o in range(octaves):
        s = max(scale / 2 ** o, 1.5); g = rs.random((int(shape[0] / s) + 4, int(shape[1] / s) + 4)).astype(np.float32)
        yy, xx = np.meshgrid(np.arange(shape[0]) / s + 1, np.arange(shape[1]) / s + 1, indexing='ij')
        out += amp * ndi.map_coordinates(g, [yy, xx], order=1); tot += amp; amp *= .5
    return out / tot
mix = lambda a, b, t: a + (b - a) * t[..., None]
ramp = lambda x, a, b: np.clip((x - a) / (b - a), 0, 1)
C = lambda s: np.array([int(s[i:i+2], 16) for i in (1, 3, 5)], np.float32)

SEASONS = {
 'summer': dict(low='#c9cc92', dry='#dccb93', hill='#a3ad72', high='#8d8f6c', top='#a79f8b', sea='#9dbcc0', sea2='#c0d3cd', river='#5f8f9f', tree=['#5f7a45','#6d8850','#4f6b40'], shade='#3f4a38', light='#fff3cc', far='#ddd3b6'),
 'autumn': dict(low='#d2bf83', dry='#deca90', hill='#b89d5f', high='#978565', top='#a69a86', sea='#93acb0', sea2='#bccac4', river='#5d8592', tree=['#9a6a33','#b07f38','#6f6a3c'], shade='#4d4034', light='#ffeabd', far='#dccfb0'),
 'winter': dict(low='#e9e9e2', dry='#e6e1d2', hill='#dde1e0', high='#d3dadd', top='#f0f2f1', sea='#8fa5ad', sea2='#b9c6c8', river='#8ba6b2', tree=['#5b6a62','#6d7b74','#4c5a55'], shade='#5e6d82', light='#ffffff', far='#e0dcd0'),
}
def paint(v, ppk, name, tag=''):
    S = SEASONS[name]; h = dem(v, ppk); shape = h.shape; land = mask(v, ne('ne_10m_land'), ppk)
    hs = ndi.gaussian_filter(np.maximum(h, 0), .35 * ppk)
    def shade(a, k):
        gy, gx = np.gradient(a * k * ppk / 1000); n = 1 / np.sqrt(gx**2 + gy**2 + 1); return (gx * .55 + gy * .6 + .58) * n     # light from the north-west
    fine = shade(hs, 7) - .58; broad = shade(ndi.gaussian_filter(np.maximum(h, 0), 1.6 * ppk), 13) - .58
    relief = np.clip(fine * .75 + broad * .75, -.6, .6)
    n1 = noise(shape, 26 * ppk, 3); n2 = noise(shape, 5 * ppk, 4); n3 = noise(shape, 1.2 * ppk, 5, 2)
    e = h + (n2 - .5) * 160
    c = mix(np.broadcast_to(C(S['low']), shape + (3,)), C(S['dry']), ramp(n1, .42, .62))
    c = mix(c, C(S['hill']), ramp(e, 180, 480)); c = mix(c, C(S['high']), ramp(e, 480, 850)); c = mix(c, C(S['top']), ramp(e, 950, 1350))
    c = c * (1 + (n2 - .5) * .16 + (n3 - .5) * .10)[..., None]
    c = mix(c, C(S['shade']), np.clip(-relief, 0, 1) * 1.05); c = mix(c, C(S['light']), np.clip(relief, 0, 1) * .8)
    # sea: pale by the shore, with the fine shore lines of an old engraving
    ds = ndi.distance_transform_edt(~land) / ppk; sea = mix(np.broadcast_to(C(S['sea2']), shape + (3,)), C(S['sea']), ramp(ds, 0, 45)) * (1 + (n2 - .5) * .08)[..., None]
    for k, at in enumerate([1.6, 3.4, 5.6, 8.4]): sea = mix(sea, C(S['river']), np.exp(-((ds - at) / .28) ** 2) * (.55 - k * .11))
    c = np.where(land[..., None], c, sea)
    # lands outside the campaign fade toward bare paper
    if v is MAIN:
        lab = np.load(CACHE + '/lab.npy'); out = ndi.zoom(((lab == 0)).astype(np.float32), ppk, order=1)[:shape[0], :shape[1]]
        c = mix(c, C(S['far']) * (1 + relief * .30)[..., None], ndi.gaussian_filter(out, 1.5 * ppk) * .80 * land)
    im = Image.fromarray(np.clip(c, 0, 255).astype(np.uint8)); W, H = im.size
    # rivers and lakes, drawn at double size and brought down
    k = 2; lay = Image.new('L', (W * k, H * k)); d = ImageDraw.Draw(lay)
    for rank, nm, q in rivers(v):
        if nm == 'Vltava': rank = 5.5      # the Moldau; the data ranks it as a stream, but Prague needs its river
        if rank > 8: continue
        w = (1.45 - min(rank, 8) * .125) * ppk * k * .95; pts = [tuple(p) for p in q * ppk * k]; d.line(pts, fill=255, width=max(2, int(round(w))), joint='curve')
    for f in ne('ne_10m_lakes'):
        if f['properties'].get('featurecla') == 'Reservoir': continue
        for poly in rings(f['geometry']):
            a = np.asarray(poly[0])[:, :2]
            if a[:, 0].min() < 8 or a[:, 0].max() > 25 or a[:, 1].min() < 47 or a[:, 1].max() > 57: continue
            d.polygon([tuple(p) for p in topx(v, poly[0], ppk * k)], fill=255)
    lay = lay.resize((W, H), Image.LANCZOS); m = np.asarray(lay).astype(np.float32) / 255 * land
    a = np.asarray(im).astype(np.float32); edge = ndi.gaussian_filter(m, .5 * ppk); a = mix(a, C(S['shade']), np.clip(edge - m, 0, 1) * .5); a = mix(a, C(S['river']), m * .92)
    im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    # woods, tree by tree
    rs = np.random.default_rng(77); f1 = noise((v['h'], v['w']), 17, 9); h1 = ndi.zoom(h, 1 / ppk, order=1)[:v['h'], :v['w']]; l1 = land[::ppk, ::ppk][:v['h'], :v['w']]
    want = ramp(f1 + ramp(h1, 250, 700) * .085 - ramp(h1, 1150, 1350) * .3, .585, .70) * .72
    if v is MAIN: want = want * np.where(ndi.zoom(lab, 1, order=0) == 0, .10, 1)
    rv = np.asarray(lay.resize((v['w'], v['h']), Image.BOX)) > 40
    if v is not EAST:      # keep woods off the roads and away from the towns, so both stay easy to read
        clear = Image.new('L', (v['w'], v['h'])); d = ImageDraw.Draw(clear); g = open(ROOT + '/js/data/geo.js').read(); g = json.loads(g[g.index('F.geo=') + 6:g.rindex(';})')])
        for r in g['roads']:
            q = [(r['p'][i] - v['x0'], r['p'][i+1] - v['y0']) for i in range(0, len(r['p']), 2)]; d.line(q, fill=255, width=2 if v is MAIN else 1)
            for x, y in (q[0], q[-1]): d.ellipse([x - 4.5, y - 4.5, x + 4.5, y + 4.5], fill=255)
        rv = rv | (np.asarray(clear) > 0)
    step = 1.45; pts = []
    for y in np.arange(0, v['h'] - 1, step * .72):
        for x in np.arange(0, v['w'] - 1, step):
            X, Y = x + rs.uniform(0, step), y + rs.uniform(0, step * .7); i, j = min(int(Y), v['h'] - 1), min(int(X), v['w'] - 1)
            if l1[i, j] and not rv[i, j] and rs.random() < want[i, j]: pts.append((Y, X, h1[i, j]))
    pts.sort(); k = 3; q = ppk * k; tl = Image.new('RGBA', (int(16 * q / 4), int(16 * q / 4)))
    def stamp(kind, col, size):
        t = Image.new('RGBA', (int(size * 2.4 * q), int(size * 2.4 * q))); g = ImageDraw.Draw(t); cx, by, s = t.width / 2, t.height * .8, size * q
        rgb = tuple(int(z) for z in C(col)); dk = tuple(int(z * .68) for z in rgb); lt = tuple(min(255, int(z * 1.28 + 10)) for z in rgb); sh = tuple(int(z) for z in C(S['shade']))
        g.ellipse([cx - s*.35, by - s*.16, cx + s*.85, by + s*.2], fill=sh + (85,))
        if kind:       # fir
            g.polygon([(cx, by - s*1.35), (cx - s*.42, by), (cx + s*.42, by)], fill=dk + (255,)); g.polygon([(cx, by - s*1.35), (cx - s*.42, by), (cx - s*.02, by)], fill=(lt if name != 'winter' else (226, 232, 234)) + (255,))
        else:
            g.ellipse([cx - s*.5, by - s*1.0, cx + s*.5, by + s*.02], fill=dk + (255,)); g.ellipse([cx - s*.5, by - s*1.02, cx + s*.3, by - s*.2], fill=rgb + (255,)); g.ellipse([cx - s*.38, by - s*.95, cx + s*.02, by - s*.5], fill=(lt if name != 'winter' else (226, 232, 234)) + (255,))
        return t.resize((max(3, t.width // k), max(3, t.height // k)), Image.LANCZOS)
    st = {(kd, i, z): stamp(kd, S['tree'][i], (1.25 + .22 * z)) for kd in (0, 1) for i in range(3) for z in range(3)}
    im = im.convert('RGBA')
    for Y, X, e0 in pts:
        t = st[(int(e0 + rs.normal(0, 130) > 520), rs.integers(3), rs.integers(3))]; im.alpha_composite(t, (int(np.clip(X * ppk - t.width / 2, 0, W - t.width)), int(np.clip(Y * ppk - t.height * .8, 0, H - t.height))))
    # paper grain over everything
    a = np.asarray(im.convert('RGB')).astype(np.float32); g = ndi.gaussian_filter(np.random.default_rng(5).normal(0, 1, shape), .8); a = a * (1 + g * .022 + (n1 - .5) * .10)[..., None]
    path = f'{ROOT}/assets/{tag}{name}.webp'; Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(path, quality=80, method=6); print(path, im.size, os.path.getsize(path) // 1024, 'KB', len(pts), 'trees')

if WHAT in ('geo', 'all'): geo()
if WHAT in ('june', 'all'): paint(JUNE, 14, 'summer', 'june-')
if WHAT in ('paint', 'all') or WHAT in SEASONS:
    for s in SEASONS:
        if WHAT in SEASONS and s != WHAT: continue
        paint(MAIN, 4, s, 'map-'); paint(EAST, 3, s, 'east-')
