# Brookefield coverage enrichment

This snapshot contains 3,286 real OSM elements from a 12 km query around the original [Brookefield locality node](https://www.openstreetmap.org/node/378717492). The anchor response supplies the actual query center. The local snapshot contains 597 mapped candidates within 3 km of that anchor; the original national strict-hours/node-only seed contained 70 within the same radius. Live app totals are queried from DynamoDB and are not read from this document.

The owner explicitly approved including OSM ways/relations and unknown opening hours on December 19, 2026. The snapshot includes 2,948 nodes, 336 ways and 2 relations. Records are deduplicated by element type and ID. Existing database nodes are not overwritten by the loader.

Food places, petrol pumps and mapped shelters are no longer discarded just because opening hours are missing. Explicit private/no access and disused objects are excluded. Gurudwaras and explicitly covered/sheltered railway stations are also included. These are mapped candidates, not verified rider rest points; access, opening, seating and warmth are not inferred. A mapped area's coordinate is its OSM-provided center, not a claimed entrance or device GPS stamp.

All geographic data is © OpenStreetMap contributors, available under ODbL 1.0. Each entry preserves `osm_type` and `osm_id` so it links to `https://www.openstreetmap.org/<type>/<id>`. Raw responses preserve all returned source metadata. See [data license](../../DATA_LICENSE.md).

Reproduce or resume this snapshot:

```sh
python infra/seed/enrich_osm.py --anchor-node 378717492 --state Karnataka --slug brookefield-bengaluru
python infra/seed/load_dynamo.py --file infra/seed/enrichment/brookefield-bengaluru/shelters.json --dry-run
```

No fictional businesses, usage numbers, ratings, or visits are added. The rest of India retains the original strict national seed until separately enriched. Absence from OSM can still leave real local places missing.
