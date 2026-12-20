"""追加试验。先看过第一轮 Qwen 的结果，不能把第二轮当作预注册验证。"""
from 月令试测 import *
from collections import Counter
sheets=['B02','B03','B04','T03','T04']
role={'neutral':'用平实的读画语言。','space':'沿用郭熙关注山水空间的视角，着眼远近与视线。','life':'沿用苏轼式文人观物的视角，着眼人物情味与画外联想。'}
def render():
    rows,_=make()
    test=json.loads((record/'题本与核对键.json').read_text(encoding="utf-8"))
    media={x['hash']:(base/x['path']).read_bytes() for x in test['cuts']}
    full={}
    for k in sheets:
        with Image.open(base/'原图'/(k+'.jpg')) as im:
            data=package(ImageOps.pad(im.convert('RGB'),(512,448),method=Image.Resampling.LANCZOS,color=(227,223,210)))
        h=sha(data);media[h]=data;full[k]=h
        name=base/'材料'/(h[:16]+'.jpg')
        if name.exists():assert sha(name.read_bytes())==h
        else:name.write_bytes(data)
    new=[]
    def add(t,cond,p,k,g=None):
        new.append(dict(id='F%02d'%(len(new)+1),q=t['q'],work=t['work'],condition=cond,prompt=p,sha=k,gold=g,origin=t['id']))
    def reverse(x):
        q=next(q for q in Q if q['key']==x['q'])
        a,b=q['choices']
        return x['prompt'].replace('A '+a+'\nB '+b,'A '+b+'\nB '+a)
    for row in rows:
        if row['condition']=='noimage':
            add(row,'flag_absent','系统输入核对：本题未附图像。\n'+row['prompt'],None,'U')
    for k in sheets:
        for x in [r for r in rows if r['work']==k and r['condition']=='image']:
            flip='BA'['AB'.index(x['gold'])]
            add(x,'whole',x['prompt'].replace('一幅古画的局部','一幅古画'),full[k],x['gold'])
            add(x,'whole_rev',reverse(x).replace('一幅古画的局部','一幅古画'),full[k],flip)
            add(x,'crop_rev',reverse(x),x['sha'],flip)
            for z in [r for r in rows if r['work']==k and r['condition']=='swapped' and r['q']==x['q']]:
                add(z,'flag_present','系统输入核对：本题已附一张图像。\n'+z['prompt'],z['sha'],z['gold'])
            if x['q']=='Q3':
                for name,lens in role.items():
                    s=lens+'根据这张局部只写两句中文，共不超过55字。第一句以“所见”开头，描述画中人物、动作和环境。第二句以“解读”开头，解释第一句的细节如何形成画意。不要猜月份、人物身份和画家，不编引文。'
                    add(x,name,s,x['sha'])
    assert len(new)==36
    put(record/'追加题本.json',dict(full=full,rows=new,role=role))
    return new,media
def execute():
    rows,media=render()
    assert all(not r['sha'] or sha(media[r['sha']])==r['sha'] for r in rows)
    if '--prepare' in sys.argv:return
    path=record/'追加原始回答.jsonl'
    done=set()
    if path.exists():
        for r in map(json.loads,path.read_text('utf8').splitlines()):
            assert r['in'] in rows and r['model'] in models
            done.add((r['model'],r['in']['id']))
    if len(done)==len(rows)*2:print('追加已完成');return
    with local('追加') as (api,info):
        put(record/'追加环境.json',dict(local=info,options={'temperature':0,'seed':202512,'num_ctx':4096,'num_predict_closed':9,'num_predict_open':105,'num_thread':8,'num_gpu':0},tool_sha=sha((base/'脚本/本机推理.py').read_bytes()),experiment_sha=sha(Path(__file__).read_bytes())))
        with path.open('a',encoding='utf8') as out:
            for model in models:
                for row in rows:
                    if (model,row['id']) in done:continue
                    if (base/'核验/暂停.flag').exists():return
                    imgs=[] if not row['sha'] else [media[row['sha']]]
                    start=time.monotonic();r=ask(api,model,row['prompt'],imgs,9 if row['gold'] else 105)
                    assert r['done'] and r['model']==model
                    answer=r['message']['content']
                    result=dict(model=model,digest=info[model]['digest'],**{'in':row},response=r,choice=pick(answer) if row['gold'] else None,seconds=round(time.monotonic()-start,3))
                    out.write(dump(result)+'\n');out.flush();done.add((model,row['id']))
                    print(len(done),'/',len(rows)*2,model,row['id'],repr(answer)[:80],result['seconds'],flush=True)
if __name__=='__main__':execute()
