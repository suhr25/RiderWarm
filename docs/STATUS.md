# Project status

Core AWS deployment completed. Live app: https://main.d2d7anductdaye.amplifyapp.com. Live API: https://o4ocw49wne.execute-api.ap-south-1.amazonaws.com. Photo delivery remains blocked by AWS CloudFront account verification.

December 19 coverage update: the original 4,655 records were retained and 3,018 real Brookefield-region candidates were added, bringing live database coverage to 7,673 records. The verified 3 km Brookefield query increased from 70 to 597 matches. The client now pages through results instead of showing only three. The owner approved OSM ways/relations and unknown-hours places with explicit uncertainty labels. See [coverage verification](BROOKEFIELD_COVERAGE.md).

## Completed GitHub phase

- English/Hindi PWA with Leaflet/OSM map, geolocation handling, nearby listings, detail/source screen, photo contribution form, visit/rating flow, and live-query coverage UI.
- Lambda API with geohash proximity search, token-scoped photo presigns, image/type/size checks, fresh location-stamp validation, atomic photo claims, atomic ratings, visit markers, and paginated live coverage counts.
- Deployed `RiderWarmBackend`: Amplify static hosting, Lambda, HTTP API, seven-day logs, and the retained DynamoDB table. The full-stack CloudFront attempt rolled back; optional GitHub OIDC access remains undeployed.
- Manual-only AWS deployment workflow and automatic verification workflow.
- Resumable real OSM ingestion, original per-state raw responses, seven-character geohashes, node-ID deduplication, source links, data license, and a database loader with a no-AWS dry run.
- A completed seed snapshot with 4,655 real nodes, 36 fully queried states/UTs, and zero failed queries. The original 20,000 to 80,000 estimate was not enforced. Query categories require explicit tags; this dataset does not imply comprehensive real-world availability.
- Setup guide, editable architecture diagram and SVG export, shot-by-shot demo plan, and an honestly marked submission draft.

## Verification evidence

- Production Next.js build passed locally.
- Workspace TypeScript checks passed.
- Twelve API/domain tests passed, including nearby pagination without a three-result cap and correct area source links in GSI projections.
- Six Python ingestion tests passed, including unknown-hours preservation, distinct area IDs and rejection of explicitly restricted or unlocated features. The loader's dry run validates real source records without AWS credentials.
- Six browser checks passed across desktop and mobile viewports: map initialization, honest disconnected states, attribution, no horizontal overflow, persistent Hindi, contribution photo gating, modal behavior, and no fabricated coverage totals.
- Dependency installation/audit reported zero vulnerabilities after the approved framework upgrades.
- GitHub verification succeeded on the app/test commit and subsequent OIDC-infrastructure commit. New commits trigger the same checks; consult the [Actions page](https://github.com/suhr25/RiderWarm/actions) for their actual status.

Tests use clearly labeled, isolated fixtures. They never create application listings, production data, testimonials, usage numbers, or seed entries. Browser viewport emulation is not real-phone verification.

## Pending AWS and release phase

AWS access, CDK bootstrap, core deployment and loading all 4,655 real OSM records are complete. The live coverage query returned 4,655 records across 31 states with qualifying data. Read-only nearby queries returned real node-linked places; public hosting returned HTTP 200 and API CORS accepted the exact Amplify origin. No synthetic visits, ratings, photos or community places were created during verification.

Pending: AWS CloudFront account verification and working photo delivery; camera/photo contribution verification; real-phone checks; independent Hindi review; install/offline checks; public demo recording and upload; completed submission links; final v1.0 release tag. The browser helper failed during live inspection, so HTTP/API checks do not establish full live-browser or real-phone verification. The prepared Support request remains unsent at the owner's request.

Shopkeeper claims, content moderation, photo EXIF stripping, reporting/deletion workflows, stronger abuse controls, notifications, and guaranteed route-based short detours remain limitations or future work. The app does not claim them as completed features.
