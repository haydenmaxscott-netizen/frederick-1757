/* The map as the rules see it: places, roads, distances. No drawing here, so it runs in Node as well as the browser. */
(function () {
  'use strict';
  const F = (globalThis.FRD = globalThis.FRD || {});
  const { towns, provinces } = F.places, geo = F.geo, RAD = Math.PI / 180;

  /* Lambert conformal conic, in kilometres from 51 N, 14.2 E; must match tools/bake_map.py */
  const { lon0, lat0, p1, p2 } = geo.proj, tn = a => Math.tan(Math.PI / 4 + a * RAD / 2);
  const n = Math.log(Math.cos(p1 * RAD) / Math.cos(p2 * RAD)) / Math.log(tn(p2) / tn(p1));
  const K = 6371 * Math.cos(p1 * RAD) * Math.pow(tn(p1), n) / n, r0 = K / Math.pow(tn(lat0), n);
  function project(lon, lat) { const r = K / Math.pow(tn(lat), n), t = n * (lon - lon0) * RAD; return { x: r * Math.sin(t), y: r * Math.cos(t) - r0 }; }
  for (const t of Object.values(towns)) Object.assign(t, project(t.lon, t.lat));

  /* Roads. cost is the marching length: the road itself, plus what hills and passes add. */
  const WINDING = 1.08, CLIMB = 100, PASS = 8;
  const links = {}; for (const id in towns) links[id] = [];
  const roads = geo.roads.map((r, i) => {
    const pts = []; for (let k = 0; k < r.p.length; k += 2) pts.push([r.p[k], r.p[k + 1]]);
    const at = [0]; for (let k = 1; k < pts.length; k++) at.push(at[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
    const road = { i, a: r.a, b: r.b, pass: !!r.pass, km: r.km * WINDING, cost: r.km * WINDING + r.climb / CLIMB + (r.pass ? PASS : 0), pts, at, len: at[at.length - 1] };
    links[r.a].push(road); links[r.b].push(road); return road;
  });
  /* The point a share f (0..1) of the way from end a */
  function along(road, f) {
    const d = Math.max(0, Math.min(1, f)) * road.len; let k = 1; while (k < road.at.length - 1 && road.at[k] < d) k++;
    const t = (d - road.at[k - 1]) / ((road.at[k] - road.at[k - 1]) || 1), p = road.pts[k - 1], q = road.pts[k];
    return { x: p[0] + (q[0] - p[0]) * t, y: p[1] + (q[1] - p[1]) * t };
  }
  /* A position is {town} or {road, from, done}: done is marching length covered since leaving `from`. */
  function xy(pos) {
    if (pos.town) return { x: towns[pos.town].x, y: towns[pos.town].y };
    const r = roads[pos.road], f = pos.done / r.cost; return along(r, pos.from === r.a ? f : 1 - f);
  }
  const other = (r, id) => r.a === id ? r.b : r.a;

  /* Quickest way: { cost, km, legs: [{ road, from, to, done }] }. From the open road an army may go on or turn back. */
  function route(pos, dest) {
    const best = {}, prev = {}, open = new Set();
    const offer = (id, c, leg) => { if (best[id] == null || c < best[id] - 1e-9) { best[id] = c; prev[id] = leg; open.add(id); } };
    if (pos.town) offer(pos.town, 0, null);
    else {
      const r = roads[pos.road], to = other(r, pos.from);
      offer(to, r.cost - pos.done, { road: r.i, from: pos.from, to, done: pos.done });
      offer(pos.from, pos.done, { road: r.i, from: to, to: pos.from, done: r.cost - pos.done });
    }
    while (open.size) {
      let u = null; for (const id of open) if (u === null || best[id] < best[u]) u = id;
      open.delete(u); if (u === dest) break;
      for (const r of links[u]) offer(other(r, u), best[u] + r.cost, { road: r.i, from: u, to: other(r, u), done: 0 });
    }
    if (best[dest] == null) return null;
    const legs = []; let id = dest; while (prev[id]) { legs.unshift(prev[id]); if (legs.length > 200) break; if (prev[id].done > 0) break; id = prev[id].from; }
    return { cost: best[dest], km: legs.reduce((s, l) => s + roads[l.road].km * (1 - l.done / roads[l.road].cost), 0), legs };
  }

  /* Which province a point lies in */
  const shapes = {};
  for (const id in geo.provinces) shapes[id] = geo.provinces[id].rings.map(ring => {
    const out = [];
    for (const s of ring) { const p = geo.arcs[Math.abs(s) - 1].p, m = []; for (let k = 0; k < p.length; k += 2) m.push([p[k], p[k + 1]]); if (s < 0) m.reverse(); out.push(...(out.length ? m.slice(1) : m)); }
    return out;
  });
  function inside(ring, x, y) { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
  function provinceAt(x, y) { for (const id in shapes) { let c = false; for (const r of shapes[id]) if (inside(r, x, y)) c = !c; if (c) return id; } return null; }
  const holder = id => provinces[id].held || provinces[id].power;

  F.map = { project, roads, links, along, xy, route, other, shapes, provinceAt, holder, box: geo.box };
})();
