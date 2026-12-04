"""Desenha um mapa esquemático (SVG) à volta do Museu da Lourinhã a partir de dados do OpenStreetMap."""
import json, math, sys

LAT0, LON0 = 39.2419588, -9.3132617  # Museu
W, H = 1000, 640
# Centro da vista ligeiramente deslocado para o museu não ficar colado ao rótulo.
CX, CY = W * 0.50, H * 0.74
SCALE = 0.9  # px por metro

PAPER = "#ffffff"
AZ = "#25408F"
LIMA = "#DFDA57"
VERDE = "#DEEDCB"
AZUL_CLARO = "#ADCDEC"
INK = "#161a24"
MUTED = "#5d6475"
CASING = "#d6ddef"
STREET = "#c9d2ec"  # azulão claro
MINOR = "#d9dff0"
LIMA_CASE = "#c8c34a"

d = json.load(open(sys.argv[1]))


def proj(lat, lon):
    x = (lon - LON0) * math.cos(math.radians(LAT0)) * 111320 * SCALE + CX
    y = -(lat - LAT0) * 110540 * SCALE + CY
    return x, y


def pts(e):
    return [proj(g["lat"], g["lon"]) for g in e.get("geometry", [])]


def path(ps, close=False):
    if not ps:
        return ""
    s = "M" + " L".join(f"{x:.1f},{y:.1f}" for x, y in ps)
    return s + ("Z" if close else "")


def inview(ps, m=200):
    return any(-m < x < W + m and -m < y < H + m for x, y in ps)


# Comprimento total de cada rua (no OSM as ruas vêm partidas em vários troços).
STREET_LEN = {}
for e in d["elements"]:
    t = e.get("tags", {})
    if t.get("highway") in ("residential", "unclassified", "living_street", "pedestrian") and t.get("name") and e.get("geometry"):
        g = e["geometry"]
        STREET_LEN[t["name"]] = STREET_LEN.get(t["name"], 0) + sum(
            math.dist(proj(g[i]["lat"], g[i]["lon"]), proj(g[i + 1]["lat"], g[i + 1]["lon"])) for i in range(len(g) - 1)) / SCALE

parks, water, roads, buildings, landmarks, parking, museum_fp = [], [], {}, [], [], [], []
for e in d["elements"]:
    t = e.get("tags", {})
    if e["type"] != "way":
        continue
    ps = pts(e)
    if not ps or not inview(ps):
        continue
    if t.get("leisure") in ("park", "garden"):
        parks.append(ps)
    elif t.get("waterway") in ("river", "stream"):
        water.append(ps)
    elif t.get("amenity") in ("townhall", "place_of_worship", "courthouse") and t.get("name"):
        landmarks.append((t["name"], ps))
    elif t.get("tourism") == "museum":
        museum_fp.append(ps)
    elif t.get("amenity") == "parking" and t.get("name"):
        parking.append((t["name"], ps))
    elif "highway" in t:
        hw = t["highway"]
        if hw in ("primary", "secondary"):
            cls = "main"
        elif hw in ("tertiary", "residential", "unclassified", "living_street", "pedestrian"):
            cls = "street"
        elif hw == "service":
            cls = "minor"
        else:
            continue
        roads.setdefault(cls, []).append((t.get("name"), ps))
    elif "building" in t:
        buildings.append(ps)


# Igreja do Convento de Santo António (matriz), relação OSM 14878403 (lon, lat).
SANTO_ANTONIO = [[-9.313012, 39.2425423], [-9.3126841, 39.2423485], [-9.3126556, 39.2423774], [-9.312574, 39.2423292], [-9.3125285, 39.2423754], [-9.3125967, 39.2424157], [-9.3125188, 39.2424948], [-9.3124459, 39.2424517], [-9.3123628, 39.2425361], [-9.312705, 39.2427384], [-9.3128175, 39.2426242], [-9.3128894, 39.2426667], [-9.313012, 39.2425423]]
landmarks.append(("Igreja de Santo António", [proj(lat, lon) for lon, lat in SANTO_ANTONIO]))

