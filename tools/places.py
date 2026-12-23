# Builds web/places.mjs from two public downloads, given as arguments:
#   cities-municipalities.json and barangays.json from https://psgc.gitlab.io/api/ (names and codes of the Philippine Standard Geographic Code)
#   a Wikidata table (CC0) with the columns code, c (point), p (population), d (date), for items with property P988
import csv, json, re, sys
from collections import defaultdict
FIELDS = {'Cavite Mission': ['Cavite'], 'Mindoro Island Mission': ['Occidental Mindoro', 'Oriental Mindoro'], 'Palawan Mission': ['Palawan'],
          'South-Central Luzon Conference': ['Batangas', 'Laguna', 'Marinduque', 'Quezon'],
          'Southern Luzon Mission': ['Albay', 'Camarines Norte', 'Camarines Sur', 'Catanduanes', 'Masbate', 'Sorsogon']}
provinces, towns, villages, table, out = sys.argv[1:6]
code_of = {x['name']: x['code'] for x in json.load(open(provinces))}
inside, facts = defaultdict(list), defaultdict(list)
for x in json.load(open(villages)): inside[x.get('cityCode') or x.get('municipalityCode')].append(x['name'].replace('|', ' '))
for r in csv.DictReader(open(table)): facts[r['code']].append(r)
lines, total = [], defaultdict(int)
for field, provinces_in in FIELDS.items():
    for province in provinces_in:
        for t in sorted((x for x in json.load(open(towns)) if x['provinceCode'] == code_of[province]), key=lambda x: x['name']):
            rows = facts[t['psgc10DigitCode']] or facts[t['code']]
            people = {int(float(r['p'])) for r in rows if r['d'].startswith('2024-07-01')}
            lon, lat = re.findall(r'-?[\d.]+', next(r['c'] for r in rows if r['c']))
            assert len(people) == 1, (t['name'], people)
            name = re.sub(r'^City of (.*)$', r'\1 City', t['name']); total[province] += (n := people.pop())
            # A town can have two barangays with one name, so the second one gets a number.
            names, seen = [], defaultdict(int)
            for b in sorted(inside[t['code']]): seen[b] += 1; names.append(b + (f' ({seen[b]})' if seen[b] > 1 else ''))
            lines.append(json.dumps([t['psgc10DigitCode'], name, province, field, round(float(lat), 3), round(float(lon), 3), n, '|'.join(names)], ensure_ascii=False, separators=(',', ':')))
open(out, 'w').write('''// The cities and municipalities in the 14 provinces of the Southern Luzon Philippine Union Mission, made by tools/places.py.
// Names, codes and barangays: Philippine Standard Geographic Code, through https://psgc.gitlab.io/api/. Location and population on 1 July 2024 (census): Wikidata, CC0.
// Provinces of each mission: Adventist Yearbook. Nothing here says where a church or a member is.
export const PLACES = [
''' + ',\n'.join(lines) + '''
].map(([code, name, province, field, lat, lon, people, barangays]) => ({ code, name, province, field, lat, lon, people, barangays: barangays.split('|') }));
''')
print(len(lines), dict(total), sum(total.values()))
