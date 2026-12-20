"""Independent CSV oracle; no production readers or aggregation functions."""
import csv, json, hashlib
from pathlib import Path
from collections import defaultdict
root=Path(__file__).resolve().parents[2]
def read(name):
    with (root/'data'/f'{name}.csv').open() as f: return list(csv.DictReader(f))
songs=read('songs'); relations=read('song_artists'); credits=read('song_creators')
by_song=defaultdict(list)
for c in credits: by_song[c['song_id']].append(c)
categories=['all','lyrics','composition','lyrics_composition','arrangement']
cases=[]
for artist,pairs in [('G00001',[['C00001','C00028'],['C00028','C00009'],['C00006','C00035'],['C00015','C00028']]),('G00004',[['C00008','C00001'],['C00008','C00035']]),('G00005',[['C00008','C00009'],['C00006','C00035']])]:
    primary={r['song_id'] for r in relations if r['artist_id']==artist and r['role']=='primary'}
    source=[s for s in songs if s['song_id'] in primary]
    covered={s['work_id'] for s in source if s['version_type']=='cover'}
    for condition in [{'include_cover':'1'},{},{'include_cover':'1','year_from':'2023','year_to':'2024'},{'year_from':'2020'},{'include_cover':'1','year_from':'2026','year_to':'2026'}]:
        min_year=min(int(s['release_date'][:4]) for s in source)
        max_year=max(int(s['release_date'][:4]) for s in source)
        for key in ['year_from','year_to']:
            if key in condition: condition[key]=str(max(min_year,min(max_year,int(condition[key]))))
        evidence={cat:defaultdict(lambda:defaultdict(list)) for cat in categories}; pair_evidence=defaultdict(lambda:defaultdict(list))
        for s in source:
            if not condition.get('include_cover') and s['work_id'] in covered: continue
            roles=defaultdict(set)
            for c in by_song[s['song_id']]:roles[c['creator_id']].add(c['role'])
            year=int(s['release_date'][:4])
            for creator,rs in roles.items():
                for cat in categories:
                    if cat=='all' or cat in rs or cat=='lyrics_composition' and {'lyrics','composition'}<=rs:evidence[cat][creator][s['work_id']].append(year)
            ids=sorted(roles)
            for i,a in enumerate(ids):
                for b in ids[i:]:
                    if a==b and len(roles[a])<2:continue
                    pair_evidence[(a,b)][s['work_id']].append(year)
        def inside(year):return int(condition.get('year_from',0))<=year<=int(condition.get('year_to',9999))
        assigned={cat:{c:{w:min(ys) for w,ys in ws.items() if inside(min(ys))} for c,ws in entries.items()} for cat,entries in evidence.items()}
        pairs_={p:{w:min(ys) for w,ys in ws.items() if inside(min(ys))} for p,ws in pair_evidence.items()}
        pairs_={p:ws for p,ws in pairs_.items() if ws}
        for ids in pairs:
            creators=[]
            for id in ids:
                metric={}
                for cat in categories:
                    counts={c:len(ws) for c,ws in assigned[cat].items() if ws};n=counts.get(id,0)
                    ws=assigned[cat].get(id,{})
                    metric[cat]={'work_count':n,'rank':1+sum(v>n for v in counts.values()) if n else None,'works':sorted(ws),'yearly':{str(y):sum(v==y for v in ws.values()) for y in range(min(int(s['release_date'][:4]) for s in source),max(int(s['release_date'][:4]) for s in source)+1) if inside(y)}}
                partners={p[1] if p[0]==id else p[0]:len(ws) for p,ws in pairs_.items() if id in p}
                top=sorted([{'partner_id':p,'work_count':n,'rank':1+sum(v>n for v in partners.values())} for p,n in partners.items()],key=lambda x:(-x['work_count'],x['partner_id']))
                creators.append({'creator_id':id,'categories':metric,'partners':partners,'top3':[x for x in top if x['rank']<=3]})
            a,b=[set(c['categories']['all']['works']) for c in creators]
            cases.append({'artist_id':artist,'ids':ids,'condition':condition,'creators':creators,'common_partner_ids':sorted(set(creators[0]['partners'])&set(creators[1]['partners'])),'collaboration':len(pairs_.get(tuple(sorted(ids)),{})),'works':{'first_only':sorted(a-b),'common':sorted(a&b),'second_only':sorted(b-a)}})
output={'method':'Independent Python csv.DictReader; primary Songs, same-Song credits, first qualifying year, Work deduplication, competitive ranks. UI124 includes all ranks <= 3.','canonical_sha256':{name:hashlib.sha256((root/'data'/f'{name}.csv').read_bytes()).hexdigest() for name in ['songs','song_artists','song_creators','creators','works']},'cases':cases}
(root/'docs/reviews/reconstruction-2026-p6-metrics.json').write_text(json.dumps(output,ensure_ascii=False,indent=2)+'\n')
print(len(cases),'independent cases written')
