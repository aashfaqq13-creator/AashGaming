# Turn cached Steam requirements into checker entries. Only keeps games where the minimum
# processor AND graphics card both match known parts, so every check is meaningful.
import json, sys, os, re, html
d, outdir = sys.argv[1], sys.argv[2]
sys.path.insert(0, d); import hardware as hw
STOP = r'\b(nvidia|amd|ati|intel|geforce|radeon|core|graphics|with|max q|laptop gpu|r|tm|cpu|processor)\b'
def norm(s):
    s = str(s or '').lower().replace('™', ' ').replace('®', ' ')
    s = re.sub(r'core(?=i\d)', 'core ', s)
    s = re.sub(r'(?<=[a-z])(?=\d)|(?<=\d)(?=[a-z])', ' ', s)
    s = re.sub(r'[^a-z0-9]+', ' ', s)
    return re.sub(r'\s+', ' ', re.sub(STOP, ' ', s)).strip()
GENERIC = [(n, sc) for n, sc in hw.cpus if '(any)' in n]
CPU = [(n, sc, norm(n)) for n, sc in hw.cpus if '(any)' not in n]
GPAT = [(r'\bi 3\b', 'Intel Core i3 (any)'), (r'\bi 5\b', 'Intel Core i5 (any)'), (r'\bi 7\b', 'Intel Core i7 (any)'),
        (r'\b2 duo\b', 'Intel Core 2 Duo (any)'), (r'\b2 quad\b', 'Intel Core 2 Quad (any)'),
        (r'\bryzen 3\b', 'AMD Ryzen 3 (any)'), (r'\bryzen 5\b', 'AMD Ryzen 5 (any)'), (r'\bryzen 7\b', 'AMD Ryzen 7 (any)'),
        (r'\bathlon 64 x 2\b|\bathlon x 2\b', 'AMD Athlon 64 X2 (any)'), (r'\bphenom\b', 'AMD Phenom II (any)'), (r'\bfx\b', 'AMD FX (any)'),
        (r'\bquad\b|\b4 cores?\b', 'Quad-core processor (any)'), (r'\bdual\b|\b2 cores?\b', 'Dual-core processor (any)')]
def generic_cpu(text):
    t = norm(text)
    return [name for pat, name in GPAT if re.search(pat, t)][:2]
GPU = [(n, sc, norm(n)) for n, sc in hw.gpus]
def find(table, text):
    t = ' ' + norm(text) + ' '
    hits = [x for x in table if ' ' + x[2] + ' ' in t]
    # drop shorter names covered by a longer match (e.g. "gtx 1060" inside "gtx 1060 6gb")
    return [h for h in hits if not any(o is not h and (' ' + o[2] + ' ').find(' ' + h[2] + ' ') >= 0 and len(o[2]) > len(h[2]) for o in hits)]
def fields(block):
    if not block: return {}
    txt = html.unescape(re.sub(r'<br\s*/?>|</li>', '\n', block, flags=re.I))
    txt = re.sub(r'<[^>]+>', '', txt)
    out = {}
    for line in txt.split('\n'):
        m = re.match(r'\s*(Processor|CPU|Graphics|Video Card|Video|GPU|Memory|RAM|Storage|Hard Drive|Hard Disk Space|Disk Space)\s*:\s*(.+)', line, re.I)
        if m:
            k = m.group(1).lower(); v = re.sub(r'\s+', ' ', m.group(2)).strip()
            k = 'cpu' if k in ('processor', 'cpu') else 'gpu' if k in ('graphics', 'video card', 'video', 'gpu') else 'ram' if k in ('memory', 'ram') else 'storage'
            v = re.split(r'\bVR\b\s*[:\-]|\(VR\)|\bfor VR\b', v, flags=re.I)[0].strip(' ,;/-')   # ignore VR-only parts
            if v: out.setdefault(k, v)
    return out
def gb(s, word):
    if not s: return None
    m = re.search(r'(\d+(?:\.\d+)?)\s*(GB|MB|TB)', s, re.I)
    if not m: return None
    n = float(m.group(1)); u = m.group(2).upper()
    n = n / 1024 if u == 'MB' else n * 1024 if u == 'TB' else n
    return int(n) if n >= 1 else round(n, 1)
def entry(req):
    f = fields(req)
    c, g = find(CPU, f.get('cpu')), find(GPU, f.get('gpu'))
    cn = [x[0] for x in c] or generic_cpu(f.get('cpu'))
    return f, cn, [x[0] for x in g]
games, skipped = [], {'not game': 0, 'no reqs': 0, 'no match': 0}
for fn in sorted(os.listdir(os.path.join(d, 'details'))):
    x = json.load(open(os.path.join(d, 'details', fn)))
    if x.get('type') != 'game': skipped['not game'] += 1; continue
    pr = x.get('pc_requirements')
    if not isinstance(pr, dict) or not pr.get('minimum'): skipped['no reqs'] += 1; continue
    mf, mc, mg = entry(pr.get('minimum'))
    if not mc or not mg: skipped['no match'] += 1; continue
    g = {'name': x['name'], 'source': f"https://store.steampowered.com/app/{x['steam_appid']}/",
         'min': {'cpu': mc, 'gpu': mg, 'ram': gb(mf.get('ram'), 'ram'), 'storage': gb(mf.get('storage'), 'storage'),
                 'text_cpu': mf.get('cpu', '')[:140], 'text_gpu': mf.get('gpu', '')[:140]}}
    if pr.get('recommended'):
        rf, rc, rg = entry(pr['recommended'])
        if rc or rg:
            g['rec'] = {'cpu': rc, 'gpu': rg, 'ram': gb(rf.get('ram'), 'ram'), 'storage': gb(rf.get('storage'), 'storage'),
                        'text_cpu': rf.get('cpu', '')[:140], 'text_gpu': rf.get('gpu', '')[:140]}
    games.append(g)
games.sort(key=lambda g: g['name'].lower())
json.dump({'games': games}, open(os.path.join(outdir, 'canirunSteam.json'), 'w', encoding='utf8'), ensure_ascii=False, indent=1)
json.dump({'cpus': hw.cpus, 'gpus': hw.gpus}, open(os.path.join(outdir, 'canirunParts.json'), 'w', encoding='utf8'), ensure_ascii=False)
print('kept', len(games), 'skipped', skipped)
