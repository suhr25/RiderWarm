# Setup and operations

AWS deployment is paused at the owner's request. These steps are prepared for the later AWS phase. Do not describe the application as deployed until the URL is tested on a real phone.

## Real OSM ingestion

The fetch script needs only Python's standard library. It runs four separate category queries per state, one at a time, with at least two seconds between requests, exponential backoff, and Retry-After handling. It supports all 36 states/UTs. Missing state boundaries are errors rather than a silently successful empty dataset.

```sh
python infra/seed/ingest_osm.py --states Delhi Haryana Maharashtra
python -m unittest discover -s infra/seed -p "test_*.py"
# Inspect raw responses, original OSM node links, and ingestion_report.json first.
python infra/seed/ingest_osm.py
# Re-filter cached raw data without calling Overpass:
python infra/seed/ingest_osm.py --cached-only
```

Results are written to `infra/seed/india_osm_shelters.json`. `raw/<state>.json` contains every complete original response and the exact query. Interrupted runs resume from category checkpoints. The report identifies failed queries and fully queried states. No target count is enforced. Empty categories can be genuine; inspect them. Food locations need explicit late hours, railway stations need an explicit shelter/covered tag, and missing names remain missing instead of receiving invented business names. No opening-hours interpreter attempts to infer ambiguous syntax.

## AWS prerequisites, later phase

Configure an AWS profile, choose a deployment account and region, and agree to resource costs before deployment. No credentials belong in the repository. Use an existing SSO profile locally and GitHub OIDC in CI. The GitHub Actions deployment is `workflow_dispatch` only and is not triggered by pushes.

Amplify needs a repository connection credential for first provisioning. Store a narrowly scoped repository token in a pre-existing Secrets Manager secret. Pass only the secret name to CDK. Do not pass a token through a command argument or commit it. Confirm that the chosen Next.js version is supported by Amplify's build image and Hosting compute before proceeding; the local build is not evidence of Amplify compatibility.

```sh
npm ci
aws sts get-caller-identity --profile YOUR_PROFILE
# Set AWS_PROFILE and AWS_REGION in your shell; ap-south-1 is the stack default.
npx cdk bootstrap aws://ACCOUNT_ID/ap-south-1 --app "npx tsx infra/cdk/app.ts"
cd infra/cdk
npm run synth
npm run deploy -- --require-approval broadening -c repository=https://github.com/suhr25/RiderWarm -c githubTokenSecretName=YOUR_SECRET_NAME --outputs-file ../../outputs.json
```

The stack provisions the Amplify app and main branch, HTTP API, Lambda, retained DynamoDB table and GSI, retained private S3 bucket, CloudFront OAC, seven-day logs, and an empty Cognito pool. It does not provision SNS. Run an Amplify release job after repository connection. The branch receives `NEXT_PUBLIC_API_URL` from CDK. CORS derives from the created Amplify domain; optional `-c localDev=true` also permits localhost. A custom domain requires `-c webOrigin=https://YOUR_DOMAIN` and a deliberate domain setup.

```sh
aws amplify start-job --app-id APP_ID_FROM_OUTPUTS --branch-name main --job-type RELEASE
python -m pip install -r infra/seed/requirements.txt
python infra/seed/load_dynamo.py --dry-run
python infra/seed/load_dynamo.py --profile YOUR_PROFILE --region ap-south-1
```

The loader validates the seed and uses batch writes in groups of at most 25, with unprocessed-key/write backoff. Existing shelter records are skipped, preserving their ratings. Run one loader at a time; batch writes are not conditional. Seed refresh does not overwrite changed existing metadata. Plan a separate reviewed metadata update job for that purpose.

## Verification before release

Check type safety, API tests, Python tests, production build, template synthesis, and dependency audit. On AWS, verify HTTP CORS, a real nearby query across cell edges, S3 PUT from the Amplify origin, source links, rating duplicate handling, and counts against the table. On an actual phone over HTTPS, verify permission denial, fresh GPS, camera capture, installability, offline messaging, Hindi display, navigation, and a complete contribution/visit/rating journey. Confirm image upload headers against the actual S3 presign response.

The final release tag is intentionally deferred until live AWS and phone verification. Use conventional commits with no co-author trailer. After successful release checks, create and push the annotated `v1.0` tag.

## CI configuration

GitHub repository variables: `AWS_REGION`, `AWS_DEPLOY_ROLE_ARN`, `AMPLIFY_GITHUB_TOKEN_SECRET`. The OIDC role trusts only this repository's main branch. Its infrastructure is in `infra/cdk/github-oidc.ts`; the workflow does not create it automatically. After CDK bootstrapping, deploy the access stack locally with the owner's AWS profile:

```sh
cd infra/cdk
npx cdk --app "npx tsx github-oidc.ts" deploy RiderWarmGitHubAccess
# If this account already has the GitHub OIDC provider, add -c oidcProviderArn=ITS_ARN.
```

Set `AWS_DEPLOY_ROLE_ARN` to the stack output. The role can assume only the standard bootstrap roles in the chosen account/region and start/read Amplify release jobs. CDK's bootstrap execution role defines the eventual infrastructure privileges. Review those bootstrap privileges before AWS deployment. Keep the repository connection secret in AWS Secrets Manager. The automated deployment assumes bootstrapping and this trust role already exist.

## Operational limits

S3 public access is blocked. Uploads are token-scoped with short-lived presigns, maximum content size, freshness checks, image signature validation, and one-use claims. The browser's `capture` hint does not enforce camera provenance on every browser. Raw photos may retain EXIF; add stripping and moderation before broad public launch. Orphan uploads have no automatic deletion because an indiscriminate lifecycle rule could delete legitimate community photos. Add a reconciliation job before scaling.

Logs omit request bodies, bearer tokens, and rider coordinates. Device token hashes in DynamoDB remain pseudonymous data. Define a deletion/retention policy and a report flow before public launch. The current implementation is a hackathon foundation, not a certified safety service.
