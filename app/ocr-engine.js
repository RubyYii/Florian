// 双读只使用 Florian 随附的语言与 Tesseract.js 7 组件。词框位置均相对传入的原画布。
(() => {
  'use strict';
  const bundled=new Set(Object.keys(ScriptProof.names));
  // 样本入口可能与主页面不在同一目录。随包模型以引擎脚本所在目录为准。
  const scriptURL=document.currentScript?.src;
  const vendor=scriptURL?new URL('vendor/',scriptURL).href:'app/vendor/';
  const scripts = new Map(), pool = new Map();
  let active = null, idle;
  const stopped = () => new DOMException('已停止本次识别。', 'AbortError');
  function release(error) {
    clearTimeout(idle);
    for (const worker of pool.values()) worker.dispose(error);
    pool.clear();
  }
  function stop() {
    const job = active;
    active = null;
    const error = stopped();
    job?.reject(error);
    release(error);
  }
  window.addEventListener('pagehide', stop);
  function current(job) {
    if (active !== job) throw stopped();
  }
  // 页面脚本按需加载，禁止把调用参数直接当作远程路径。
  function load(path) {
    if (!scripts.has(path)) {
      const p = new Promise((resolve, reject) => {
        const node = document.createElement('script');
        node.src = path;
        node.onload = () => { node.remove(); resolve(); };
        node.onerror = () => { node.remove(); reject(Error('缺少本地识别文件，请检查解压目录。')); };
        document.head.append(node);
      });
      scripts.set(path, p);
      p.finally(() => scripts.delete(path)).catch(() => {});
    }
    return scripts.get(path);
  }
  function decode(s) {
    if (Uint8Array.fromBase64) return Uint8Array.fromBase64(s);
    const str = atob(s), data = new Uint8Array(str.length);
    for (let i = 0; i < str.length; i++) data[i] = str.charCodeAt(i);
    return data;
  }

  // 直接持有随包 worker 的句柄，使初始化、载入大字库期间也能马上终止。
  // 消息格式与 app/vendor/ocr.local.js 内置的 Tesseract.js 7 createWorker 一致。
  function createClient(code) {
    const url = URL.createObjectURL(new Blob([window.FlorianOCR.worker], {type:'text/javascript'}));
    let worker, pending, serial = 0;
    try { worker = new Worker(url); }
    catch (e) { URL.revokeObjectURL(url); throw e; }
    function dispose(error) {
      if (!worker) return;
      worker.terminate();
      worker = null;
      URL.revokeObjectURL(url);
      pending?.reject(error || stopped());
      pending = null;
    }
    function send(action, payload, progress, transfer = []) {
      if (!worker || pending) throw Error('识别进程不可用，请重新开始。');
      return new Promise((resolve, reject) => {
        const jobId = String(++serial);
        pending = {jobId, resolve, reject, progress};
        worker.postMessage({workerId:code, jobId, action, payload}, transfer);
      });
    }
    worker.onerror = worker.onmessageerror = () => {
      dispose(Error(code + ' 识别进程异常，已释放。'));
      if (pool.get(code) === client) pool.delete(code);
    };
    worker.onmessage = ({data:m}) => {
      if (!pending || pending.jobId !== m.jobId) return;
      if (m.status === 'progress') {
        if (m.data?.status === 'recognizing text') {
          try { pending.progress?.(Math.max(0, Math.min(100, Math.round(m.data.progress * 100)))); }
          catch (e) { dispose(e); }
        }
        return;
      }
      const done = pending;
      pending = null;
      if (m.status === 'resolve') done.resolve(m.data);
      else done.reject(Error(code + ' 未完成识别，请检查本机语言数据或重试。'));
    };
    const client = {dispose, send};
    return client;
  }
  async function acquire(job, code) {
    current(job);
    if (pool.has(code)) return pool.get(code);
    if (!window.FlorianOCR) await load(vendor+'ocr.local.js');
    current(job);
    const db = window.FlorianOCR;
    if (!db[code]) await load(vendor+'lang/' + code + '.js');
    current(job);
    if (!db[code] || !db.worker) throw Error('没有找到语言数据 ' + code);
    const client = createClient(code);
    pool.set(code, client);
    await client.send('load', {options:{lstmOnly:true}});
    current(job);
    const data = decode(db[code]);
    if(code==='latin')delete db[code]; // 大字系仅保留正在使用的 worker，不同时常驻 base64 副本。
    await client.send('loadLanguage', {
      langs:[{code, data}], options:{cacheMethod:'none', gzip:data[0] === 31 && data[1] === 139, lstmOnly:true}
    }, null, [data.buffer]);
    current(job);
    await client.send('initialize', {langs:code, oem:1, config:{}});
    current(job);
    return client;
  }
  function areas(W, H, layout, top, mid) {
    if (!W || !H) throw Error('请先打开原页。');
    if (layout === 'auto') return [{x:0,y:0,w:W,h:H,label:'整页',psm:'3'}];
    if (!['head','left','right','columns'].includes(layout) || !(top >= 0 && top < 100 && mid > 0 && mid < 100)) {
      throw Error('请核对报头与分栏设置。');
    }
    const t = Math.round(H * top / 100), m = Math.round(W * mid / 100);
    const pad = Math.max(3, Math.floor(W / 235)), list = [];
    if ((layout === 'columns' || layout === 'head') && t > 0)
      list.push({x:0,y:0,w:W,h:t,label:'报头',psm:'3'});
    if (layout === 'columns' || layout === 'left')
      list.push({x:0,y:t,w:m-pad,h:H-t,label:'左栏',psm:'6'});
    if (layout === 'columns' || layout === 'right')
      list.push({x:m+pad,y:t,w:W-m-pad,h:H-t,label:'右栏',psm:'6'});
    if (!list.length || list.some(r => r.w < 1 || r.h < 1)) throw Error('请检查报头高度和左右栏宽度。');
    return list;
  }
  async function crop(source, rect) {
    const {x,y,w,h} = rect, scale = Math.min(1.85, 2850 / Math.max(w,h));
    const width = Math.max(1, Math.round(w * scale)), height = Math.max(1, Math.round(h * scale));
    const c = document.createElement('canvas');
    c.width = width + 32; c.height = height + 32;
    try {
      const g = c.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0,0,c.width,c.height);
      g.imageSmoothingQuality = 'high';
      g.drawImage(source,x,y,w,h,16,16,width,height);
      const blob = await new Promise(resolve => c.toBlob(resolve, 'image/png'));
      if (!blob) throw Error('无法取得本页图像，请检查尺寸。');
      return {image:new Uint8Array(await blob.arrayBuffer()), width, height};
    } finally { c.width = c.height = 0; }
  }
  function append(out, data, rect, img) {
    const section = (data.text || '').trim();
    if (!section) return;
    if (out.text) out.text += '\n\n';
    const base = out.text.length;
    out.text += section;
    // TSV 的第 5 级为词。按行顺序校验，避免前一行少字时错绑到下一行的同名词。
    const groups = new Map();
    // 原生符号框与词框共用裁边和缩放。字串或边界不合时只保留原有词框。
    const symbols=new Map();
    for(const block of data.blocks||[])for(const par of block.paragraphs||[])
     for(const ln of par.lines||[])for(const token of ln.words||[]){
      const r=token.bbox;
      if(r&&token.symbols?.length)symbols.set([r.x0,r.y0,r.x1,r.y1,token.text].join('/'),token.symbols)
     }
    for (const row of (data.tsv || '').split(/\r?\n/)) {
      if (!row.startsWith('5\t')) continue;
      const t = row.split('\t'), word = t.slice(11).join('\t').trim();
      if (!word) continue;
      const key = t.slice(1,5).join('/');
      if (!groups.has(key)) groups.set(key, []);
      const v=t[10]?.trim()?Number(t[10]):NaN;
      const score=Number.isFinite(v)&&v>=0&&v<=100?Math.round(v*10)/10:null;
      groups.get(key).push({word,score,pos:t.slice(6,10).map(Number)});
    }
    const clip = (x,max) => Math.min(max, Math.max(0,x));
    const {x,y,w,h} = rect;
    const X = n => x + clip((n-16) * w / img.width, w);
    const Y = n => y + clip((n-16) * h / img.height, h);
    const lines = [...section.matchAll(/[^\r\n]+/g)].filter(m => m[0].trim());
    if (lines.length !== groups.size) return; // 原始识别文字仍保留，不臆测框的位置。
    let i = 0;
    for (const group of groups.values()) {
      const line = lines[i++], str = line[0];
      if (str.replace(/\s/g,'') !== group.map(v=>v.word).join('').replace(/\s/g,'')) continue;
      let at = 0;
      for (const {word,pos,score} of group) {
        at = str.indexOf(word, at);
        if (at < 0) break;
        const start = base + line.index + at, end = start + word.length;
        at += word.length;
        const [a,b,c,d] = pos;
        const box = [Math.floor(X(a)),Math.floor(Y(b)),Math.ceil(X(a+c)),Math.ceil(Y(b+d))];
        if (box[2] > box[0] && box[3] > box[1]) {
          const raw=symbols.get([a,b,a+c,b+d,word].join('/'));
          const result={text:word,start,end,box,score};
          if(raw&&raw.every(t=>t.bbox&&t.text)&&raw.map(t=>t.text).join('')===word){
            let offset=start;
            const glyphs=raw.map(t=>{
              const i=offset,r=t.bbox;offset+=t.text.length;
              return [i,offset,Math.floor(X(r.x0)),Math.floor(Y(r.y0)),Math.ceil(X(r.x1)),Math.ceil(Y(r.y1))]
            });
            if(glyphs.every(([i,j,x,y,r,b])=>j>i&&r>x&&b>y&&x>=box[0]&&y>=box[1]&&r<=box[2]&&b<=box[3]))result.glyphs=glyphs
          }
          out.words.push(result)
        }
      }
    }
  }
  async function process(job, canvas, regions, codes, progress) {
    const results = [];
    const limit = navigator.deviceMemory && navigator.deviceMemory <= 2 ? 1 : 2;
    for (let i = 0; i < codes.length; i += limit) {
      const batch = codes.slice(i,i+limit);
      current(job);
      for (const [code, worker] of pool) {
        if (!batch.includes(code)) { worker.dispose(); pool.delete(code); }
      }
      const group = await Promise.all(batch.map(async code => {
        const start = performance.now();
        progress(code + ' · 准备识别', {code,stage:'load'});
        const engine = await acquire(job, code);
        const out = {code, text:'', words:[], ms:0};
        return {engine, out, start};
      }));
      for (const rect of regions) {
        current(job);
        const img = await crop(canvas, rect);
        await Promise.all(group.map(async ({engine, out, start}) => {
          const {code} = out;
          const report = percent => {
            current(job);
            progress(code + ' · ' + rect.label + ' ' + percent + '%', {code,stage:'ocr',label:rect.label,percent});
            current(job);
          };
          async function read(psm) {
            report(0);
            await engine.send('setParameters', {params:{tessedit_pageseg_mode:psm,user_defined_dpi:'300'}});
            current(job);
            return engine.send('recognize', {image:img.image,options:{},output:{text:true,tsv:true,blocks:job.glyphBoxes}}, report);
          }
          let data = await read(rect.psm);
          if (!data.text?.trim() && ['3','5'].includes(rect.psm)) data = await read('6');
          report(100);
          append(out, data, rect, img);
          out.ms = Math.round(performance.now() - start);
        }));
      }
      for (const {out} of group) results.push(out);
    }
    return results;
  }
  async function run(canvas, {layout='auto',oneLine=false,lineGrid=false,singleGlyph=false,glyphBoxes=false,top=0,mid=50,progress=()=>{},models=['deu_latf','fraktur'],signal}={}) {
    if (signal?.aborted) throw stopped();
    if (active) throw Error('已有识别任务。请先停止或等待结束。');
    if (!Array.isArray(models) || !models.length || new Set(models).size !== models.length ||
        models.some(c => !bundled.has(c))) throw Error('请选择随包提供且不重复的识别模型。');
    const regions = ScriptProof.sortZones(areas(canvas?.width,canvas?.height,layout,+top,+mid),models[0]);
    if(lineGrid&&layout==='auto')regions[0].psm='6';
    if(oneLine&&layout==='auto'&&!ScriptProof.vertical(models[0]))regions[0].psm='7';
    if(singleGlyph&&layout==='auto')regions[0].psm='10';
    clearTimeout(idle);
    const job = active = {glyphBoxes:!!glyphBoxes};
    let timeout;
    const abort = () => { if (active === job) stop(); };
    const interrupt = new Promise((_, reject) => {
      job.reject = reject;
      timeout = setTimeout(() => reject(Error('识别超时，已释放进程。请缩小页面或重试。')), 180000);
    });
    signal?.addEventListener('abort', abort, {once:true});
    try {
      const result = await Promise.race([interrupt, process(job, canvas, regions, models.slice(), progress)]);
      current(job);
      idle = setTimeout(() => release(), 90000);
      return result;
    } catch (e) {
      if (active === job) release(e);
      throw e;
    } finally {
      clearTimeout(timeout);
      signal?.removeEventListener('abort', abort);
      if (active === job) active = null;
    }
  }
  window.FrakturEngine = Object.freeze({run,stop,append,decode});
})();
