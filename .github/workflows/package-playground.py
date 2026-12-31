"""Package the verified browser build with the unchanged 0.1.8 dependency notices."""
from hashlib import sha256
from pathlib import Path
from sys import argv
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

previous = Path(argv[1])
destination = Path(argv[2])
old = 'astral-sql-playground-0.1.8/'
name = 'astral-sql-playground-0.1.9'
if sha256(previous.read_bytes()).hexdigest() != '30ef23b45b5110191e9d1e82d21c17b86b62dea87d8fd62ba97b57698bbf93e8':
    raise ValueError('Unexpected prior browser archive')
# Only the two top-level app version entries changed in the lockfile.
lock = Path('package-lock.json').read_bytes().replace(b'"version": "0.1.9"', b'"version": "0.1.8"', 2)
if sha256(lock).hexdigest() != '9bd53f69bec566b25094a0ba12f66a14cc32a8d5e4fdcfa20657b70d2ffb7f78':
    raise ValueError('The dependency notices need refreshing')
files = {}
with ZipFile(previous) as archive:
    for entry in archive.namelist():
        if entry.startswith(old+'licenses/') or entry == old+'start.mjs':
            files[entry[len(old):]] = archive.read(entry)
    guide = archive.read(old+'START-HERE.txt').decode().replace('0.1.8','0.1.9')
    files['START-HERE.txt'] = guide.replace('50 completed orders.', '50 completed, 25 processing and 25 shipped orders.\n   Try Ctrl+K (Cmd+K on Mac) and search for HAVING to explore inventory.').encode()
for entry in ['LICENSE', 'THIRD_PARTY_NOTICES.md']:
    files[entry] = Path(entry).read_bytes()
for path in Path('dist').rglob('*'):
    if path.is_file():
        entry = path.relative_to('dist').as_posix()
        if entry != 'index.html' and not entry.startswith('assets/'):
            raise ValueError(entry)
        files[entry] = path.read_bytes()
if not any(k.endswith('.wasm') for k in files) or not any(b'v0.1.9' in v for k,v in files.items() if k.endswith('.js')):
    raise ValueError('Check the bundled app version and SQLite engine')
destination.mkdir(exist_ok=True)
manifest = sha256()
with ZipFile(destination/(name+'.zip'),'w') as archive:
    for entry,data in sorted(files.items()):
        z = ZipInfo(name+'/'+entry, (2026,12,31,0,0,0))
        z.external_attr = 0o100644 << 16
        archive.writestr(z,data,compress_type=ZIP_DEFLATED,compresslevel=9)
        manifest.update((sha256(data).hexdigest()+'  '+entry+'\n').encode())
print(manifest.hexdigest())
