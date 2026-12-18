#!/usr/bin/env python3
"""Fetch genuine OSM nodes. Standard library only. Never generate substitute data."""
import argparse
import datetime as dt
import json
import pathlib
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent
STATES = {
 'Andaman and Nicobar Islands':'IN-AN','Andhra Pradesh':'IN-AP','Arunachal Pradesh':'IN-AR',
 'Assam':'IN-AS','Bihar':'IN-BR','Chandigarh':'IN-CH','Chhattisgarh':'IN-CT',
 'Dadra and Nagar Haveli and Daman and Diu':'IN-DH','Delhi':'IN-DL','Goa':'IN-GA',
 'Gujarat':'IN-GJ','Haryana':'IN-HR','Himachal Pradesh':'IN-HP','Jammu and Kashmir':'IN-JK',
 'Jharkhand':'IN-JH','Karnataka':'IN-KA','Kerala':'IN-KL','Ladakh':'IN-LA','Lakshadweep':'IN-LD',
 'Madhya Pradesh':'IN-MP','Maharashtra':'IN-MH','Manipur':'IN-MN','Meghalaya':'IN-ML',
 'Mizoram':'IN-MZ','Nagaland':'IN-NL','Odisha':'IN-OR','Puducherry':'IN-PY','Punjab':'IN-PB',
 'Rajasthan':'IN-RJ','Sikkim':'IN-SK','Tamil Nadu':'IN-TN','Telangana':'IN-TG','Tripura':'IN-TR',
 'Uttar Pradesh':'IN-UP','Uttarakhand':'IN-UT','West Bengal':'IN-WB'
}
CATEGORIES = {
 'fuel':'node(area.state)["amenity"="fuel"]["opening_hours"="24/7"]',
 'food':'node(area.state)["amenity"~"^(restaurant|cafe|fast_food)$"]["opening_hours"]',
 'gurudwara':'node(area.state)["amenity"="place_of_worship"]["religion"="sikh"]',
 'railway':'(node(area.state)["railway"="station"]["shelter"="yes"];node(area.state)["railway"="station"]["covered"="yes"]; )'
}

def geohash(lat, lng, precision=7):
    alphabet = '0123456789bcdefghjkmnpqrstuvwxyz'
    bounds = [[-180.0, 180.0], [-90.0, 90.0]]
    values, result, bit, value, axis = [lng, lat], '', 0, 0, 0
    while len(result) < precision:
        mid = sum(bounds[axis]) / 2
        value = value << 1
        if values[axis] >= mid:
            value |= 1
            bounds[axis][0] = mid
        else:
            bounds[axis][1] = mid
        axis = 1 - axis
        bit += 1
        if bit == 5:
            result += alphabet[value]
            bit, value = 0, 0
    return result

def late_hours(hours):
    # Only explicit hours qualify. Unknown syntax and sunrise/sunset are not inferred.
    for rule in hours.split(';'):
        rule = re.sub(r'"[^"\n]*"', '', rule).strip()
        if re.search(r'\b(off|closed)\b', rule):
            continue
        if '24/7' in rule:
            return True
        for sh, sm, eh, em in re.findall(r'(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})', rule):
            sh, sm, eh, em = map(int, (sh, sm, eh, em))
            if sh > 24 or eh > 24 or sm > 59 or em > 59 or (sh == 24 and sm != 0) or (eh == 24 and em != 0):
                continue
            start, end = sh * 60 + sm, eh * 60 + em
            if end >= 22 * 60 or end < start or start >= 22 * 60:
                return True
    return False

def atomic_json(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix('.tmp')
    temporary.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding='utf-8')
    temporary.replace(path)

def query(endpoint, query_text, user_agent):
    for attempt in range(5):
        try:
            req = urllib.request.Request(endpoint, data=urllib.parse.urlencode({'data': query_text}).encode(), headers={'User-Agent': user_agent})
            with urllib.request.urlopen(req, timeout=210) as response:
                result = json.load(response)
            if 'remark' in result:
                raise RuntimeError('Overpass returned an incomplete result: ' + result['remark'])
            if 'elements' not in result:
                raise RuntimeError('Overpass response has no elements')
            return result
        except (urllib.error.URLError, TimeoutError, RuntimeError, json.JSONDecodeError) as exc:
            if attempt == 4:
                raise
            retry = getattr(exc, 'headers', {}).get('Retry-After', '0')
            delay = max(15 * 2 ** attempt, int(retry) if retry.isdigit() else 0)
            print(f'Overpass retry in {delay}s: {exc}', file=sys.stderr, flush=True)
            time.sleep(delay)

