# Geographic data provenance and license

The original national seed contains OSM nodes. Owner-approved local enrichment also contains ways and relations, retaining the source element type and ID. Area coordinates are OSM-provided centers, not inferred entrances. Source links must use the retained type rather than assuming every ID is a node.

Geographic seed records and raw Overpass responses are sourced from OpenStreetMap, © OpenStreetMap contributors.

OpenStreetMap data is available under the [Open Data Commons Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). See [OpenStreetMap's copyright and attribution page](https://www.openstreetmap.org/copyright). The derived geographic seed database is provided under ODbL 1.0. Preserve attribution and comply with the applicable database sharing requirements when redistributing it.

Each seed record retains its original OSM node ID. Inspect `https://www.openstreetmap.org/node/<osm_id>` for the current node and its history. An original contributor name is not invented or assigned by RiderWarm; original contributor information can be examined through OSM's node history. Raw responses preserve the source metadata returned by Overpass.

The generated `ingestion_report.json` records the actual count and completed states. Raw state files contain the query, fetch time, full response, and endpoint when recorded. Earlier smoke-test responses without an endpoint field came from `https://overpass-api.de/api/interpreter`. Later queries use the endpoint recorded in the cache.

The default endpoint is the Asia instance at `https://ovp.dresel.systems/api-as/interpreter`, documented in the [OSM public Overpass instance list](https://wiki.openstreetmap.org/wiki/Overpass_API#Public_Overpass_API_instances). It refreshes from regional extracts, so its freshness can differ from OSM's live editing database. Source timestamps remain in raw responses. Requests run serially with pauses; there is no live dependency on Overpass in the rider app.

Records document tagged geographic locations. They do not independently establish warmth, shelter quality, current opening, rider permission, or safety. No minimum dataset size is promised or enforced. A complete state query can legitimately return no qualifying nodes.
