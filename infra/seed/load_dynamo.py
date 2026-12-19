#!/usr/bin/env python3
"""Idempotently load the real seed without overwriting live ratings or community spots."""
import argparse
import datetime as dt
from decimal import Decimal
import json
import pathlib
import random
import time

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--file', type=pathlib.Path, default=pathlib.Path(__file__).with_name('india_osm_shelters.json'))
    parser.add_argument('--table', default='riderwarm')
    parser.add_argument('--region', default='ap-south-1')
    parser.add_argument('--profile')
    parser.add_argument('--dry-run', action='store_true')
    args = parser.parse_args()
    nodes = json.loads(args.file.read_text(encoding='utf-8'), parse_float=Decimal)
    if not isinstance(nodes, list):
        raise ValueError('Expected a list of genuine OSM nodes')
    now = dt.datetime.now(dt.timezone.utc).isoformat()
    items, seen = [], set()
    for node in nodes:
        if node.get('source') != 'osm' or not isinstance(node.get('osm_id'), int) or len(node.get('geohash', '')) != 7:
            raise ValueError('Invalid source, node ID, or geohash')
        osm_type=node.get('osm_type','node')
        if osm_type not in ('node','way','relation'):
            raise ValueError('Invalid OSM element type')
        source_key=(osm_type,node['osm_id'])
        if source_key in seen:
            continue
        seen.add(source_key)
        item = {k: v for k, v in node.items() if v is not None and k not in ('id', 'geohash')}
        source_id=f'osm-{node["osm_id"]}' if osm_type=='node' else f'osm-{osm_type}-{node["osm_id"]}'
        item.update(PK=f'SHELTER#{source_id}', SK='META', GSI1PK=node['geohash'][:5], GSI1SK=node['geohash'], rating_sum=0, rating_avg=0, rating_count=0, created_at=now)
        items.append(item)
    print(f'Validated {len(items)} genuine OSM records.')
    if args.dry_run:
        return
    import boto3
    from boto3.dynamodb.types import TypeSerializer
    serializer = TypeSerializer()
    session = boto3.Session(profile_name=args.profile, region_name=args.region)
    client = session.client('dynamodb')
    written = 0
    for start in range(0, len(items), 25):
        chunk = items[start:start+25]
        keys = [{'PK': {'S': item['PK']}, 'SK': {'S': 'META'}} for item in chunk]
        existing = set()
        pending_keys = {args.table: {'Keys': keys, 'ProjectionExpression': 'PK', 'ConsistentRead': True}}
        for attempt in range(10):
            response = client.batch_get_item(RequestItems=pending_keys)
            existing.update(item['PK']['S'] for item in response.get('Responses', {}).get(args.table, []))
            pending_keys = response.get('UnprocessedKeys', {})
            if not pending_keys:
                break
            time.sleep(min(2 ** attempt, 30) + random.random())
        if pending_keys:
            raise RuntimeError('Could not check existing records; no records from this batch were overwritten')
        pending = {args.table: [{'PutRequest': {'Item': {k: serializer.serialize(v) for k, v in item.items()}}} for item in chunk if item['PK'] not in existing]}
        if not pending[args.table]:
            continue
        count = len(pending[args.table])
        for attempt in range(10):
            response = client.batch_write_item(RequestItems=pending)
            pending = response.get('UnprocessedItems', {})
            if not pending:
                break
            time.sleep(min(2 ** attempt, 30) + random.random())
        if pending:
            raise RuntimeError('DynamoDB still has unprocessed writes. Rerun the loader to resume.')
        written += count
        print(f'Loaded {written} new records', flush=True)
    print(f'Finished. {written} new records written; existing records retained. Run one loader at a time.')

if __name__ == '__main__':
    main()
