"""Collect the locked desktop dependency notices and source links."""
import json
import re
import subprocess
import sys
from hashlib import sha256
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

out = Path(sys.argv[1])
def cargo(*args):
    return subprocess.check_output(['cargo', *args, '--locked'], text=True)


deps={}
for target in ['x86_64-pc-windows-msvc','x86_64-unknown-linux-gnu','x86_64-apple-darwin','aarch64-apple-darwin']:
    metadata = json.loads(cargo('metadata', '--format-version', '1', '--filter-platform', target))
    names = {tuple(line.split()[:2]) for line in cargo('tree', '--edges', 'normal', '--prefix', 'none', '--target', target, '--format', '{p}').splitlines()}
    packages = [p for p in metadata['packages'] if p['source'] and (p['name'], 'v'+p['version']) in names]
    if len(packages) != len(names)-1:
        raise ValueError('Missing dependencies')
    print(target,len(packages))
    deps.update({p['id']:p for p in packages})
packages=list(deps.values())
mpl = next(Path(p['manifest_path']).parent/'LICENSE' for p in packages if p['name']=='cssparser')
supplied = {
    'objc2': {'LICENSE.md': '7f976f7e9cb2d87df7230606feb932c3f21ac0e664045a775b600046ff850c54'},
    'dlopen2': {'LICENSE': '39fa265207450e77c62e90c5594a06c085b655d8374c7ced4bf7894b6bd95dd2'},
    'rust-alloc-no-stdlib': {'LICENSE': 'c0c56f26d9c051cac4d200c34c84e7ae9aaa853e01a982a1df08b09931e518ae'},
    'rust-unic': {'LICENSE-APACHE': 'a60eea817514531668d7e00765731449fe14d059d3249e0bc93b36de45f759f2', 'LICENSE-MIT': '23f18e03dc49df91622fe2a76176497404e46ced8a715d9d2b67a7446571cca3'},
    'webview2-rs': {'LICENSE': '0dcf41516e608bbcb6cdc5229feb7b86fe4a643b85e7df251133c93408fdac73'},
}
files = {}
with ZipFile(out/'astral-sql-playground-0.2.0.zip') as archive:
    for entry in archive.namelist():
        relative = entry.split('/',1)[1]
        if relative in ['LICENSE','THIRD_PARTY_NOTICES.md'] or relative.startswith('licenses/'):
            files[relative.replace('licenses/','frontend/')] = archive.read(entry)
index = ['Astral SQL 0.2.0 for Windows x64, Linux x64 and macOS (Intel and Apple silicon)', '', 'Rust dependencies and corresponding source archives on crates.io', '']
for p in sorted(packages,key=lambda p:(p['name'],p['version'])):
    directory = Path(p['manifest_path']).parent
    name = p['name']
    version = p['version']
    prefix = f'rust/{name}-{version}/'
    index.append(f"{name} {version} ({p['license']})  https://crates.io/api/v1/crates/{name}/{version}/download")
    for item in directory.iterdir():
        if not re.match(r'(?i)^(copying|licen[sc]e|notice|copyright|unlicense)',item.name):
            continue
        for path in ([item] if item.is_file() else item.rglob('*')):
            if path.is_file():
                files[prefix+path.relative_to(directory).as_posix()] = path.read_bytes()
    if any(key.startswith(prefix) for key in files):
        continue
    if name == 'selectors' and p['license']=='MPL-2.0':
        files[prefix+'LICENSE'] = mpl.read_bytes()
        continue
    # Some crates omit the license files from their crate tarball.
    repo = p['repository'].removesuffix('/').removeprefix('https://github.com/')
    sha = json.loads((directory/'.cargo_vcs_info.json').read_text())['git']['sha1']
    for filename,digest in supplied[repo.split('/')[-1]].items():
        url = f'https://raw.githubusercontent.com/{repo}/{sha}/{filename}'
        data = subprocess.check_output(['curl','-fsSL','--retry','3',url])
        if sha256(data).hexdigest()!=digest:
            raise ValueError(url)
        files[prefix+filename] = data
files['rust/INDEX.txt'] = ('\n'.join(index)+'\n').encode()
with ZipFile(out/'Astral-SQL-0.2.0-notices.zip','w') as archive:
    for entry,data in sorted(files.items()):
        z = ZipInfo('Astral-SQL-0.2.0-notices/'+entry,(2027,1,1,0,0,0))
        z.external_attr = 0o100644 << 16
        archive.writestr(z,data,compress_type=ZIP_DEFLATED,compresslevel=9)
print(len(packages),'desktop dependencies,',len(files),'notice files')
