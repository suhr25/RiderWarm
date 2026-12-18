# RiderWarm submission draft

**Not ready to submit.** AWS deployment is paused at the owner's request. The live URL, real-phone verification, populated table, human translation review, public video, and final v1.0 release remain pending. Complete-country ingestion has produced 4,655 real OSM nodes across completed queries for all 36 states/UTs, but those records have not been loaded into DynamoDB. This document contains the required final wording, including claims that must become true before it is pasted into a form. Do not submit this draft as completed work.

## Project

RiderWarm: a little warmth, a longer way.

Delivery riders need practical places to pause between orders in winter. RiderWarm is a free, platform-agnostic Progressive Web App for finding real openly mapped rest points and contributing new ones from the road. It supports English and Hindi, large touch targets, source attribution, navigation, visits, and rider ratings.

The application searches DynamoDB using geohash cells and Haversine distance. It shows a small set of nearby places, clearly labeling straight-line travel estimates. An OSM record does not guarantee warmth, access, current hours or rider acceptance. Community places require a fresh device-reported geolocation stamp and an uploaded photo and remain unverified.

AWS Amplify hosts the app; API Gateway HTTP API routes to Node.js 22 Lambda; DynamoDB stores shelter, visit and rating records; S3 and CloudFront handle photos; CloudWatch holds structured logs. A Cognito pool is provisioned for a future shopkeeper verification flow. Notifications and shopkeeper verification are not presented as completed features.

The owner approved moving from Next.js 14 to a patched current Next.js release and from deprecated Lambda Node.js 20 to Node.js 22. Coverage is calculated from real database items. No fabricated data, testimonials, usage counters, or delivery-platform partnerships appear in the product.

## Required final statements

All geographic data in the seed set is sourced from OpenStreetMap and is traceable per node to its original OSM contributor. Rider-contributed spots are stored with a geolocation stamp from the device and a photo. No data in this submission is fabricated, illustrative, or inferred.

OpenStreetMap coverage in India is uneven. Metropolitan areas are well-represented; small-town and rural coverage is thinner. The rider-add feature is designed to close this gap organically.

This project has no affiliation with any delivery platform. It is unbranded and free. Partnership conversations would be a post-hackathon step.

The demo video shows the live deployed application. No frames are mockups.

## Links and evidence to complete

- Live Amplify PWA: pending deployment and real-phone verification
- Public GitHub repository: https://github.com/suhr25/RiderWarm
- Public demo video: pending filming and upload
- Populated DynamoDB table: pending AWS phase and verified real seed
- Real current coverage: pending successful ingestion and database query; do not insert a target number
- Tagged v1.0 commit: pending release verification
- Hackathon build-window eligibility and submission deadline: owner must verify against official event rules

Keep the deployed table and application running through judging. Add only verifiable claims from the actual deployed build and recorded demonstration.
