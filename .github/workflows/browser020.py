"""Package the verified browser build with the unchanged 0.1.9 dependency notices."""
from hashlib import sha256
from pathlib import Path
from sys import argv
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

previous = Path(argv[1])
destination = Path(argv[2])
old = 'astral-sql-playground-0.1.9/'
name = 'astral-sql-playground-0.2.0'
if sha256(previous.read_bytes()).hexdigest() != '704f84dd42bbfb9d64355da2661a43a86e993e823797b1a9da1a53d85b2a8a1d':
    raise ValueError('Unexpected prior browser archive')
import json
def prod(lock):
    return json.dumps({k:[v['version'],v.get('integrity')] for k,v in json.loads(lock)['packages'].items() if k and not v.get('dev')},sort_keys=True).encode()
if sha256(prod(Path("package-lock.json").read_bytes())).hexdigest() != "e59314df68efae2170860cf4b98837ba8d161ee221e03b8a2f1b032f2f338417":
    raise ValueError("Check browser dependency notices")
files = {}
with ZipFile(previous) as archive:
    for entry in archive.namelist():
        if entry.startswith(old+'licenses/') or entry == old+'start.mjs':
            files[entry[len(old):]] = archive.read(entry)
    guide = archive.read(old+'START-HERE.txt').decode().replace('0.1.9','0.2.0')
    guide = guide.replace('0.2.0 beta', '0.2.0').replace('5. Press', '   Filter by shipped and check Matching rows only in Export to save just that row.\n5. Press')
    files['START-HERE.txt'] = guide.encode()
for entry in ['LICENSE', 'THIRD_PARTY_NOTICES.md']:
    files[entry] = Path(entry).read_bytes()
for path in Path('dist').rglob('*'):
    if path.is_file():
        entry = path.relative_to('dist').as_posix()
        if entry != 'index.html' and not entry.startswith('assets/'):
            raise ValueError(entry)
        files[entry] = path.read_bytes()
if not any(k.endswith('.wasm') for k in files) or not any(b'v0.2.0' in v for k,v in files.items() if k.endswith('.js')):
    raise ValueError('Check the bundled app version and SQLite engine')
destination.mkdir(exist_ok=True)
manifest = sha256()
with ZipFile(destination/(name+'.zip'),'w') as archive:
    for entry,data in sorted(files.items()):
        z = ZipInfo(name+'/'+entry, (2027,1,1,0,0,0))
        z.external_attr = 0o100644 << 16
        archive.writestr(z,data,compress_type=ZIP_DEFLATED,compresslevel=9)
        manifest.update((sha256(data).hexdigest()+'  '+entry+'\n').encode())
print(manifest.hexdigest())
