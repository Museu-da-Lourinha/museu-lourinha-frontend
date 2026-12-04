"""Camada regional (Oeste) do mapa: costa, A8/IC1 e localidades. Saída: fragmento SVG + rótulos (JSON)."""
import json, math, sys

LAT0, LON0 = 39.2419588, -9.3132617  # Museu
W, H = 1000, 640
CLAT, CLON = 39.222, -9.29  # centro da vista regional
K = 0.0158  # px por metro

PAPER = "#ffffff"
AZ = "#25408F"
LIMA = "#DFDA57"
MAR = "#ADCDEC"
CASING = "#c8c34a"

d = json.load(open(sys.argv[1]))
COS = math.cos(math.radians(CLAT))


def proj(lat, lon):
    return ((lon - CLON) * COS * 111320 * K + W / 2, -(lat - CLAT) * 110540 * K + H / 2)


def rdp(ps, eps=0.12):
    """Simplificação Douglas-Peucker (iterativa) para aliviar o SVG."""
    if len(ps) < 3:
        return ps
    keep = [False] * len(ps)
    keep[0] = keep[-1] = True
    stack = [(0, len(ps) - 1)]
    while stack:
        a, b = stack.pop()
        (x1, y1), (x2, y2) = ps[a], ps[b]
        dx, dy = x2 - x1, y2 - y1
        n = math.hypot(dx, dy) or 1e-9
        best, idx = 0, None
        for i in range(a + 1, b):
            dd = abs(dy * ps[i][0] - dx * ps[i][1] + x2 * y1 - y2 * x1) / n
            if dd > best:
                best, idx = dd, i
        if idx is not None and best > eps:
            keep[idx] = True
            stack += [(a, idx), (idx, b)]
    return [p for p, k in zip(ps, keep) if k]


def path(ps, close=False, eps=0.12):
    ps = rdp(ps, eps)
    return "M" + " L".join(f"{x:.1f},{y:.1f}" for x, y in ps) + ("Z" if close else "")


def key(g):
    return (round(g["lat"], 7), round(g["lon"], 7))


# Costa: junta os troços abertos pelas pontas.
segs, islands = [], []
for e in d["elements"]:
    if e.get("tags", {}).get("natural") != "coastline":
        continue
    g = e["geometry"]
    (islands if key(g[0]) == key(g[-1]) else segs).append(g)
chains = []
while segs:
    c = segs.pop(0)
    grown = True
    while grown:
        grown = False
        for s in segs:
            if key(s[0]) == key(c[-1]):
                c = c + s[1:]
            elif key(s[-1]) == key(c[0]):
                c = s + c[1:]
            else:
                continue
            segs.remove(s)
            grown = True
            break
    chains.append(c)
chains.sort(key=len, reverse=True)
islands += [c for c in chains if key(c[0]) == key(c[-1])]
coasts = [[proj(g["lat"], g["lon"]) for g in c] for c in chains if len(c) > 50 and key(c[0]) != key(c[-1])]
for c in coasts:
    print("chain", [round(v) for v in c[0]], [round(v) for v in c[-1]], file=sys.stderr)
print("chains", [len(c) for c in chains[:5]], "islands", len(islands), file=sys.stderr)

out = []
o = out.append
o(f'<rect x="-4000" y="-4000" width="{W + 8000}" height="{H + 8000}" fill="{PAPER}"/>')
# Mar = costa fechada por oeste (a terra fica sempre a leste nesta faixa).
for coast in coasts:
    a, b = coast[0], coast[-1]
    sea = coast + [(-6000, b[1]), (-6000, a[1])]
    o(f'<path d="{path(sea, True)}" fill="{MAR}"/>')
for g in islands:
    ps = [proj(p["lat"], p["lon"]) for p in g]
    if max(math.dist(ps[0], p) for p in ps) < 1:
        continue
    o(f'<path d="{path(ps, True)}" fill="{PAPER}"/>')
for coast in coasts:
    o(f'<path d="{path(coast)}" fill="none" stroke="#8fb5dc" stroke-width="1" vector-effect="non-scaling-stroke"/>')

# Estradas nacionais (ficheiro opcional com highway=primary|secondary). Desenham-se a
# azulão claro; as ligações Lourinhã–Peniche e Lourinhã–Torres Vedras são calculadas
# como o caminho mais curto pela rede (sem autoestrada) e ficam a azulão.
import heapq

