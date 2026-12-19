"""Fetch real local rest candidates, including OSM areas. No inferred opening/access claims."""
import argparse
import datetime as dt
import json
from pathlib import Path
import time
from ingest_osm import query, atomic_json, geohash

ROOT=Path(__file__).resolve().parent

def normalize_feature(feature,state):
    tags=feature.get('tags',{})
    kind=feature.get('type')
    if kind not in ('node','way','relation') or tags.get('access') in ('private','no') or tags.get('disused')=='yes':
        return None
    amenity=tags.get('amenity','')
    if amenity in ('restaurant','cafe','fast_food','food_court'):
        category='tea_stall' if tags.get('cuisine')=='tea' else ('restaurant' if amenity=='food_court' else amenity)
    elif amenity=='fuel': category='petrol_pump'
    elif amenity=='shelter': category='rest_point'
    elif amenity=='place_of_worship' and tags.get('religion')=='sikh': category='gurudwara'
    elif tags.get('railway')=='station' and (tags.get('shelter')=='yes' or tags.get('covered')=='yes'): category='railway'
    else: return None
    point=feature if kind=='node' else feature.get('center',{})
    if 'lat' not in point or 'lon' not in point: return None
    addresses={k:v for k,v in tags.items() if k.startswith('addr:')}
    return {'id':f'osm-{feature["id"]}' if kind=='node' else f'osm-{kind}-{feature["id"]}',
        'source':'osm','osm_id':feature['id'],'osm_type':kind,
        'lat':point['lat'],'lng':point['lon'],'coordinate_kind':'osm_node' if kind=='node' else 'osm_center',
        'name_en':tags.get('name:en') or tags.get('name') or tags.get('name:hi',''),
        'name_hi':tags.get('name:hi',''),'type':category,'amenity':amenity,
        'opening_hours':tags.get('opening_hours',''),'address_tags':addresses,
        'address':', '.join(addresses[k] for k in ('addr:housenumber','addr:street','addr:suburb','addr:city','addr:postcode') if k in addresses),
        'state':state,'verified':False,'discovery_basis':'mapped_candidate',
        'geohash':geohash(point['lat'],point['lon']),
        'osm_version':feature.get('version'),'osm_timestamp':feature.get('timestamp')}

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--anchor-node',type=int,required=True)
    p.add_argument('--state',required=True)
    p.add_argument('--slug',required=True)
    p.add_argument('--radius',type=int,default=12000)
    p.add_argument('--endpoint',default='https://ovp.dresel.systems/api-as/interpreter')
    args=p.parse_args()
    if not 1000<=args.radius<=20000: p.error('radius must be between 1000 and 20000 metres')
    directory=ROOT/'enrichment'/args.slug
    directory.mkdir(parents=True,exist_ok=True)
    user_agent='RiderWarm/1.1 (manual local OSM coverage improvement)'
    anchor_file=directory/'anchor.json'
    if not anchor_file.exists():
        raw=query(args.endpoint,f'[out:json][timeout:60];node({args.anchor_node});out meta;',user_agent)
        atomic_json(anchor_file,raw)
        time.sleep(2)
    raw=json.loads(anchor_file.read_text(encoding='utf-8'))
    anchor=next(n for n in raw['elements'] if n.get('type')=='node' and n['id']==args.anchor_node)
    lat,lng=anchor['lat'],anchor['lon']
    selectors={
        'food_fuel_shelter':'["amenity"~"^(restaurant|cafe|fast_food|food_court|fuel|shelter)$"]',
        'gurudwaras':'["amenity"="place_of_worship"]["religion"="sikh"]',
        'railway_shelter':'["railway"="station"]["shelter"="yes"]',
        'railway_covered':'["railway"="station"]["covered"="yes"]',
    }
    items={}
    for name,selector in selectors.items():
        cached=directory/(name+'.json')
        if not cached.exists():
            q=f'[out:json][timeout:180];nwr(around:{args.radius},{lat},{lng}){selector};out center meta;'
            print('Fetching '+name,flush=True)
            response=query(args.endpoint,q,user_agent)
            atomic_json(cached,{'query':q,'endpoint':args.endpoint,'fetched_at':dt.datetime.now(dt.timezone.utc).isoformat(),'response':response})
            time.sleep(2)
        data=json.loads(cached.read_text(encoding='utf-8'))
        for feature in data['response']['elements']:
            item=normalize_feature(feature,args.state)
            if item: items[(item['osm_type'],item['osm_id'])]=item
    output=list(items.values())
    atomic_json(directory/'shelters.json',output)
    atomic_json(directory/'report.json',{'anchor_osm_node':args.anchor_node,'anchor_name':anchor.get('tags',{}).get('name',''),'lat':lat,'lng':lng,'radius_m':args.radius,'count':len(output),'osm_types':{kind:sum(n['osm_type']==kind for n in output) for kind in ('node','way','relation')},'generated_at':dt.datetime.now(dt.timezone.utc).isoformat(),'access_verified':False,'hours_inferred':False})
    print(f'Saved {len(output)} real mapped candidates to {directory / "shelters.json"}',flush=True)

if __name__=='__main__': main()
