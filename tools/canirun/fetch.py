# Download official Steam PC requirements for each candidate (cached), politely rate-limited.
import json, sys, os, time, urllib.request
d = sys.argv[1]; cache = os.path.join(d, 'details'); os.makedirs(cache, exist_ok=True)
ids = json.load(open(os.path.join(d, 'candidates.json')))
done = 0
for i, appid in enumerate(ids):
    f = os.path.join(cache, f'{appid}.json')
    if os.path.exists(f): continue
    url = f'https://store.steampowered.com/api/appdetails?appids={appid}&cc=us&l=en'
    for attempt in range(3):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
            data = json.loads(urllib.request.urlopen(req, timeout=40).read())
            if data is None: raise ValueError('rate limited')
            v = data.get(str(appid)) or {}
            keep = {}
            if v.get('success'):
                x = v['data']
                keep = {k: x.get(k) for k in ['type', 'name', 'steam_appid', 'is_free', 'pc_requirements', 'header_image', 'release_date', 'platforms']}
            json.dump(keep, open(f, 'w'))
            done += 1
            break
        except Exception as e:
            time.sleep(30 * (attempt + 1))
    time.sleep(1.6)
    if done and done % 50 == 0: print('fetched', done, flush=True)
print('finished, new', done, 'total cached', len(os.listdir(cache)), flush=True)
