# Zet een nieuw versienummer in index.html en versie.json, zodat open apps weten dat er iets nieuws is.
import hashlib, json, pathlib, re
map_ = pathlib.Path(__file__).parent
h = (map_ / 'index.html').read_text()
kaal = re.sub(r'(<meta name="versie" content=")[^"]*', r'\1', h)
kaal = re.sub(r'\?v=[0-9a-f]+', '', kaal)
inhoud = kaal.encode() + b''.join((map_ / f).read_bytes() for f in ('app.js', 'beweging.js', 'bediening.js', 'patronen.js', 'boekentas.js', 'keuzelijst.js', 'extra.js', 'meldingen.js', 'examen.js', 'vakantie.js', 'groepen.js', 'sw.js', 'data.js', 'vaknaam.js', 'reken.js', 'config.js', 'stijl.css', 'supabase.js'))
v = hashlib.sha256(inhoud).hexdigest()[:12]
# Ook achter elk bestand: een nieuwe pagina kan zo nooit een oud bestand uit het geheugen nemen.
nieuw = kaal.replace('<meta name="versie" content="', '<meta name="versie" content="' + v)
nieuw = re.sub(r'(src|href)="([a-z]+\.(?:js|css))"', lambda m: f'{m[1]}="{m[2]}?v={v}"', nieuw)
(map_ / 'index.html').write_text(nieuw)
# De beheerapp: eigen stempel, zodat ze nooit oude bestanden neemt.
beheer = map_ / 'beheer'
if beheer.exists():
    bh = re.sub(r'\?v=[0-9a-f]+', '', (beheer / 'index.html').read_text())
    bh = re.sub(r'(<meta name="versie" content=")[^"]*', r'\1', bh)
    bron = bh.encode() + b''.join((beheer / f).read_bytes() for f in ('beheer.js', 'beheer.css')) + b''.join((map_ / f).read_bytes() for f in ('stijl.css', 'supabase.js', 'config.js', 'keuzelijst.js', 'vaknaam.js'))
    bv = hashlib.sha256(bron).hexdigest()[:12]
    bh = bh.replace('<meta name="versie" content="', '<meta name="versie" content="' + bv)
    (beheer / 'index.html').write_text(re.sub(r'(src|href)="((?:\.\./)?[a-z]+\.(?:js|css))"', lambda m: f'{m[1]}="{m[2]}?v={bv}"', bh))
    (beheer / 'versie.json').write_text(json.dumps({'versie': bv}) + '\n')
(map_ / 'versie.json').write_text(json.dumps({'versie': v}) + '\n')

# Het nieuwe ontwerp in opbouw: eigen stempel.
nm = map_ / 'nieuw'
if nm.exists():
    nh = re.sub(r'\?v=[0-9a-f]+', '', (nm / 'index.html').read_text())
    nh = re.sub(r'(<meta name="versie" content=")[^"]*', r'\1', nh)
    namen = re.findall(r'(?:src|href)="((?:\.\./)?[a-z]+\.(?:js|css))"', nh)
    nv = hashlib.sha256(nh.encode() + b''.join((nm / f).read_bytes() for f in namen)).hexdigest()[:12]
    nh = nh.replace('<meta name="versie" content="', '<meta name="versie" content="' + nv)
    (nm / 'index.html').write_text(re.sub(r'(src|href)="((?:\.\./)?[a-z]+\.(?:js|css))"', lambda m: f'{m[1]}="{m[2]}?v={nv}"', nh))
    (nm / 'versie.json').write_text(json.dumps({'versie': nv}) + '\n')
