# Puntuación «parecido a vuestros favoritos» (v2, 21 nov 2026)

## Ejemplos (9 anuncios de Idealista)
Grupo B, el tipo preferido desde el 21 nov (pesa más):
- 112916242 chalet adosado 2023, 165 m², 4 hab, 4 baños, patio con pérgola, 459.900 € (VPPL)
- 111226785 chalet adosado 2004, 218 m², 3 hab, 3 baños, porche acristalado, patio, barbacoa, sótano 3 coches, 479.990 €
- 111856814 chalet adosado 2006, 224 m², 4 hab, 3 baños, piscina privada, porche con toldos, barbacoa, sótano, 474.900 €
- 112297267 chalet adosado esquina 1996, 247 m², 4 hab, 4 baños, jardín, 2 terrazas, piscina comunitaria, 409.900 €
Grupo A (14 nov): áticos de Valdemoro, Arroyomolinos, Móstoles y Orcasitas y piso de Collado Mediano, con terraza grande y urbanización con piscina.
La ubicación de los ejemplos (Navalcarnero) NO cuenta como gusto. Sí se aceptan sus distancias: hasta 500.000 € y aeropuerto a 70 min de media.

## Componentes (0–100) y pesos del índice
- Exterior privado 26: casa → jardín o patio 50 · porche/pérgola 15 · barbacoa 10 · piscina privada 25 · terraza 10. Piso/ático → terraza 40 · grande o ≥15 m² +30 · ≥25 m² +10 · ático +15.
- Espacio 22: m² 120 = 0 → 220 = 50 · 4+ dormitorios 15 · 3+ baños 15 · sótano o garaje 2 coches 10 · trastero 10.
- Tipo 18: casa 100 · ático 75 · piso 35.
- Urbanización 12: urbanización 30 · piscina 30 · zonas verdes/infantiles 20 · portería 10 · deporte o barbacoa 10.
- Luz y vistas 11: luminosa 25 · exterior 15 · vistas 25 · sur 15 · planta alta/ático 20 (casa 15).
- Fotos 11: brillo interior (110→160), % fotos de exterior (0→30 %), cielo (0→40 %), en las 10 primeras fotos.
Índice = media ponderada escalada para que los chalets de ejemplo promedien 92 (máx. 100). Ejemplos: chalets 72–100, áticos 62–91.

## Bits de texto (regex sobre la descripción)
0 big: amplia/gran/enorme/espectacular terraza, solárium, azotea, terraza de 20–60 m
1 atico: ático, última planta · 2 urb: urbanización, complejo/conjunto residencial, zonas comunes · 3 pis: piscina
4 ver: zonas verdes, ajardinado, parque/zona/área infantil · 5 por: portero/portería, conserje, vigilancia
6 dep: pádel, tenis, gimnasio, pista deportiva, fútbol · 7 tr: trastero · 8 gar: garaje, parking, cochera
9 lu: luminoso, mucha luz, luz natural, soleado, ventanal · 10 ext: todo/totalmente exterior
11 vis: vistas despejadas/panorámicas/a la sierra/al mar/…, sin edificios enfrente · 12 sur: orientación sur/sureste/suroeste
13 ref: reformado, a estrenar · 14 arf: a reformar, necesita reforma · 15 bar: barbacoa, chill, zona de relax
16 ofi: despacho, teletrabajo · 17 ter: terraza · 18 jar: jardín privado/propio, parcela, patio trasero/privado/propio
19 pp: piscina privada/propia · 20 porche: porche, pérgola, cenador · 21 gar2: garaje para 2–3 coches, garaje doble, sótano
22 cen: minutos andando al centro, cerca del centro, todos los servicios a…

## Revisión visual
Notas 1–5 en vis_src.txt (f = Fotocasa id base36, t = Todopisos id base36). 86 viviendas revisadas a 21 nov.
Archivos: taste.js (fórmula), m/taste2.json (rasgos por anuncio), m/vis.json.
