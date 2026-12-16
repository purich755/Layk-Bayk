import urllib.request, urllib.parse, json, time
qs = ['парк Победы, Уфа', 'Тропа здоровья, Уфа', 'Уфимское ожерелье', 'парк Воронки, Уфа', 'Горсовет, Уфа', 'улица Рихарда Зорге, Уфа', 'Лесопарк, Уфа, Октябрьский район']
res = {}
for q in qs:
    u = 'https://nominatim.openstreetmap.org/search?' + urllib.parse.urlencode({'q': q, 'format': 'jsonv2', 'limit': 5, 'viewbox': '55.85,54.85,56.15,54.65', 'bounded': 1})
    r = json.load(urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'static-map-build/1.0', 'Accept-Language': 'ru'})))
    res[q] = r
    print('==', q)
    for x in r: print('  ', x['display_name'][:110], x['lat'][:8], x['lon'][:8], x.get('type'), x.get('category'))
    time.sleep(1.2)
json.dump(res, open('raw/osm/geocode.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)
