# Zet een nieuw versienummer in index.html en versie.json, zodat open apps weten dat er iets nieuws is.
import hashlib, json, pathlib, re
map_ = pathlib.Path(__file__).parent
h = (map_ / 'index.html').read_text()
kaal = re.sub(r'(<meta name="versie" content=")[^"]*', r'\1', h)
inhoud = kaal.encode() + b''.join((map_ / f).read_bytes() for f in ('app.js', 'data.js', 'reken.js', 'config.js', 'stijl.css', 'supabase.js'))
v = hashlib.sha256(inhoud).hexdigest()[:12]
(map_ / 'index.html').write_text(kaal.replace('<meta name="versie" content="', '<meta name="versie" content="' + v))
(map_ / 'versie.json').write_text(json.dumps({'versie': v}) + '\n')
