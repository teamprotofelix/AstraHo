"""Validate public Atlas schema and cross-references."""
import json
from pathlib import Path
from urllib.parse import urlsplit
from jsonschema import Draft202012Validator, FormatChecker
ROOT=Path(__file__).resolve().parents[1]
def load(p): return json.loads((ROOT/p).read_text(encoding='utf-8'))
def validate():
    g=load('data/atlas/graph.json')
    Draft202012Validator(load('schemas/atlas-graph.schema.json'),format_checker=FormatChecker()).validate(g)
    sources={s['id'] for s in g['sources']}
    assert len(sources)==len(g['sources'])
    for s in g['sources']:
        u=urlsplit(s['url'])
        assert u.scheme=='https' and u.hostname and not u.username and not u.password
    realms={r['id'] for r in g['realms']}
    assert len(realms)==len(g['realms'])
    official=[r['worldRef'] for r in g['realms'] if r['entityType']=='OFFICIAL_LINK']
    assert sorted(official)==sorted(w['id'] for w in load('data/worlds.json'))
    all_ids=list(realms)
    for group in ('realms','relations','portals','expeditions'):
        for r in g[group]:
            assert set(r['sourceRefs'])<=sources
            if group!='realms':
                all_ids.append(r['id'])
                assert r.get('from',r.get('originRealmId')) in realms
                assert r.get('to',r.get('destinationRealmId')) in realms
    assert len(all_ids)==len(set(all_ids))
    print('PASS: Atlas public schema, catalog coverage and cross-references')
if __name__=='__main__': validate()
