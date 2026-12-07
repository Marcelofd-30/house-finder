Help me find a family home in Spain and build an objective, shareable dashboard to compare the options. Work in Spanish (all output in Spanish). Do the research yourself with real, live listings and data; do not estimate figures you can look up.

## Who we are
- Family of three: me, my wife and our 2-year-old, who starts school next year. A second baby is possible.
- We live in Madrid (Usera). Both our offices are in Méndez Álvaro, Madrid.
- I travel a lot by plane for work.
- We are a family-centred family: parks, rivers, the sea and nature nearby matter a lot to us.

## Hard requirements (a listing must meet all of them to be ranked)
- 100 m² or more, 3+ bedrooms, 2+ bathrooms.
- Garage included (confirmed in the listing).
- Private outdoor space: terraza, jardín, patio or solárium.
- No ground floor (no "bajo") unless it is a house.
- Price up to 430.000 €.
- Airport at most 45 minutes away on average by car, including traffic.
- Exclude: occupied homes, bare ownership (nuda propiedad), auctions, rented with tenants, cooperatives, VPO, and prices per m² below half the municipality median (flag these as anomalies).
- Keep listings that fail a requirement in the data, but show them as "sin ranking" with the reasons they fail.

## Cities to compare
Madrid region, Valencia, Málaga and Alicante (each with its metro area). For Madrid, focus on areas with a reasonable commute to Méndez Álvaro and to Barajas.

## Data to collect
- Sources: Fotocasa and Todopisos (all listings that match, up to ~520.000 € so I can see what is just above budget). Idealista too if it can be reached. Merge the same home listed on several portals or twice on one portal (same city and bedrooms, m² within ±3, price within ±6 %, under 400 m apart) and keep all links.
- For each listing: price, m², bedrooms, bathrooms, type (casa / ático-dúplex / piso), floor, garage, terraza/jardín/piscina/trastero, condition, year, orientation, community fees and IBI if stated, exact coordinates, the full description text and the photos.
- Open every listing to confirm it is still published and its current price; mark price drops with the old price.
- For every home compute, from real map data (OpenStreetMap/Overpass) and real routing (OSRM or similar):
  - Average car time to the airport, with a traffic factor (Madrid by corridor 1.15 / 1.3 / 1.45, Valencia 1.15, Málaga 1.25, Alicante 1.1). Use terminal access points, not airside roads; for Madrid use the faster of T4 and T1.
  - Madrid only: peak-hour car time to Méndez Álvaro (factor 1.4).
  - Nearest public hospital (filter out private clinics) and nearest centro de salud.
  - Nearest public school and number of schools within 1 km; nearest escuela infantil 0–3.
  - Nearest supermarket.
  - Nearest park of 1 ha or more and hectares of park within 1 km.
  - Distance to the nearest river or the sea; distance to the beach on the coast.
  - Public transport: train/cercanías within 1.2 km, metro/tram within 1 km, bus stops within 400 m.
  - Distance to the city centre.
- Real cost of buying: price + purchase tax (ITP: Madrid 6 %, Comunitat Valenciana 9 %, Andalucía 7 %; new build: IVA 10 % + AJD of the region) + about 2.500 € notary and registry.

## Objective scoring (0–100)
Each criterion gives 0–100 on a fixed scale that is the same for all cities. The final score is the weighted mean (Alto = 3, Medio = 2, Bajo = 1, No cuenta = 0). Criteria that do not apply to a city are left out for it. Default weights:
1. Airport, average time with traffic: 15 min = 100, 60 min = 0 (Medio).
2. Public hospital (60 %) + centro de salud (40 %) (Medio).
3. Size: 100 m² = 0, 250 m² or more = 100 (Alto).
4. Type: ático/dúplex 100, casa 70, piso 30 (Medio).
5. Schools: nearest public school + number within 1 km (Medio).
6. Supermarket: 300 m = 100, 1,5 km = 0 (Medio).
7. Nature: river or sea at 300 m = 100, at 5 km = 0, plus park hectares (Alto).
8. Escuela infantil: 400 m = 100, 1,5 km = 0 (Medio).
9. Parks and green areas (Alto).
10. Commute to the office, Madrid only: 20 min = 100, 60 min = 0 (Medio).
11. Price: 250.000 € = 100, 450.000 € = 0 (Alto).
12. Public transport: 1 option 40, 2 options 75, train + metro + bus 100 (Medio).
13. Distance to the city centre: 5 km = 100, 40 km = 0 (Bajo).
Optional criteria, off by default and switchable on: bedrooms (3 = 0, 4 = 70, 5+ = 100), outdoor space, garage, ready to move in, beach.

## What we like: calibrate on our favourite listings
These 5 Idealista listings are the kind of home we like. Open them, read the text and look at every photo:
- https://www.idealista.com/inmueble/112442926/
- https://www.idealista.com/inmueble/112789395/
- https://www.idealista.com/inmueble/113030567/
- https://www.idealista.com/inmueble/111679702/
- https://www.idealista.com/inmueble/112188991/
Work out what they have in common (for example: ático or top floor with a large, usable private terrace; urbanización with pool, green areas and portería; garage and trastero; bright interior; views). Then add these "lo que os gusta" criteria, scored from the description and the photos of every listing:
- Large private terrace or garden (Alto).
- Urbanización with pool, green or play areas, portería, sports or barbecue (Alto).
- Light and views: luminosa, exterior, views, south orientation, high floor or ático (Alto).
- Photos: measured on each listing's first photos (interior brightness, share of outdoor photos, sky) (Medio).
- Trastero (Bajo).
- Your own visual review (Medio): look at the photos of the ~50 best candidates and give each a 1–5 score with a one-line note of what you see. Flag photos that look like renders.
Combine them into a "parecido a vuestros favoritos" index scaled so the favourites average about 90, and tell me what each favourite scores.

## The dashboard
One interactive web page, published so I can share it, and also saved as a file I can open offline:
- City selector (all four or one city), with a comparison table (listings, houses, 4+ bedrooms, median price, median €/m², tax, median total with costs) and a few short cards about the main zones of each city.
- Filters: only those that meet all requirements (on by default), type, zone, municipality, max price, near the beach, near the airport, only new listings, plus sorting options (score, price, total cost, €/m², size, "parecido a favoritos", distance to airport/office/beach/centre).
- Map with a recognisable basemap (streets, municipality outlines, coast, rivers, place names), a marker per home coloured by score, and the office and airport as references.
- One card per home: rank and score next to title and price; total cost with taxes; m², €/m², bedrooms and bathrooms; airport and office times; transport chips; nearby services with distances; the "parecido a favoritos" index with your photo notes; a collapsible "Por qué tiene X puntos" breakdown, criterion by criterion; tags (Nueva, price drop, Luminosa, reform, DANA flood zone in Horta Sud, etc.); and links to every portal listing, Google Maps and Street View.
- An editable weights panel ("Sistema de puntuación") that recalculates the ranking instantly, with a button to restore my weights.
- A short note at the top on sources, check date, what was excluded and why.

## Deliverables
1. The published dashboard.
2. Save the dashboard and all data and scripts to my project folder (G:\My Drive\18- Projects\03 House finder, with the data in "datos") so it can be updated later.
3. A short summary in the chat: how many homes meet everything per city, the top 10 overall, the best options per city and per type (casa / ático / piso), and anything I should watch out for.
Then, whenever I say "update all houses and update dashboard": recheck availability and prices, add listings published since the last check, recompute everything and republish to the same link.
