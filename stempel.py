# Zet een nieuw versienummer in index.html en versie.json van nieuw/ en beheer/, zodat open apps weten dat er iets nieuws is.
# De hoofdmap stuurt enkel door naar nieuw/ en heeft een vaste versie.
import hashlib, json, pathlib, re
map_ = pathlib.Path(__file__).parent
# De beheerapp: eigen stempel, zodat ze nooit oude bestanden neemt.
beheer = map_ / 'beheer'
if beheer.exists():
    bh = re.sub(r'\?v=[0-9a-f]+', '', (beheer / 'index.html').read_text())
    bh = re.sub(r'(<meta name="versie" content=")[^"]*', r'\1', bh)
    bron = bh.encode() + b''.join((beheer / f).read_bytes() for f in re.findall(r'(?:src|href)="((?:\.\./)?[a-z]+\.(?:js|css))"', bh))
    bv = hashlib.sha256(bron).hexdigest()[:12]
    bh = bh.replace('<meta name="versie" content="', '<meta name="versie" content="' + bv)
    (beheer / 'index.html').write_text(re.sub(r'(src|href)="((?:\.\./)?[a-z]+\.(?:js|css))"', lambda m: f'{m[1]}="{m[2]}?v={bv}"', bh))
    (beheer / 'versie.json').write_text(json.dumps({'versie': bv}) + '\n')

# De app zelf.
nm = map_ / 'nieuw'
if nm.exists():
    nh = re.sub(r'\?v=[0-9a-f]+', '', (nm / 'index.html').read_text())
    nh = re.sub(r'(<meta name="versie" content=")[^"]*', r'\1', nh)
    namen = re.findall(r'(?:src|href)="((?:\.\./)?[a-z]+\.(?:js|css))"', nh)
    nv = hashlib.sha256(nh.encode() + b''.join((nm / f).read_bytes() for f in namen)).hexdigest()[:12]
    nh = nh.replace('<meta name="versie" content="', '<meta name="versie" content="' + nv)
    (nm / 'index.html').write_text(re.sub(r'(src|href)="((?:\.\./)?[a-z]+\.(?:js|css))"', lambda m: f'{m[1]}="{m[2]}?v={nv}"', nh))
    (nm / 'versie.json').write_text(json.dumps({'versie': nv}) + '\n')
