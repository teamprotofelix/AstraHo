"""Public-only family data and referential integrity."""
import json
from pathlib import Path
from urllib.parse import urlparse
from jsonschema import Draft202012Validator, FormatChecker
ROOT=Path(__file__).resolve().parents[1]
def validate(data, realm_ids):
    schema=json.loads((ROOT/'schemas/family-catalog.schema.json').read_text())
    Draft202012Validator(schema,format_checker=FormatChecker()).validate(data)
    indexes={k:{r['id']:r for r in rows} for k,rows in data.items()}
    def require(ok,message):
        if not ok: raise ValueError(message)
    def refs(ids,kind):
        require(all(i in indexes[kind] for i in ids),'Missing '+kind+' reference')
    def same(r,ids,kind):
        refs(ids,kind)
        require(all(indexes[kind][i]['continuityId']==r['continuityId'] for i in ids),'Cross-continuity reference')
    for kind,rows in data.items():
        require(len(indexes[kind])==len(rows),'Duplicate ID: '+kind)
        for r in rows:
            refs(r.get('sourceRefs',[]),'sources')
            require(set(r.get('worldRefs',[]))<=realm_ids,'Unknown realm')
            if 'continuityId' in r:
                refs([r['continuityId']],'continuities')
                if 'canonClass' in r:
                    require(r['canonClass']==indexes['continuities'][r['continuityId']]['canonClass'],'Canon mismatch')
            if kind=='sources':
                u=urlparse(r['url'])
                require(u.scheme=='https' and bool(u.hostname) and not u.username and not u.password,'Unsafe source URL')
            if kind=='characters' and r['portrait']:
                p=r['portrait'];refs(p['sourceRefs'],'sources')
                require((ROOT/p['path']).is_file() and (ROOT/p['path']).resolve().is_relative_to((ROOT/'assets/family/portraits').resolve()),'Unsafe portrait')
            if kind=='relationships':
                a,b=r['fromCharacterId'],r['toCharacterId'];same(r,[a,b],'characters')
                require(a!=b,'Self relation')
                require(r['relationshipType'] not in ('COMMAND','MENTORSHIP','PROTECTION') or r['direction']=='DIRECTED','Directional relation required')
            if kind=='affiliations':
                same(r,[r['characterId']],'characters');same(r,[r['organizationId']],'organizations')
                require(not(r['validFrom'] and r['validTo']) or r['validFrom']<=r['validTo'],'Invalid period')
            if kind=='growthEvents':
                same(r,r['characterRefs'],'characters');same(r,r['organizationRefs'],'organizations')
                c=r['chronology']
                require(c['kind'] not in ('REAL_DATE','PUBLICATION_DATE') or c['date'] is not None,'Date required')
                require(c['kind']!='STORY_ORDER' or c['order'] is not None,'Order required')
                require(c['kind']!='UNKNOWN' or (c['date'] is None and c['order'] is None),'Unknown chronology must not invent dates')
    return indexes
if __name__=='__main__':
    data=json.loads((ROOT/'data/family/catalog.json').read_text())
    realms={r['id'] for r in json.loads((ROOT/'data/atlas/graph.json').read_text())['realms']}
    validate(data,realms)
    print('Family catalog validated')
