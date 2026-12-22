import json,os,urllib.request,concurrent.futures as cf
ids="tea_set_01 chess_set brass_vase_02 round_spectacles".split()
def g(u):
    return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'allkind-dev'}),timeout=60).read()
def one(i):
    f=json.loads(g(f'https://api.polyhaven.com/files/{i}'))['gltf']['1k']['gltf']
    d=f'src/{i}'; os.makedirs(d,exist_ok=True); open(f'{d}/{i}.gltf','wb').write(g(f['url'])); n=f['size']
    for p,x in f['include'].items():
        os.makedirs(os.path.dirname(f'{d}/{p}') or d,exist_ok=True); open(f'{d}/{p}','wb').write(g(x['url'])); n+=x['size']
    return i,round(n/1e6,1)
with cf.ThreadPoolExecutor(6) as e:
    for r in e.map(one,ids): print(*r)
