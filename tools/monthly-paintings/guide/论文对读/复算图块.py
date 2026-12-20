"""只复算公开 src/preprocess.py 中循环产生的坐标，不加载模型，不使用论文当年的实验原件。
公开快照 https://github.com/yha9806/VULCA-EMNLP2025/blob/04ee0627a87001bc85f056cb790d903e3a22e279/src/preprocess.py#L51-L106
在任意目录运行 python 复算图块.py。只读取上一层导读清单及十二幅图，写入当前脚本目录。
"""
from pathlib import Path
import csv, hashlib, json
base = Path(__file__).resolve().parent
art = json.loads((base.parent/'图源与定位.json').read_text(encoding="utf-8"))
modes = ['公开循环','等量重排','末端补窗']
sizes = (2560,1280,640)
def axis(n,s,mode):
    if n < s: return []
    stride = int(s*.75)
    starts = list(range(0,n-s+1,stride))
    if mode==modes[1]:
        if len(starts)==1: return [(n-s)//2]
        return [round((n-s)*i/(len(starts)-1)) for i in range(len(starts))]
    if mode==modes[2] and starts[-1]!=n-s:
        starts.append(n-s)
    return starts
def grid(W,H,mode):
    return [(x,y,x+s,y+s) for s in sizes for y in axis(H,s,mode) for x in axis(W,s,mode)]
def intersect(a,b):
    l,t,r,d=a
    x,y,u,v=b
    return max(0,min(r,u)-max(l,x))*max(0,min(d,v)-max(t,y))
def union_area(rects):
    xs=sorted({x for p in rects for x in (p[0],p[2])})
    total=0
    for a,b in zip(xs,xs[1:]):
        ys=sorted((t,d) for l,t,r,d in rects if l<=a and r>=b)
        end=0
        for t,d in ys:
            total+=(b-a)*max(0,d-max(t,end))
            end=max(end,d)
    return total
def writecsv(file,rows):
    with (base/file).open('w',newline='',encoding='utf-8-sig') as f:
        w=csv.DictWriter(f,fieldnames=list(rows[0])); w.writeheader(); w.writerows(rows)
assert len(art['images'])==12 and len(art['figures'])==24
allstats=[]; detail=[]
for i,obj in enumerate(art['images'],1):
    W,H=obj['width'],obj['height']
    data=(base.parent/obj['path']).read_bytes()
    assert hashlib.sha256(data).hexdigest()==obj['sha256']
    title=obj['title']
    chosen=[z for z in art['figures'] if z['month']==i]
    assert len(chosen)==2 and all(f['title']==title for f in chosen)
    bcount=len(grid(W,H,modes[0]))
    for mode in modes:
        boxes=grid(W,H,mode)
        if mode==modes[1]: assert bcount==len(boxes)
        assert all(0<=x<r<=W and 0<=y<d<=H for x,y,r,d in boxes)
        full=0
        for ob in chosen:
            a,b,c,d=ob['rect']
            rect=(a*W//1000000,b*H//1000000,(c*W+999999)//1000000,(d*H+999999)//1000000)
            best=max(boxes,key=lambda x:intersect(x,rect))
            num,den=intersect(best,rect),intersect(rect,rect)
            ok=int(num==den)
            full+=ok
            detail.append(dict(画幅=title,局部=ob['name'],取窗方式=mode,局部框=rect,最佳单窗=best,完全容纳=ok,最大单窗占局部比例=round(num/den,6)))
        area=union_area(boxes)
        assert 0<area<=W*H and (mode!=modes[2] or area==W*H)
        allstats.append(dict(画幅=title,方式=mode,宽=W,高=H,窗口数=len(boxes),未覆盖像素=W*H-area,像素覆盖率=round(area/(W*H),6),完全容纳局部数=full))
for mode in modes:
    rows=[r for r in allstats if r['方式']==mode]
    print(mode,dict(窗口数=sum(r['窗口数'] for r in rows),完整覆盖画幅=sum(r['未覆盖像素']==0 for r in rows),完整容纳局部=sum(r['完全容纳局部数'] for r in rows),单幅覆盖均值=round(sum(r['像素覆盖率'] for r in rows)/12,4)))
print('公开循环未完整容纳',[(r['画幅'],r['局部'],r['最大单窗占局部比例']) for r in detail if r['取窗方式']==modes[0] and not r['完全容纳']])
writecsv('画幅覆盖.csv',allstats)
writecsv('局部覆盖.csv',detail)
