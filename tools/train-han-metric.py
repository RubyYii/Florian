"""离线字形向量训练。仅依赖已有的 1bit 模板，完全不读取页面、OCR 或参考释文。
Usage: python train-han-metric.py app/vendor/han-evidence.js <output.js> [steps]
"""
import sys, math, base64, json, time, hashlib
from pathlib import Path
import torch
from torch import nn
import torch.nn.functional as F
import numpy as np

torch.manual_seed(71820)
data = Path(sys.argv[1]).read_bytes()
cfg = json.loads(data.decode('utf-8-sig').split('globalThis.HanEvidenceData=')[1].strip().rstrip(';'))
x = np.concatenate([np.unpackbits(np.frombuffer(base64.b64decode(b['rows']), dtype='uint8'),bitorder='little').reshape(-1,1,32,32) for b in cfg['fonts']])
device = 'cuda'
torch.set_num_threads(2)
x = torch.tensor(x, device=device, dtype=torch.float32)
print(torch.cuda.get_device_name(), x.size(), hashlib.sha256(data).hexdigest(),flush=True)
steps = int(sys.argv[3]) if len(sys.argv)>3 else 4800
batch = 384
blocks = []
# 融合 BN 后使用纯 JS 逐层比对。4×4 末端投影保留部件位置。
a = 1
for b,pool in [(16,False),(24,True),(32,False),(40,True),(64,False),(64,True),(80,False)]:
    blocks.extend([nn.Conv2d(a,b,3,1,1,bias=False), nn.BatchNorm2d(b), nn.ReLU()])
    if pool: blocks.append(nn.MaxPool2d(2))
    a = b
layers=nn.Sequential(*blocks,nn.Flatten(),nn.Linear(a*16,96,bias=False),nn.BatchNorm1d(96)).to(device,memory_format=torch.channels_last)
opt = torch.optim.AdamW(layers.parameters(),lr=.0035,weight_decay=.01,fused=True)
sched = torch.optim.lr_scheduler.OneCycleLR(opt, .0035, total_steps=steps,pct_start=.075)
def rnd(*size):
    return torch.rand(*size,device=device)
def aug(z):
    n = len(z)
    # 训练时对特征张量施加倾斜、位置、宽窄、断笔与背景响应扰动
    coeff = rnd(n,2,3)*2-1
    coeff = coeff * z.new_tensor([[.18,.19,.13],[.14,.18,.13]]) + z.new_tensor([[1,0,0],[0,1,0]])
    grid=F.affine_grid(coeff,z.shape,align_corners=False)
    disp=F.interpolate(rnd(n,2,5,5)-.5,(32,32),mode='bicubic',align_corners=False)
    grid=grid+disp.permute(0,2,3,1)*rnd(n,1,1,1)*.245
    z=F.grid_sample(z,grid,align_corners=False)
    t=rnd(n,1,1,1)
    z=z+(F.max_pool2d(z,3,1,1)-z)*(t-.50).clamp(min=0)*1.75
    z=z-(F.max_pool2d(-z,3,1,1)+z)*(.33-t).clamp(min=0)*1.38
    z=(z>rnd(n,1,1,1)*.34+.29).float()
    coarse=F.interpolate(rnd(n,1,9,9),(32,32),mode='bilinear',align_corners=False)
    z=torch.where(coarse>1-.27*rnd(n,1,1,1)**2,1-z,z)
    z=torch.where(rnd(n,1,32,32)<.075*rnd(n,1,1,1)**3,1-z,z)
    return z
target=torch.arange(batch, device=device)
start=time.time()
for i in range(steps):
    a=x[torch.randint(len(x),(batch,),device=device)]
    inp=torch.cat((aug(a),torch.where(rnd(batch,1,1,1)<.55,a,aug(a)))).contiguous(memory_format=torch.channels_last)
    opt.zero_grad(set_to_none=True)
    with torch.autocast('cuda',dtype=torch.bfloat16):
        f=layers(inp)
    v,w=F.normalize(f.float()).chunk(2)
    logit = v @ w.T * 22
    loss=(F.cross_entropy(logit,target)+F.cross_entropy(logit.T,target))*.5
    loss.backward(); opt.step();sched.step()
    if (i+1)%250==0 or i==0:
        print(i+1,round(loss.item(),4),round((logit.argmax(1)==target).float().mean().item(),3),round(time.time()-start,1),flush=True)
layers.eval()
def encoded(z):
    return base64.b64encode(z.detach().contiguous().cpu().numpy().tobytes()).decode('ascii')
with torch.no_grad():
    out = F.normalize(torch.cat([layers(chunk.contiguous(memory_format=torch.channels_last)) for chunk in x.split(512)]))
    vectors=encoded(torch.round(127*out).to(torch.int8))
    spec=[]
    for idx,layer in enumerate(layers):
        if not isinstance(layer,(nn.Conv2d,nn.Linear)):continue
        bn=layers[idx+1]
        scale=bn.weight/torch.sqrt(bn.running_var+bn.eps)
        bias=bn.bias-bn.running_mean*scale
        if isinstance(layer,nn.Conv2d):
            w=(layer.weight*scale[:,None,None,None]).permute(2,3,1,0)
            spec.append([layer.out_channels, int(isinstance(layers[idx+3],nn.MaxPool2d)),encoded(w),encoded(bias)])
        else:
            w=(layer.weight*scale[:,None]).view(96,80,4,4).permute(2,3,1,0)
            spec.append([96,-1,encoded(w),encoded(bias)])
    pack=dict(v=1,src=hashlib.sha256(data).hexdigest(),layers=spec,vectors=vectors)
    Path(sys.argv[2]).write_text('/* Local character retrieval. See THIRD_PARTY.md. */\n;globalThis.HanMetricData='+json.dumps(pack,separators=(',',':'))+';\n',encoding='ascii',newline='\n')
    print('saved',sys.argv[2],round(time.time()-start,1),flush=True)
