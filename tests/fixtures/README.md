# Populated-result layout fixtures

These two JSON files are read-only captures of the deployed DynamoDB-backed API near the original OSM Brookefield locality node, collected on December 19, 2026. They preserve actual business names, source URLs, distances and result totals returned by the API. They are isolated test fixtures, not fallback application data or a demo dataset.

The layout tests intercept a reserved invalid test origin; they never write visits, ratings, photos or shelters to production. Their geolocation emulation is only for browser testing, not evidence of physical presence or real-phone verification. Test screenshots are not demo-video frames.

Geographic data is © OpenStreetMap contributors, under ODbL 1.0. Each source URL links to its original OSM element. See `infra/seed/DATA_LICENSE.md`.
