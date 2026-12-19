# Brookefield discovery fix, December 19, 2026

The user reported sparse and irrelevant results around Brookefield, Bengaluru. Inspection found three separate causes: the client requested only three results, the original national seed required unusually strict opening-hours tags, and only OSM nodes were ingested. The owner approved adding mapped areas and places with unknown hours, retaining explicit source/access labels.

## Live verification

Search center: the real [OSM Brookefield locality node](https://www.openstreetmap.org/node/378717492), rather than an invented device location. Search radius: 3 km.

| Measurement                                                | Verified result |
| ---------------------------------------------------------- | --------------: |
| Original database candidates within 3 km                   |              70 |
| Original client result cap                                 |               3 |
| Expanded database candidates within 3 km                   |             597 |
| New initial result page                                    |              20 |
| Last-page offset                                           |             580 |
| Actual last-page records                                   |              17 |
| New real records added across the 12 km enrichment region  |           3,018 |
| Existing records preserved by the loader                   |             268 |
| Total mapped records in the live database after enrichment |           7,673 |

These are deployment verification snapshots from the source files, loader and real API queries, not hardcoded UI statistics. App result totals are computed from DynamoDB query matches. The last page returned no next offset; first and second page IDs were checked for duplicates. A real area detail linked to [OSM way 98192078](https://www.openstreetmap.org/way/98192078) and correctly reported an OSM center coordinate.

## Behavior

The app shows 20 nearest matching places, with Show more places for subsequent pages. It no longer limits the map/list to three entries. It displays the loaded and total matching records from the live API. Markers use category icons, and readable names appear at closer zoom levels with overlap avoidance. Additional result cards scroll without making the desktop map indefinitely tall.

The local enrichment is source-controlled under `infra/seed/enrichment/brookefield-bengaluru`. Raw OSM responses, the original locality anchor, element types, IDs, coordinates and timestamps are preserved. Node IDs retain their original record keys. Ways/relations use separate type-prefixed keys, so identical numeric IDs cannot collide. Existing records and ratings were not overwritten.

Unknown hours remain unknown. Rider permission, warmth, seating and safety are not inferred. Area markers are identified as mapped centers, not entrances or device location stamps. This broader coverage is local to the enriched Bengaluru region; other parts of India retain the original national seed until separately enriched. Real places absent from OSM can still be missing.
