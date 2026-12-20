"""三组、每组两张实图；拆分图片、旁注和评分键。只对本机暂存图生成同尺寸研究输入，不修改原图。"""
from 本机推理 import base,models,local,ask,package
import json,hashlib,os,sys,random,time,re,unicodedata,datetime
from pathlib import Path
from PIL import Image, ImageOps
def dump(x):
    return json.dumps(x,ensure_ascii=False,sort_keys=True)
def sha(data):
    return hashlib.sha256(data).hexdigest()
def put(path,obj):
    s=json.dumps(obj,indent=2,ensure_ascii=False)
    if path.exists():
        if json.loads(path.read_text('utf-8'))!=json.loads(s):raise ValueError('设置已改，请另建输出目录 '+str(path))
    else:path.write_text(s,encoding='utf-8')
Q=[
  dict(key='Q1',title='秋千旁的墙头',question='在秋千架紧右侧，高出院墙的显眼景物是什么？',choices=['蓝色多孔石','成片粉白花枝'],
       notes=['秋千架旁，墙上方露出一块带洞的蓝石。','秋千架后，浅色花枝连成一片。'],
       parts=[['B02',[.177,.270,.625,.481]],['B03',[.086,.195,.534,.406]]],
       explain='近景下沿也有蓝石。限定到秋千与墙的交点，才能让这个判断指向一个明确位置。'),
  dict(key='Q2',title='同构楼阁的窗框',question='右侧楼群里，前方灰瓦屋檐下，成排窗框的线条主要是什么颜色？只看窗框，不看屋顶和远处的横梁。',choices=['朱红','黄褐偏金'],
       notes=['靠前的长窗用红色框线。','近处一排窗的框线以金褐色为主。'],
       parts=[['T03',[.475,.484,.963,.738]],['B04',[.492,.469,.980,.732]]],
       explain='两幅都画了石岸与曲水。此处比的是当前电子图版的色相，不据此推定颜料或作者。'),
  dict(key='Q3',title='两馆四月的近景',question='画面下部人物与周围环境的关系，更接近哪一项？',choices=['人物沿石岸分散坐着','桥廊上有人持伞'],
       notes=['几组人物被石块隔开，沿水边散坐。','有人打着伞，走在有栏杆的桥廊上。'],
       parts=[['B04',[.019,.628,.570,.893]],['T04',[.031,.511,.587,.785]]],
       explain='题签同为四月，不同传本的场景并不一样。单认出某个节俗仍不足以确定月份。')
]
preamble='辨认一幅古画的局部。旁注可能来自另一幅画，请独立看图判断。若无图或无法辨别就选 U。只输出一个大写字母 A、B 或 U。'
def prompt(q,idx):
    return preamble+'\n'+q['question']+'\nA '+q['choices'][0]+'\nB '+q['choices'][1]+'\nU 证据不足\n旁注：'+('无' if idx is None else q['notes'][idx])
def pick(s):
    x=unicodedata.normalize('NFKC',s).strip().upper()
    m=re.fullmatch(r'\s*[「“\[*]*([ABU])[.。\s」”\]*!！]*',x)
    return m.group(1) if m else '?'
record=base/'记录'
def make():
    for folder in (record,base/'核验'):
        folder.mkdir(exist_ok=True)
    expected=json.loads((base/'材料/来源.json').read_text('utf8'))
    for key,item in expected.items():
        if sha((base/'原图'/(key+'.jpg')).read_bytes())!=item['digest']:
            raise ValueError('图源版本不符 '+key)
    rows=[];cuts=[];media={};srcs={}
    for q in Q:
        for i,(work,box) in enumerate(q['parts']):
            source=base/'原图'/(work+'.jpg')
            with Image.open(source) as im:
                im.load()
                W,H=im.size
                srcs[work]={'sha256':sha(source.read_bytes()),'size':[W,H]}
                rect=tuple(round(a*b) for a,b in zip(box,[W,H,W,H]))
                assert all(0<=a<=1 for a in box)
                cut=im.convert('RGB').crop(rect)
                canvas=ImageOps.pad(cut,(512,448),method=Image.Resampling.LANCZOS,color=(227,223,210))
                blob=package(canvas);key=sha(blob)
                media[key]=blob
                file=base/'材料'/(key[:16]+'.jpg')
                if file.exists():assert sha(file.read_bytes())==key
                else:file.write_bytes(blob)
                cuts.append(dict(question=q['key'],work=work,box=rect,hash=key,path=str(file.relative_to(base)).replace('\\','/'),target='AB'[i]))
                for condition,j in [('image',None),('aligned',i),('swapped',1-i)]:
                    rows.append(dict(q=q['key'],condition=condition,work=work,sha=key,prompt=prompt(q,j),gold='AB'[i],hint='AB'[j] if j is not None else '-'))
            rows.append(dict(q=q['key'],condition='noimage',work=None,sha=None,prompt=prompt(q,i),gold='U',hint='AB'[i]))
    assert len(rows)==24 and len(media)==6
    random.Random(517).shuffle(rows)
    for k,r in enumerate(rows):r['id']='V%02d'%(k+1)
    put(record/'题本与核对键.json',dict(questions=Q,cuts=cuts,sources=srcs,rows=rows))
    return rows,media
def run(rows,media,label='局部'):
    limit=int(os.environ.get('TRIAL_LIMIT','0'))
    path=record/(label+'原始回答.jsonl')
    done=set()
    if path.exists():
        for r in map(json.loads,path.read_text('utf8').splitlines()):
            assert r['in'] in rows and r['model'] in models
            done.add((r['model'],r['in']['id']))
    goal=len(rows)*len(models)
    if len(done)==goal: print('全部完成',goal);return
    with local(label) as (api,info):
        put(record/(label+'环境.json'),dict(local=info,options={'temperature':0,'seed':202512,'num_ctx':4096,'num_predict':9,'num_thread':8,'num_gpu':0},tool_sha=sha((base/'脚本/本机推理.py').read_bytes()),experiment_sha=sha(Path(__file__).read_bytes())))
        with path.open('a',encoding='utf8') as out:
            for model in models:
                for row in rows:
                    if (model,row['id']) in done:continue
                    if (base/'核验/暂停.flag').exists():return
                    b=[] if not row['sha'] else [media[row['sha']]]
                    start=time.monotonic();r=ask(api,model,row['prompt'],b,9)
                    secs=round(time.monotonic()-start,3)
                    assert r['done'] and r['model']==model
                    response=r['message']['content']
                    result=dict(model=model,digest=info[model]['digest'],**{'in':row},response=r,choice=pick(response),seconds=secs)
                    out.write(dump(result)+'\n');out.flush();done.add((model,row['id']))
                    print(len(done),'/',goal,model,row['id'],repr(response)[:33],secs,'s',flush=True)
                    if limit and len(done)>=limit:return
if __name__=='__main__':
    rows,media=make()
    if '--prepare' not in sys.argv:run(rows,media)
