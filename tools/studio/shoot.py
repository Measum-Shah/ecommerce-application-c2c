import base64,sys,io,http.server,threading,functools
from playwright.sync_api import sync_playwright
from PIL import Image
pose={'camera':(28,14,-9),'boombox':(-26,12,7),'television':(30,10,-5),'desk-lamp':(38,8,5),'lounge-chair':(36,14,-6),'alarm-clock':(-22,10,9),'brass-vase':(20,14,-11),'kettle':(-30,12,10),'football':(20,20,12),'ukulele':(18,6,24),'encyclopedias':(34,16,-6),'suitcase':(-30,14,-10),'pocket-watch':(14,55,18),'boots':(40,12,-7),'drill':(-34,10,12),'chess-set':(32,34,-6),'spectacles':(26,24,-12),'tea-set':(24,30,-5)}
px=int(sys.argv[1]); only=sys.argv[2:]
H=functools.partial(http.server.SimpleHTTPRequestHandler,directory='.'); H.log_message=lambda *a:None
class Q(http.server.SimpleHTTPRequestHandler):
    def __init__(s,*a,**k): super().__init__(*a,directory='.',**k)
    def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',8123),Q); threading.Thread(target=srv.serve_forever,daemon=True).start()
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']); g=b.new_page(); g.on('console',lambda m:print(m.text) if m.type=='error' else None); g.set_default_timeout(120000)
    g.goto('http://127.0.0.1:8123/studio.html'); g.wait_for_function('window.ready')
    for i,a in pose.items():
        if only and i not in only: continue
        d=g.evaluate('a=>shoot(...a)',[i,*a,px*2]); im=Image.open(io.BytesIO(base64.b64decode(d.split(',')[1]))).resize((px,px),Image.LANCZOS); im=im.crop(im.getbbox()); im.save(f'shots/{i}.png')
    b.close()
import glob
f=sorted(glob.glob('shots/*.png'));s=360;o=Image.new('RGB',(s*6,s*3),(216,220,224))
for n,x in enumerate(f):
    i=Image.open(x); i.thumbnail((s-20,s-20));o.paste(i,(n%6*s,n//6*s),i)
o.save('/home/claude/a.png')