out = []
o = out.append
o(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" role="img" aria-labelledby="mapTitle">')
o('<title id="mapTitle">Mapa esquemático da localização do Museu da Lourinhã</title>')
o(f'<rect width="{W}" height="{H}" fill="{PAPER}"/>')
for ps in parks:
    o(f'<path d="{path(ps, True)}" fill="{VERDE}"/>')
for ps in water:
    o(f'<path d="{path(ps)}" fill="none" stroke="#7fb0e3" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>')
for ps in buildings:
    o(f'<path d="{path(ps, True)}" fill="#eef1f8"/>')
for _, ps in parking:
    o(f'<path d="{path(ps, True)}" fill="#e4e8f3"/>')

widths = {"minor": 3.5, "street": 6.5, "main": 13}
# Só as estradas principais levam contorno; as ruas são linhas de cor, sem contorno.
for _, ps in roads.get("main", []):
    o(f'<path d="{path(ps)}" fill="none" stroke="{LIMA_CASE}" stroke-width="{widths["main"] + 3}" stroke-linecap="round" stroke-linejoin="round"/>')
for cls in ("minor", "street", "main"):
    col = {"main": LIMA, "street": STREET, "minor": MINOR}[cls]
    for _, ps in roads.get(cls, []):
        o(f'<path d="{path(ps)}" fill="none" stroke="{col}" stroke-width="{widths[cls]}" stroke-linecap="round" stroke-linejoin="round"/>')


def longest(name):
    best = None
    for cls in ("main", "street"):
        for n, ps in roads.get(cls, []):
            if n == name:
                ln = sum(math.dist(ps[i], ps[i + 1]) for i in range(len(ps) - 1))
                if best is None or ln > best[0]:
                    best = (ln, ps)
    if not best:
        return None
    # Fica só com o maior troço contínuo dentro da vista, para o rótulo não ser cortado.
    runs, cur = [], []
    for x, y in best[1]:
        if 24 < x < W - 24 and 24 < y < H - 24:
            cur.append((x, y))
        else:
            if cur: runs.append(cur)
            cur = []
    if cur: runs.append(cur)
    runs = [r for r in runs if len(r) > 1]
    if not runs:
        return None
    ps = max(runs, key=lambda r: sum(math.dist(r[i], r[i + 1]) for i in range(len(r) - 1)))
    if ps[0][0] > ps[-1][0]:
        ps = ps[::-1]
    return ps


labels = {
    "Rua Doutor Francisco Sá Carneiro": ("R. Dr. Francisco Sá Carneiro", 16, MUTED, 600),
    "Avenida de Moçambique": ("Av. de Moçambique", 16, MUTED, 600),
    "Avenida de Angola": ("Av. de Angola", 16, MUTED, 600),
    "Rua João de Deus": ("R. João de Deus", 16, MUTED, 600),
    "Rua da Guiné": ("R. da Guiné", 16, MUTED, 600),
}
defs = []
texts = []
for i, (osm, (lab, size, col, wt)) in enumerate(labels.items()):
    ps = longest(osm)
    if not ps or sum(math.dist(ps[k], ps[k + 1]) for k in range(len(ps) - 1)) < len(lab) * 8.2:
        continue
    defs.append(f'<path id="lm-st{i}" d="{path(ps)}"/>')
    texts.append(
        f'<text font-family="Barlow, Arial, sans-serif" font-size="{size}" font-weight="{wt}" fill="{col}" dy="5" '
        f'stroke="{PAPER}" stroke-width="4" paint-order="stroke"><textPath href="#lm-st{i}" startOffset="50%" text-anchor="middle">{lab}</textPath></text>'
    )
o("<defs>" + "".join(defs) + "</defs>")
o("".join(texts))


def centroid(ps):
    xs, ys = zip(*ps)
    return sum(xs) / len(xs), sum(ys) / len(ys)


GRENA = "#6E3058"
FLORESTA = "#226432"
# Pontos de referência (nome no OSM → rótulo, cor, lado do rótulo).
REF = {
    "Igreja de Santa Maria do Castelo": ("Igreja de Santa Maria do Castelo", GRENA, "above"),
    "Igreja de Santo António": ("Igreja de Santo António", GRENA, "right"),
    "Câmara Municipal da Lourinhã": ("Câmara Municipal", INK, "right"),
    "Tribunal Judicial da Lourinhã": ("Tribunal", INK, "left"),
}
PARKS = {"Parque da Várzea": "Parque da Várzea"}
for e in d["elements"]:
    t = e.get("tags", {})
    n = t.get("name")
    if n in PARKS and "geometry" in e:
        x, y = centroid(pts(e))
        o(f'<text x="{x:.1f}" y="{y + 4:.1f}" text-anchor="middle" font-family="Barlow, Arial, sans-serif" font-size="17" font-style="italic" font-weight="600" fill="{FLORESTA}">{PARKS[n]}</text>')
for ps in museum_fp:
    o(f'<path d="{path(ps, True)}" fill="{AZ}" stroke="#fff" stroke-width="1.5"/>')
# Edifícios de referência: planta a azulão e rótulo ao lado (sem marcador por cima).
for name, ps in landmarks:
    if name not in REF:
        continue
    lab, _, side = REF[name]
    o(f'<path d="{path(ps, True)}" fill="{AZ}" stroke="#fff" stroke-width="1.5"/>')
    xs, ys = [p[0] for p in ps], [p[1] for p in ps]
    x, y = centroid(ps)
    tx, ty, anc = {
        "right": (max(xs) + 8, y + 6, "start"),
        "left": (min(xs) - 8, y + 6, "end"),
        "above": (x, min(ys) - 9, "middle"),
    }[side]
    o(f'<text x="{tx:.1f}" y="{ty:.1f}" text-anchor="{anc}" font-family="Barlow, Arial, sans-serif" font-size="18" font-weight="700" fill="{AZ}" stroke="{PAPER}" stroke-width="4" paint-order="stroke">{lab}</text>')
for name, ps in parking:
    x, y = centroid(ps)
    o(f'<rect x="{x - 13:.1f}" y="{y - 13:.1f}" width="26" height="26" fill="{AZ}"/>')
    o(f'<text x="{x:.1f}" y="{y + 6.5:.1f}" text-anchor="middle" font-family="Dosis, Arial, sans-serif" font-size="18" font-weight="800" fill="#fff">P</text>')

# Museu: marcador azulão com rótulo.
mx, my = proj(LAT0, LON0)
o(f'<circle cx="{mx:.1f}" cy="{my:.1f}" r="26" fill="{AZ}" opacity=".15"/>')
o(f'<path d="M{mx:.1f},{my:.1f} l-14,-22 a17,17 0 1,1 28,0 z" fill="{AZ}"/>')
o(f'<circle cx="{mx:.1f}" cy="{my - 31:.1f}" r="6" fill="{LIMA}"/>')
bx, by = mx - 26 - 268, my - 6
o(f'<rect x="{bx:.1f}" y="{by:.1f}" width="268" height="76" fill="{AZ}"/>')
o(f'<text x="{bx + 14:.1f}" y="{by + 33:.1f}" font-family="Dosis, Arial, sans-serif" font-size="24" font-weight="800" fill="#fff" letter-spacing=".5">Museu da Lourinhã</text>')
o(f'<text x="{bx + 14:.1f}" y="{by + 59:.1f}" font-family="Barlow, Arial, sans-serif" font-size="17" fill="{LIMA}">Rua João Luís de Moura, 95</text>')

# Placas de direção onde as estradas principais saem do mapa.
def sign(x, y, lines, anchor):
    """Placa: (x, y) é o canto de cima, do lado da âncora."""
    w = max(len(t) for t in lines) * 7.7 + 20
    h = 12 + 20 * len(lines)
    x0 = x if anchor == "start" else x - w
    o(f'<rect x="{x0:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h}" fill="#fff"/>')
    for i, t in enumerate(lines):
        o(f'<text x="{x0 + 11:.1f}" y="{y + 26 + 20 * i:.1f}" font-family="Barlow, Arial, sans-serif" font-size="15" font-weight="700" fill="{AZ}">{t}</text>')


sign(506, 8, ["↑ Peniche", "Praia da Areia Branca"], "end")
sign(764, 594, ["↓ Torres Vedras"], "end")
sign(992, 376, ["Bombarral →"], "end")

# Norte.
o(f'<g transform="translate({W - 50},{118})"><circle r="26" fill="#fff" stroke="{CASING}"/><path d="M0,-16 L8,8 L0,3 L-8,8 Z" fill="{AZ}"/><text y="22" text-anchor="middle" font-family="Dosis, Arial, sans-serif" font-size="11" font-weight="800" fill="{AZ}" dy="-1">N</text></g>')
# Escala (100 m).
sx = 100 * SCALE  # 100 m
o(f'<g transform="translate(24,{H - 26})"><rect width="{sx:.1f}" height="4" fill="{INK}"/><text y="-6" font-family="Barlow, Arial, sans-serif" font-size="15" fill="{INK}">100 m</text></g>')
o("</svg>")
open(sys.argv[2], "w").write("\n".join(out))
print("ok", len(out))
