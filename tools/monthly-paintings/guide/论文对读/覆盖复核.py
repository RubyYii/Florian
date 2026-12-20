from pathlib import Path
import csv
from PIL import Image
import json
here=Path(__file__).resolve().parent
data=json.loads((here.parent/"图源与定位.json").read_text(encoding="utf-8"))
def rows(filename):
 with (here/filename).open(encoding="utf-8-sig") as f:
  return list(csv.DictReader(f))
main=rows("画幅覆盖.csv")
cuts=rows("局部覆盖.csv")
for j,q in enumerate(data["images"],1):
 with Image.open(here.parent/q["path"]) as im:
  W,H=im.size
  assert (W,H)==(q["width"],q["height"])
 masks=[r for r in main if r["画幅"]==q["title"]]
 assert len(masks)==3
 for a in masks:
  kind=a["方式"]
  mask=Image.new("L",(W,H),0)
  count=0
  coords=[]
  for s in (640,1280,2560):
   step=3*s//4
   if W<s or H<s: continue
   def loc(n):
    count=1+(n-s)//step
    begin=[i*step for i in range(count)]
    if kind=="末端补窗": return sorted(set(begin+[n-s]))
    if kind=="等量重排": return [round(i*(n-s)/(count-1)) for i in range(count)] if count>1 else [(n-s)//2]
    return begin
   for x in loc(W):
    for y in loc(H):
     count+=1
     mask.paste(255,(x,y,x+s,y+s))
     coords.append((x,y,x+s,y+s))
  assert mask.histogram()[0]==int(a['未覆盖像素'])
  assert count==int(a['窗口数'])
  for f in [r for r in data['figures'] if r['month']==j]:
   left,top,right,bottom=f["rect"]
   ok=any(1e6*x<=left*W and 1e6*y<=top*H and 1e6*v>=right*W and 1e6*w>=bottom*H for x,y,v,w in coords)
   match=[z for z in cuts if z['画幅']==q['title'] and z['取窗方式']==kind and z['局部']==f["name"]]
   assert len(match)==1 and int(match[0]["完全容纳"])==ok
print("复核通过。十二个文件的实际尺寸、36组像素掩膜、72条局部包含关系均相符。")