def normalize(node, state):
    tags = node.get('tags', {})
    if node.get('type') != 'node' or 'lat' not in node or 'lon' not in node:
        return None
    amenity = tags.get('amenity', '')
    if amenity == 'fuel' and tags.get('opening_hours') == '24/7':
        kind = 'petrol_pump'
    elif amenity in ('restaurant', 'cafe', 'fast_food') and late_hours(tags.get('opening_hours', '')):
        kind = 'tea_stall' if tags.get('cuisine') == 'tea' else amenity
    elif amenity == 'place_of_worship' and tags.get('religion') == 'sikh':
        kind = 'gurudwara'
    elif tags.get('railway') == 'station' and (tags.get('shelter') == 'yes' or tags.get('covered') == 'yes'):
        kind = 'railway'
    else:
        return None
    address_tags = {k: v for k, v in tags.items() if k.startswith('addr:')}
    return {'id': f'osm-{node["id"]}', 'osm_id': node['id'], 'lat': node['lat'], 'lng': node['lon'],
            'name_en': tags.get('name:en') or tags.get('name') or tags.get('name:hi', ''),
            'name_hi': tags.get('name:hi', ''), 'type': kind, 'amenity': amenity,
            'opening_hours': tags.get('opening_hours', ''), 'address_tags': address_tags,
            'address': ', '.join(address_tags[k] for k in ('addr:housenumber','addr:street','addr:suburb','addr:city','addr:postcode') if k in address_tags),
            'state': state, 'source': 'osm', 'verified': False, 'geohash': geohash(node['lat'], node['lon']),
            'osm_version': node.get('version'), 'osm_timestamp': node.get('timestamp')}

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--states', nargs='+', choices=list(STATES), default=list(STATES))
    parser.add_argument('--endpoint', default='https://ovp.dresel.systems/api-as/interpreter')
    parser.add_argument('--user-agent', default='RiderWarm/1.0 (OSM shelter ingestion; manual hackathon run)')
    parser.add_argument('--cached-only', action='store_true', help='Re-filter saved responses without network access')
    parser.add_argument('--refresh', action='store_true')
    args = parser.parse_args()
    ROOT.joinpath('raw').mkdir(exist_ok=True)
    failed = []
    for state in args.states:
        raw_path = ROOT / 'raw' / (state.lower().replace(' ', '_') + '.json')
        cached = json.loads(raw_path.read_text(encoding='utf-8')) if raw_path.exists() and not args.refresh else {'state': state, 'queries': {}}
        for category, selector in CATEGORIES.items():
            if category in cached['queries'] or args.cached_only:
                continue
            print(f'Fetching {state}: {category}', flush=True)
            codes = {'IN-CT':'IN-CT|IN-CG','IN-OR':'IN-OR|IN-OD','IN-UT':'IN-UT|IN-UK','IN-TG':'IN-TG|IN-TS'}.get(STATES[state], STATES[state])
            query_text = f'[out:json][timeout:180];area["ISO3166-2"~"^({codes})$"]["admin_level"="4"]->.state;.state out tags;{selector};out meta;'
            try:
                response = query(args.endpoint, query_text, args.user_agent)
                if not any(element.get('type') == 'area' for element in response['elements']):
                    raise RuntimeError('State boundary not found. Inspect current OSM boundary tags before retrying.')
                cached['queries'][category] = {'query': query_text, 'endpoint': args.endpoint, 'fetched_at': dt.datetime.now(dt.timezone.utc).isoformat(), 'response': response}
                atomic_json(raw_path, cached)
            except Exception as exc:
                print(f'FAILED {state}/{category}: {exc}', file=sys.stderr, flush=True)
                failed.append(f'{state}/{category}')
            finally:
                time.sleep(2)  # Also pause between categories. Never parallelize Overpass calls.
    # Union every completed raw cache so a smoke run and later all-state run do not erase each other.
    unique, complete = {}, []
    for file in sorted((ROOT / 'raw').glob('*.json')):
        cached = json.loads(file.read_text(encoding='utf-8'))
        if set(cached['queries']) == set(CATEGORIES):
            complete.append(cached['state'])
        for category in cached['queries'].values():
            for node in category['response']['elements']:
                item = normalize(node, cached['state'])
                if item:
                    unique.setdefault(item['osm_id'], item)
    atomic_json(ROOT / 'india_osm_shelters.json', list(unique.values()))
    atomic_json(ROOT / 'ingestion_report.json', {'generated_at': dt.datetime.now(dt.timezone.utc).isoformat(), 'node_count': len(unique), 'complete_states': complete, 'failed_queries': failed, 'attribution': '© OpenStreetMap contributors', 'license': 'ODbL-1.0'})
    print(f'Saved {len(unique)} real OSM nodes. Completed state caches: {len(complete)}. Failed queries: {len(failed)}.', flush=True)
    if failed:
        sys.exit(1)

if __name__ == '__main__':
    main()
