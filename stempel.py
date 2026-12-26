# Bouwt nieuw/ (zie bouw.mjs) en zet een nieuw versienummer in index.html en versie.json van nieuw/ en beheer/, zodat open apps weten dat er iets nieuws is.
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

# De app zelf: bundelen, verkleinen en stempelen.
import subprocess
subprocess.run(['node', str(map_ / 'bouw.mjs')], check=True)
