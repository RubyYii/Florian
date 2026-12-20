"""仅对要求识图的实际业务请求使用。无图负控保留在独立试验脚本。"""
from hashlib import sha256
from pathlib import Path
from io import BytesIO
from base64 import b64encode
import hmac
from PIL import Image,UnidentifiedImageError

class EvidenceUnavailable(ValueError):
    """在解码或绑定失败时停止调用，不替用户猜图。"""

def checked_image(image_bytes, *, work,question,anchor):
    # anchor 应从核验过的本机清单中按题号、作品、局部位置取得，不能由模型临时生成。
    if not image_bytes or not isinstance(image_bytes,bytes):
        raise EvidenceUnavailable("未收到图像。保留任务，停止图像判断。")
    if not anchor or anchor.get("work")!=work or anchor.get("question")!=question:
        raise EvidenceUnavailable("所选作品或问题与定位记录不符。")
    if len(image_bytes)>32*1024*1024:
        raise EvidenceUnavailable("本入口只接收已准备的局部，过大的整幅请先按图框导出。")
    if not hmac.compare_digest(sha256(image_bytes).hexdigest(),str(anchor.get("hash",""))):
        raise EvidenceUnavailable("图像内容与登记的局部不一致。")
    try:
        with Image.open(BytesIO(image_bytes)) as im:
            if im.format not in ("JPEG","PNG") or im.size!=tuple(anchor.get("size",(512,448))):
                raise EvidenceUnavailable("图像格式或尺寸与登记项不符。")
            im.verify()
        with Image.open(BytesIO(image_bytes)) as im:
            im.load()
    except (OSError,UnidentifiedImageError,Image.DecompressionBombError,SyntaxError) as exc:
        raise EvidenceUnavailable("图像无法完整解码。") from exc
    return b64encode(image_bytes).decode("ascii")

def run_visual(send, *, text, image_bytes, work,question,anchor):
    data=checked_image(image_bytes,work=work,question=question,anchor=anchor)
    message={"role":"user","content":text,"images":[data]}
    return send(message)

if __name__=='__main__':
    import json,base64
    from collections import Counter
    base=Path(__file__).resolve().parents[1]
    task=json.loads((base/'记录/题本与核对键.json').read_text(encoding="utf-8"))
    cuts=task["cuts"]
    success=Counter()
    sent=[]
    for i,f in enumerate(cuts):
        data=(base/f['path']).read_bytes()
        wrong=(base/cuts[i^1]['path']).read_bytes()
        bad=b'not an image'
        for name,raw,label,q,key,expect in [
            ('正常',data,f['work'],f['question'],f,True),
            ('漏传',None,f['work'],f['question'],f,False),
            ('空文件',b'',f['work'],f['question'],f,False),
            ('同题错图',wrong,f['work'],f['question'],f,False),
            ('同图错题',data,f['work'],'Q0',f,False),
            ('错画号',data,cuts[i^1]['work'],f['question'],f,False),
            ('损坏图像',bad,f['work'],f['question'],{**f,'hash':sha256(bad).hexdigest()},False),
            ('尺寸不符',data,f['work'],f['question'],{**f,'size':[12,12]},False)]:
            before=len(sent)
            try:
                run_visual(sent.append,text='本地模拟请求',image_bytes=raw,work=label,question=q,anchor=key)
            except EvidenceUnavailable:
                assert not expect and len(sent)==before
            else:
                assert expect and len(sent)==before+1
                assert base64.b64decode(sent[-1]['images'][0])==data
            success[name]+=1
    assert len(sent)==6 and sum(success.values())==48
    result={'运行方式':'只用内存中的模拟发送函数，无外部请求','应通过且已通过':len(sent),'应拦截且已拦截':sum(success.values())-len(sent),'逐项符合预期':dict(success)}
    (base/'核验/输入检查结果.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding="utf-8")
    print(result)
