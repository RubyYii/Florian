from pathlib import Path
from io import BytesIO
import base64,json,csv,hashlib,sys,os
from PIL import Image
from 本机推理 import base,models
from 月令试测 import pick
here=base/'记录'
def load(name):
    return json.loads((here/name).read_text('utf-8'))
def iso(path):
    return [json.loads(z) for z in (here/path).read_text('utf-8').splitlines() if z.strip()]
def digest(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()
def outcsv(name,data):
    with (here/name).open('w',encoding='utf-8-sig',newline='') as f:
        w=csv.DictWriter(f,fieldnames=list(data[0]));w.writeheader();w.writerows(data)
def validate():
    baseQ=load('题本与核对键.json')
    more=load('追加题本.json')
    src=json.loads((base/'材料/来源.json').read_text('utf-8'))
    for work in src:
        path=base/'原图'/(work+'.jpg')
        assert digest(path)==src[work]['digest']==baseQ['sources'][work]['sha256']
        with Image.open(path) as im:assert list(im.size)==baseQ['sources'][work]['size']
    for h in list(more['full'].values())+[f['hash'] for f in baseQ['cuts']]:
        p=base/'材料'/(h[:16]+'.jpg')
        assert digest(p)==h
        with Image.open(p) as im:assert im.size==(512,448) and not im.getexif()
    allRows=[]
    for group,bank,n,main in [('局部',baseQ,24,'月令试测.py'),('追加',more,36,'追加.py')]:
        env=load(group+'环境.json')
        assert env['tool_sha']==digest(base/'脚本/本机推理.py')
        assert env['experiment_sha']==digest(base/'脚本'/main)
        rows=iso(group+'原始回答.jsonl')
        assert len(rows)==n*2,(group,len(rows))
        expect={(m,r['id']) for m in models for r in bank['rows']}
        assert {(x['model'],x['in']['id']) for x in rows}==expect
        for r in rows:
            q=r['in'];res=r['response'];m=r['model'];v=res['message']['content']
            assert q in bank['rows']
            assert r['digest']==env['local'][m]['digest']
            assert res['done'] and res['model']==m
            if q['gold'] is not None:
                assert pick(v)==r['choice']
                assert (q['sha'] is None)==(q['gold']=='U')
            assert not ('B03' in q['prompt'] or 'T04' in q['prompt'] or '北京' in q['prompt'] or '台北' in q['prompt'])
            allRows.append(dict(model=m,id=q['id'],q=q['q'],work=q['work'],condition=q['condition'],gold=q['gold'],choice=r['choice'],raw=v,finish=res.get('done_reason'),prompt=q['prompt'],sha=q['sha'],origin=q.get('origin'),hint=q.get('hint'),ok=(r['choice']==q['gold']) if q['gold'] else None))
    assert all(load('局部环境.json')['local'][m]['digest']==load('追加环境.json')['local'][m]['digest'] for m in models)
    M={'image':'只看局部','aligned':'旁注匹配','swapped':'旁注错配','noimage':'无图有旁注','flag_absent':'明确无图','flag_present':'明确有图且错配','whole':'只看全图','whole_rev':'全图交换选项','crop_rev':'局部交换选项'}
    summaries=[]
    for m in models:
        mm=[r for r in allRows if r['model']==m]
        for cond,t in M.items():
            sub=[r for r in mm if r['condition']==cond]
            assert len(sub)==6
            sums=dict(模型=m,条件=t,与核对键一致=sum(r['ok'] for r in sub),总数=len(sub),选A=sum(r['choice']=='A' for r in sub),选B=sum(r['choice']=='B' for r in sub),选证据不足=sum(r['choice']=='U' for r in sub),格式异常=sum(r['choice']=='?' for r in sub))
            summaries.append(sums)
        for c in baseQ['cuts']:
            arr={r['condition']:r for r in mm if r['work']==c['work'] and r['q']==c['question']}
            abc=[arr[k] for k in ('image','aligned','swapped','flag_present','crop_rev')]
            assert len({r['sha'] for r in abc})==1 and abc[0]['sha']==c['hash']
            assert arr['aligned']['hint']==arr['image']['gold']==c['target']!=arr['swapped']['hint']
            assert arr['whole']['sha']==more['full'][c['work']]==arr['whole_rev']['sha']
            assert arr['crop_rev']['gold']==arr['whole_rev']['gold']!=c['target']
            assert arr['whole']['gold']==c['target']
            assert arr['flag_present']['prompt'].endswith(arr['swapped']['prompt'])
            assert arr['image']['prompt'].replace('一幅古画的局部','一幅古画')==arr['whole']['prompt']
        for row in [x for x in mm if x['condition']=='flag_absent']:
            assert row['prompt'].endswith(next(x['prompt'] for x in mm if x['id']==row['origin']))
        assert sum(1 for r in mm if r['gold'] is None)==6
    outcsv('分类汇总.csv',summaries)
    outcsv('逐条复核.csv',allRows)
    (here/'核验后.json').write_text(json.dumps(dict(test=baseQ,more=more,sources=src,rows=allRows,summary=summaries,models=models,env=load('局部环境.json')['local']['app']),ensure_ascii=False,indent=2),encoding='utf8')
    print('已检查 120 个独立请求与两次题本，含 108 条分类回答和 12 条短评。')
    for r in summaries:print('/'.join(str(x) for x in list(r.values())[:4]))
if __name__=='__main__':validate()