LOUR = (39.2433932, -9.3119326)
DEST = {"Peniche": (39.3568749, -9.3786838), "Torres Vedras": (39.0930856, -9.260741)}
nat, links = [], []
if len(sys.argv) > 3:
    ways = [e for e in json.load(open(sys.argv[3]))["elements"] if len(e.get("geometry", [])) > 1]
    ways += [e for e in d["elements"] if e.get("tags", {}).get("highway") == "trunk"]
    graph = {}
    for e in ways:
        g = e["geometry"]
        for p, q in zip(g, g[1:]):
            a, b = key(p), key(q)
            w = math.dist(proj(*a), proj(*b))
            graph.setdefault(a, []).append((b, w))
            graph.setdefault(b, []).append((a, w))
    # Junta pontas de estrada que ficam a menos de ~60 m de outra estrada (falhas nos dados).
    ends = {key(e["geometry"][0]) for e in ways} | {key(e["geometry"][-1]) for e in ways}
    pp = {k: proj(*k) for k in graph}
    for k in ends:
        x, y = pp[k]
        for k2, (x2, y2) in pp.items():
            dd = math.hypot(x - x2, y - y2)
            if k2 != k and dd < 1.0:
                graph[k].append((k2, dd))
                graph[k2].append((k, dd))

    def nearest(ll):
        return min(graph, key=lambda k: (k[0] - ll[0]) ** 2 + ((k[1] - ll[1]) * COS) ** 2)
    def route(src, dst):
        dist, prev, pq = {src: 0}, {}, [(0, src)]
        while pq:
            dd, u = heapq.heappop(pq)
            if u == dst:
                break
            if dd > dist[u]:
                continue
            for v, w in graph[u]:
                if dd + w < dist.get(v, 1e18):
                    dist[v], prev[v] = dd + w, u
                    heapq.heappush(pq, (dd + w, v))
        out, u = [dst], dst
        while u != src:
            u = prev[u]
            out.append(u)
        return [proj(*k) for k in out]
    src = nearest(LOUR)
    for name, ll in DEST.items():
        links.append(route(src, nearest(ll)))
    nat = [[proj(g["lat"], g["lon"]) for g in e["geometry"]] for e in ways if e.get("tags", {}).get("highway") == "primary"]
for ps in nat:
    o(f'<path d="{path(ps, eps=0.5)}" fill="none" stroke="#c9d2ec" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>')
for ps in links:
    o(f'<path d="{path(ps)}" fill="none" stroke="{AZ}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>')

roads = {"motorway": [], "trunk": []}
for e in d["elements"]:
    hw = e.get("tags", {}).get("highway")
    if hw in roads:
        roads[hw].append([proj(g["lat"], g["lon"]) for g in e["geometry"]])
for hw, wd in (("motorway", 4),):
    for ps in roads[hw]:
        o(f'<path d="{path(ps)}" fill="none" stroke="{CASING}" stroke-width="{wd + 2}" stroke-linecap="round" vector-effect="non-scaling-stroke"/>')
for hw, wd, col in (("trunk", 2.5, "#b9c4e4"), ("motorway", 4, LIMA)):
    for ps in roads[hw]:
        o(f'<path d="{path(ps)}" fill="none" stroke="{col}" stroke-width="{wd}" stroke-linecap="round" vector-effect="non-scaling-stroke"/>')

TOWNS = {"Peniche": ("right", 1), "Torres Vedras": ("right", 1), "Óbidos": ("right", 0), "Bombarral": ("right", 0)}
labels = []
for e in d["elements"]:
    n = e.get("tags", {}).get("name")
    if e["type"] == "node" and n in TOWNS:
        x, y = proj(e["lat"], e["lon"])
        labels.append({"name": n, "x": round(x, 1), "y": round(y, 1), "major": TOWNS[n][1]})
mx, my = proj(LAT0, LON0)
labels.append({"name": "Lourinhã", "x": round(mx, 1), "y": round(my, 1), "major": 2})
ax, ay = proj(39.15, -9.45)
labels.append({"name": "Oceano Atlântico", "x": round(ax, 1), "y": round(ay, 1), "major": -1})
json.dump({"svg": "\n".join(out), "labels": labels, "museum": [round(mx, 2), round(my, 2)], "k": K}, open(sys.argv[2], "w"), ensure_ascii=False)
print("ok", len(out), labels, file=sys.stderr)
