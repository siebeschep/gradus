# Zet een nieuw versienummer in index.html en versie.json, zodat open apps weten dat er iets nieuws is.
import hashlib, json, pathlib, re
map_ = pathlib.Path(__file__).parent
h = (map_ / 'index.html').read_text()
kaal = re.sub(r'(<meta name="versie" content=")[^"]*', r'\1', h)
kaal = re.sub(r'\?v=[0-9a-f]+', '', kaal)
inhoud = kaal.encode() + b''.join((map_ / f).read_bytes() for f in ('app.js', 'data.js', 'reken.js', 'config.js', 'stijl.css', 'supabase.js'))
v = hashlib.sha256(inhoud).hexdigest()[:12]
# Ook achter elk bestand: een nieuwe pagina kan zo nooit een oud bestand uit het geheugen nemen.
nieuw = kaal.replace('<meta name="versie" content="', '<meta name="versie" content="' + v)
nieuw = re.sub(r'(src|href)="([a-z]+\.(?:js|css))"', lambda m: f'{m[1]}="{m[2]}?v={v}"', nieuw)
(map_ / 'index.html').write_text(nieuw)
(map_ / 'versie.json').write_text(json.dumps({'versie': v}) + '\n')
