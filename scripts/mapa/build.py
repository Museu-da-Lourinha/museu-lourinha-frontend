"""Junta a camada regional e a da vila num só SVG, preparado para o zoom animado."""
import json, re, sys
town = open(sys.argv[1]).read()
reg = json.load(open(sys.argv[2]))
W, H = 1000, 640
# Conteúdo interior da vila, sem <svg>, <title> nem o fundo (o fundo vem da camada regional).
inner = re.sub(r'^<svg[^>]*>\s*', '', town).replace('</svg>', '')
inner = re.sub(r'<title[^>]*>.*?</title>\s*', '', inner)
inner = re.sub(r'<rect width="1000" height="640" fill="#[0-9a-fA-F]+"/>\s*', '', inner, count=1)
AZ, INK, MUTED, PAPER, LIMA = "#25408F", "#161a24", "#5d6475", "#ffffff", "#DFDA57"
labs = []
for l in reg["labels"]:
    x, y, n, m = l["x"], l["y"], l["name"], l["major"]
    if m == -1:
        body = f'<text text-anchor="middle" font-family="Barlow, Arial, sans-serif" font-size="21" font-style="italic" fill="#3f6fa3" letter-spacing="1">{n}</text>'
    elif m == 2:
        body = (f'<circle r="20" fill="{AZ}" opacity=".18"/><circle r="9" fill="{AZ}" stroke="#fff" stroke-width="2.5"/>'
                f'<text x="20" y="9" font-family="Dosis, Arial, sans-serif" font-size="30" font-weight="800" fill="{AZ}" stroke="{PAPER}" stroke-width="5" paint-order="stroke">{n}</text>')
    else:
        size, col, wt = (22, INK, 700) if m == 1 else (18, MUTED, 600)
        body = (f'<circle r="{6 if m == 1 else 4.5}" fill="{col}"/>'
                f'<text x="12" y="7" font-family="Barlow, Arial, sans-serif" font-size="{size}" font-weight="{wt}" fill="{col}" stroke="{PAPER}" stroke-width="4" paint-order="stroke">{n}</text>')
    labs.append(f'<g class="lm-lab{" lm-home" if m == 2 else ""}" data-x="{x}" data-y="{y}" transform="translate({x} {y})">{body}</g>')
# Escudos das estradas: A8 e as nacionais que ligam a Lourinhã a Peniche e a Torres Vedras.
def shield(x, y, ref):
    w = len(ref) * 10 + 16
    return (f'<g class="lm-lab" data-x="{x}" data-y="{y}" transform="translate({x} {y})">'
            f'<rect x="{-w / 2}" y="-13" width="{w}" height="26" rx="4" fill="{AZ}"/>'
            f'<text y="6.5" text-anchor="middle" font-family="Dosis, Arial, sans-serif" font-size="18" font-weight="800" fill="#fff">{ref}</text></g>')


labs += [shield(652, 318, "A8"), shield(455, 160, "EN 247"), shield(521, 400, "EN 8-2")]
Rx, Ry = reg["museum"]
svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" preserveAspectRatio="xMidYMid slice" focusable="false" aria-hidden="true" '
       f'data-reg="{Rx},{Ry},{reg["k"]}" data-town="500,473.6,0.9">'
       f'<g class="lm-reg" opacity="0">{reg["svg"]}</g>'
       f'<g class="lm-town">{inner}</g>'
       f'<g class="lm-labs" opacity="0">{"".join(labs)}</g></svg>')
open(sys.argv[3], 'w').write(svg)
