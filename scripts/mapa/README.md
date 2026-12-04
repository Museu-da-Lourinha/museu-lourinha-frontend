# Mapa esquemático (Visitar → Onde Estamos)

Gera `src/components/visitar/location-map-svg.ts` a partir de dados do OpenStreetMap (© OpenStreetMap contributors, ODbL).

1. Descarregar os dados com a Overpass API:
   - `osm.json`: vila, à volta de 39.2419588, -9.3132617 (ruas, parques, rio, edifícios de referência), `out geom`.
   - `region.json`: `natural=coastline`, `highway=motorway|trunk` e `place=city|town` na caixa 39.0,-9.75,39.45,-8.95, `out geom`.
2. `python3 render.py osm.json mapa.svg` (vila)
3. `python3 region.py region.json region.out.json roads2.json` (região; `roads2.json` = `highway=primary|secondary` na mesma caixa, `out geom tags`)
4. `python3 build.py mapa.svg region.out.json full.svg`
5. `npx svgo@3.3.2 --config svgo.config.cjs full.svg -o full.min.svg`
6. Copiar o conteúdo de `full.min.svg` para a constante `LOCATION_MAP_SVG`.
