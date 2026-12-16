import urllib.request, urllib.parse, json, sys
Q = """[out:json][timeout:60];
(
 nwr["name"~"Победы|Воронки|ожерелье|Ожерелье|Тропа здоровья|Горсовет|Зорге"](54.72,55.95,54.79,56.06);
 nwr["leisure"="park"](54.735,55.975,54.78,56.03);
);
out tags center;"""
for url in ["https://maps.mail.ru/osm/tools/overpass/api/interpreter", "https://overpass.kumi.systems/api/interpreter", "https://overpass-api.de/api/interpreter"]:
    try:
        req = urllib.request.Request(url, data=urllib.parse.urlencode({'data': Q}).encode(), headers={'User-Agent': 'static-map-build/1.0'})
        d = json.load(urllib.request.urlopen(req, timeout=90)); break
    except Exception as e: print(url, e)
json.dump(d, open('raw/osm/names.json', 'w', encoding='utf8'), ensure_ascii=False)
seen = set()
for e in d['elements']:
    t = e.get('tags', {}); c = e.get('center') or {'lat': e.get('lat'), 'lon': e.get('lon')}
    k = (t.get('name'), e['type'])
    if k in seen: continue
    seen.add(k)
    print(e['type'], t.get('name'), t.get('highway') or t.get('leisure') or t.get('landuse') or t.get('natural') or t.get('route') or '', round(c['lat'] or 0, 5), round(c['lon'] or 0, 5))
