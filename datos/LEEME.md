# House finder — datos y scripts

- `casas-unificado.html` (carpeta superior): el panel. Ábrelo en el navegador para ver el callejero de fondo.
- `build_uni.js`: genera el panel. Uso: `node build_uni.js` dentro de esta carpeta (necesita Node).
- `all0.json`: viviendas (Fotocasa + revisadas a mano) de las 4 ciudades.
- `fcupd.json`: comprobación del 3 nov 2026 (anuncios retirados, cambios de precio, comunidad/IBI).
- `muni*.json`, `geo*.json`, `osm_*.json`: mapa base (municipios, autovías, ríos, costa y nombres de lugares).
- `uni_body.html`, `city_css.txt`, `tpl.html`: plantilla del panel.
- `tpscore.js`: puntuación de los anuncios de Todopisos (pendiente de terminar).

## Puntuación (3 nov 2026)
- `merge_metrics.js`: añade a cada vivienda hospital, centro de salud, parques, transporte, tiempos al aeropuerto y a la oficina, y las viviendas de Todopisos.
- `m/em.txt`: métricas de las viviendas de Fotocasa (OpenStreetMap + OSRM).
- `m/k1.txt`, `m/k2.txt`: viviendas de Todopisos con sus métricas. `m/dups.txt`: anuncios de Todopisos que son la misma vivienda que uno de Fotocasa.
- `m/H.json`: hospitales públicos (los marcados en "bad" no cuentan como hospital de referencia).
