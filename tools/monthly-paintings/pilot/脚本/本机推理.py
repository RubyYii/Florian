"""只连接随脚本启动的 Ollama 环回端口，禁止云服务，不下载模型。"""
from pathlib import Path
import os,subprocess,time,shutil,json,base64,urllib.request,socket,sys
from contextlib import contextmanager
from io import BytesIO
from PIL import Image
base=Path(__file__).resolve().parents[1]
models=('qwen3-vl:4b-instruct','gemma3:4b')
def package(im):
    data=BytesIO()
    im.convert('RGB').save(data,'JPEG',quality=95,subsampling=0)
    return data.getvalue()
@contextmanager
def local(append='实测'):
    exe=shutil.which('ollama')
    assert exe,'请先配置本机 Ollama'
    env=os.environ.copy()
    with socket.socket() as s:
        s.bind(('127.0.0.1',0)); port=s.getsockname()[1]
    host=f'127.0.0.1:{port}'
    env.update(CUDA_VISIBLE_DEVICES='-1',ROCR_VISIBLE_DEVICES='-1',OLLAMA_VULKAN='0',OLLAMA_HOST=host,OLLAMA_NO_CLOUD='1',OLLAMA_NUM_PARALLEL='1',OLLAMA_MAX_LOADED_MODELS='1',OLLAMA_KEEP_ALIVE='3m',OLLAMA_CONTEXT_LENGTH='4096')
    cli=urllib.request.build_opener(urllib.request.ProxyHandler({}))
    def api(path,data=None,timeout=280):
        req=urllib.request.Request('http://'+host+'/api/'+path,data=json.dumps(data,ensure_ascii=False).encode() if data is not None else None,headers={'Content-Type':'application/json'})
        with cli.open(req,timeout=timeout) as resp:return json.load(resp)
    with (base/'核验'/('推理服务_'+append+'.log')).open('ab') as log:
        p=subprocess.Popen([exe,'serve'],env=env,creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0),stdout=log,stderr=log)
        try:
            for _ in range(55):
                if p.poll() is not None:raise RuntimeError('离线服务提前退出')
                try:
                    tags={s['name']:s for s in api('tags',timeout=1.6)['models']}
                    break
                except OSError:time.sleep(.45)
            else:raise RuntimeError('离线环回连接未就绪')
            assert set(models)<=set(tags),(list(tags),models)
            info={name:{k:tags[name][k] for k in ('name','digest','size','details')} for name in models}
            info['app']=api('version')
            print('local service',info['app'],[i for i in info if i!='app'],flush=True)
            yield api,info
        finally:
            if p.poll() is None:
                for model in models:
                    try:
                        if model in {m.get('name') for m in api('ps',timeout=2).get('models',[])}:api('generate',{'model':model,'keep_alive':0},timeout=14)
                    except Exception:pass
                p.terminate()
                try:p.wait(timeout=9)
                except subprocess.TimeoutExpired:p.kill();p.wait(timeout=5)
def ask(api,model,prompt,images,cap=210):
    msg={'role':'user','content':prompt}
    if images:msg['images']=[base64.b64encode(i).decode('ascii') for i in images]
    req={'model':model,'messages':[msg],'stream':False,'options':{'num_gpu':0,'num_thread':8,'temperature':0,'seed':202512,'num_ctx':4096,'num_predict':cap},'keep_alive':'3m'}
    return api('chat',req)
if __name__=='__main__':
    with local('自检') as (api,info):
        im=Image.new('RGB',(192,192),(0,80,218))
        for model in models:
            r=ask(api,model,'请用一个词回答这张图片的主要颜色。',[package(im)],32)
            print(model,r['message']['content'][:100],r.get('done_reason'),flush=True)
