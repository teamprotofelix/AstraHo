"""Structural validation plus independent Visual Edition 2 regression fixture."""
import json, re, sys, hashlib
from collections import Counter
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit
from jsonschema import Draft202012Validator, FormatChecker
from PIL import Image
ROOT=Path(__file__).resolve().parents[1]
def load(p): return json.loads((ROOT/p).read_text(encoding='utf-8'))
def check_catalog(worlds):
    Draft202012Validator(load('schemas/worlds.schema.json'), format_checker=FormatChecker()).validate(worlds)
    for field in ('id','order','orbOrder','url'):
        values=[w[field] for w in worlds]
        assert len(values)==len(set(values)), f'duplicate {field}'
    for field in ('order','orbOrder'):
        assert sorted(w[field] for w in worlds)==list(range(1,len(worlds)+1)), field
    for w in worlds:
        u=urlsplit(w['url'])
        assert u.scheme=='https' and u.hostname and not u.username and not u.password, w['url']
        for field in ('artwork','orbImage','portalImage'):
            f=ROOT/w[field]
            with Image.open(f) as im:
                assert im.format=='WEBP' and min(im.size)>=400, f
                im.verify()
        rgb=[int(v) for v in w['glow'][5:-1].split(',')[:3]]
        assert all(0<=v<=255 for v in rgb), w['glow']
class Page(HTMLParser):
    def __init__(self):
        super().__init__(); self.tags=[]
    def handle_starttag(self,tag,attrs): self.tags.append((tag,dict(attrs)))
def run():
    worlds=load('data/worlds.json'); check_catalog(worlds)
    translations={lang:load('i18n/'+lang+'.json') for lang in ('ko','en','ja')}
    for lang,dictionary in translations.items():
        Draft202012Validator(load('schemas/i18n.schema.json')).validate(dictionary)
        assert dictionary.keys()==translations['ko'].keys(), lang
    for w in worlds:
        for field in ('localizedName','category','description','previewDescription','shortName','accessibilityLabel','cardLabel'):
            assert w[field] in translations['ko'], (w['id'],field)
    if '--catalog-only' in sys.argv: return
    fixture=load('tests/fixtures/visual-v2.json')
    expected={w['id']:w['url'] for w in worlds}
    for w in fixture['worlds']: assert expected.get(w['id'])==w['url'], w
    for asset in fixture['assets']:
        b=(ROOT/asset['path']).read_bytes()
        assert hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()==asset['sha'], asset['path']
    p=Page(); p.feed((ROOT/'index.html').read_text(encoding='utf-8'))
    links=[a for t,a in p.tags if t=='a']; images=[a for t,a in p.tags if t=='img']
    ids=[a['id'] for t,a in p.tags if 'id' in a]; assert len(ids)==len(set(ids))
    for group in ([a for a in links if 'orb' in a.get('class','').split()],[a for a in links if a.get('data-realm') and 'orb' not in a.get('class','').split()]):
        assert len(group)==len(worlds) and {a['data-realm']:a['href'] for a in group}==expected
    cards=[a for a in links if 'realm-card' in a.get('class','').split()]
    assert [a['href'] for a in cards]==[w['url'] for w in sorted(worlds,key=lambda w:w['order'])]
    for a in links:
        href=a['href']
        if href.startswith('#'): assert href[1:] in ids, href
        elif a.get('data-language'): assert href in ('/','/en/','/ja/') and a.get('hreflang')==a['data-language']
        else: assert href.startswith('https://') and a.get('target')=='_blank' and {'noopener','noreferrer'}<=set(a.get('rel','').split()), href
    assert len(images)==2+3*len(worlds) and len(images)>=fixture['imageCount']
    assert len({a['src'] for a in images})==len(images)
    for a in images:
        assert 'alt' in a and a['src'].startswith('assets/')
        with Image.open(ROOT/a['src']) as im: im.verify()
    with Image.open(ROOT/'assets/world-tree-mobile.webp') as im:
        assert im.format=='WEBP' and im.size==(768,768)
        assert im.mode=='RGBA', 'Mobile baked mask must have alpha'
        im.verify()
    with Image.open(ROOT/'assets/world-tree-mobile.webp') as im:
        assert im.getpixel((0,0))[3]==0 and im.getpixel((384,384))[3]==255
    assert (ROOT/'assets/world-tree-mobile.webp').stat().st_size < (ROOT/'assets/world-tree.webp').stat().st_size * 0.4
    assert any(t=='source' and a.get('srcset')=='assets/world-tree-mobile.webp' and a.get('media')=='(max-width: 600px)' for t,a in p.tags)
    for w in worlds:
        derivative=w['orbImage'].replace('.webp','-mobile.webp')
        with Image.open(ROOT/derivative) as im:
            assert im.format=='WEBP' and im.size==(192,192)
            im.verify()
        assert (ROOT/derivative).stat().st_size<(ROOT/w['orbImage']).stat().st_size*.3
        assert any(t=='source' and a.get('srcset')==derivative and a.get('media')=='(max-width: 600px)' for t,a in p.tags)
    scripts=[a for t,a in p.tags if t=='script']
    assert scripts==[{'src':'src/core/theme-bootstrap.js'},{'type':'module','src':'app.js'}]
    for lang in ('en','ja'):
        page=Page();page.feed((ROOT/lang/'index.html').read_text(encoding='utf-8'))
        assert any(t=='html' and a.get('lang')==lang for t,a in page.tags)
        for a in [a for t,a in page.tags if t=='a' and 'orb' in a.get('class','').split()]: assert expected[a['data-realm']]==a['href']
    for lang in ('ko','en','ja'):
        page=Page();page.feed((ROOT/('' if lang=='ko' else lang)/'index.html').read_text(encoding='utf-8'))
        backups=[a for t,a in page.tags if t=='a' and a.get('id')=='serena-backup']
        assert len(backups)==1 and backups[0]['href']=='https://protofelix.moip.ai.kr/serena/', lang
    assert (ROOT/'app.js').exists()
    css=(ROOT/'styles.css').read_text(encoding='utf-8')
    assert 'prefers-reduced-motion:reduce' in css
    for path in re.findall(r'url\(["\']?([^)"\']+)',css):
        assert (ROOT/path).is_file(), path
    manifest=load('site.webmanifest'); assert manifest['start_url']=='/'
    for icon in manifest['icons']:
        with Image.open(ROOT/icon['src'].lstrip('/')) as im:
            assert str(im.width)+'x'+str(im.height)==icon['sizes']
            im.verify()
    assert (ROOT/'CNAME').read_text().strip()=='astra.eonia.nexus'
    assert (ROOT/'.nojekyll').exists()
    assert any(t=='meta' and a.get('http-equiv')=='Content-Security-Policy' and "connect-src 'self'" in a['content'] and "worker-src 'self'" in a['content'] and 'unsafe-inline' not in a['content'] and 'unsafe-eval' not in a['content'] for t,a in p.tags)
    for f in ('robots.txt','sitemap.xml','README.md','assets/og-cover.jpg'): assert (ROOT/f).is_file()
    assert (ROOT/'assets/world-tree.webp').stat().st_size>250000
    print('PASS: catalog, links, assets, original artwork hashes, CSP, manifest and production domain')
if __name__=='__main__': run()
