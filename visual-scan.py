import json, subprocess, sys, tempfile, re, math, urllib.parse, concurrent.futures
from pathlib import Path
from PIL import Image, ImageDraw
root=Path(__file__).resolve().parent/'.local/reels-research'
base=root/'visual-cache'
base.mkdir(parents=True,exist_ok=True)
lib=json.loads((root/'spoken-library.json').read_text())
urls={r['permalink']:r['videoUrl'] for a in json.loads((root/'latest.json').read_text())['creators'] for r in a['reels']}
records={r['permalink'].rstrip('/').split('/')[-1]:r for r in lib['records'] if urls.get(r['permalink'])}
codes=list(records)
def run(args):
    return subprocess.run(args,capture_output=True,check=True,text=True).stdout
def scan(i):
    code=codes[i]
    if not re.fullmatch(r'[a-zA-Z0-9_-]+',code):raise ValueError('Invalid shortcode')
    dest=base/code
    dest.mkdir(exist_ok=True)
    if (dest/'data.json').exists() and (dest/'frames.jpg').exists():return
    url=urls[records[code]['permalink']]
    parsed=urllib.parse.urlparse(url)
    if parsed.scheme!='https' or not (parsed.hostname or '').endswith(('.fbcdn.net','.cdninstagram.com')) or re.search(r'["\\\s]',url):
        print(code,'invalid media link')
        return
    with tempfile.TemporaryDirectory(dir=dest) as folder:
        video=folder+'/clip.mp4'
        res=subprocess.run(['curl','-q','-fsS','--max-time','100','--retry','1','-K','-','-o',video],input=('url = "'+url+'"').encode(),capture_output=True)
        if res.returncode:print(i,'download failed',res.returncode,flush=True);return
        duration=float(run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',video]))
        times=[0,.5,1,1.5,2,2.5,3]+[round(3+(duration-3.3)*n/8,2) for n in range(1,9)]
        if duration<4:times=[duration*n/15 for n in range(15)]
        select='+'.join('eq(n,'+str(round(t*12))+')' for t in times)
        filt=f"[0:v]split=2[a][b];[a]scale=180:-2,select='gt(scene,0.16)',metadata=print:file={folder}/cuts,nullsink;[b]fps=12,select='{select}',scale=432:-2[out]"
        run(['ffmpeg','-v','error','-threads','2','-i',video,'-filter_complex_threads','2','-filter_complex',filt,'-map','[out]','-fps_mode','vfr','-q:v','3',folder+'/%02d.jpg'])
        changes=[(float(t),float(s)) for t,s in re.findall(r'pts_time:([\d.]+)\s+lavfi.scene_score=([\d.]+)',Path(folder+'/cuts').read_text())]
        files=sorted(Path(folder).glob('*.jpg'))
        if len(files)!=len(times):raise ValueError('Incomplete sample')
        sheet=Image.new('RGB',(5*120,3*232))
        draw=ImageDraw.Draw(sheet)
        for j,file in enumerate(files):
            im=Image.open(file)
            im.thumbnail((120,213))
            x,y=j%5*120,j//5*232
            sheet.paste(im,(x,y))
            draw.text((x+3,y+214),f'{round(times[j]*12)/12:.2f}s')
        sheet.save(dest/'frames.jpg',quality=90)
        data=dict(duration=duration,changes=changes,times=[round(round(t*12)/12,3) for t in times[:len(files)]])
        if (base/'vision').exists():
            data['vision']=[json.loads(s) for s in run([str(base/'vision'),*map(str,files)]).splitlines()]
        (dest/'data.json').write_text(json.dumps(data))
        print(i,code,len(files),len(changes),len(data.get('vision',[])),flush=True)

if __name__=='__main__':
    source=Path(__file__).with_name('vision.swift')
    binary=base/'vision'
    if not binary.exists() or source.stat().st_mtime>binary.stat().st_mtime:
        subprocess.run(['swiftc',str(source),'-o',str(binary)],check=True)
    failures=[]
    for i,code in enumerate(codes):
        try:
            scan(i)
            folder=base/code
            data=json.loads((folder/'data.json').read_text())
            r=records[code]
            words=r.get('words') or []
            if abs((r.get('seconds') or 0)-data['duration'])>=1:words=[]
            samples=[]
            for t,end,v in zip(data['times'],data['times'][1:]+[data['duration']],data['vision']):
                speech=''.join(w[2] for w in words if t<=w[0]<end).strip()
                samples.append(dict(time=t,until=end,wordsStartingInInterval=speech or None,**v))
            joined={k:r.get(k) for k in ['permalink','creator','group','views','outlierRatio','status']}
            joined.update(samples=samples,duration=data['duration'],sceneCandidates=data['changes'],
                          frameSheet='frames.jpg',hook=r.get('hook') if words else None)
            (folder/'aligned.json').write_text(json.dumps(joined,ensure_ascii=False))
        except (OSError,ValueError,subprocess.CalledProcessError,KeyError) as error:
            print(code,type(error).__name__)
            failures.append(code)
    print(len(codes)-len(failures),'aligned,',len(failures),'failed')
    sys.exit(bool(failures))
