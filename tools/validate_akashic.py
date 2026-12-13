"""Validate the current public projection and its exact static resource digests."""
import hashlib,json
from pathlib import Path
from jsonschema import Draft202012Validator,FormatChecker
ROOT=Path(__file__).resolve().parents[1]
def read(p):return json.loads(p.read_text(encoding='utf-8'))
def main():
    root=ROOT/'generated/akashic'
    catalog=read(root/'catalog.json');manifest=read(root/'manifest.json')
    Draft202012Validator(read(ROOT/'schemas/akashic-catalog.schema.json'),format_checker=FormatChecker()).validate(catalog)
    ids={r['id'] for r in catalog['records']};sources={s['id'] for s in catalog['sources']}
    assert len(ids)==len(catalog['records']) and len(sources)==len(catalog['sources'])
    assert sources<=ids
    for r in catalog['records']:
        assert set(r['sourceRefs'])<=sources
        assert set(r.get('worldRefs',[])+r.get('relatedRecordRefs',[])+r.get('characterRefs',[])+r.get('organizationRefs',[]))<=ids
    for collection in ('editions','conflicts'):
        assert len({e['id'] for e in catalog[collection]})==len(catalog[collection])
        for e in catalog[collection]:
            assert set(e['sourceRefs'])<=sources
            assert set(e.get('recordRefs',[e.get('recordId')]))<=ids
    for e in catalog['relations']:
        assert e['from'] in ids and e['to'] in ids and set(e['sourceRefs'])<=sources
    assert manifest['recordCount']==len(ids) and manifest['sourceCount']==len(sources)
    assert manifest['supportedLanguages']==['ko','en','ja']
    expected={'catalog.json','graph.json','index-ko.json','index-en.json','index-ja.json'}
    assert set(manifest['availableResources'])==expected==set(manifest['contentDigests'])
    for name in expected:
        assert hashlib.sha256((root/name).read_bytes()).hexdigest()==manifest['contentDigests'][name]
    graph=read(root/'graph.json')
    assert graph['relations']==catalog['relations'] and {n['id'] for n in graph['nodes']}==ids
    for lang in manifest['supportedLanguages']:
        index=read(root/f'index-{lang}.json')
        assert index['lang']==lang and len(index['rows'])==len(ids) and {r['id'] for r in index['rows']}==ids
    print('PASS Akashic public projection schema, cross-references, exact digests and indices')
if __name__=='__main__':main()
