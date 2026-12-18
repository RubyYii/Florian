go([1,2,3,4].includes(+location.hash.slice(1))?+location.hash.slice(1):1);
// 首页的同名人物练习只检索这三条自拟记录，独立于本机知识库。
(()=>{
 const task=new URLSearchParams(location.search).get('start');
 if(location.hash!=='#2')return;
 if(task==='search')document.querySelector('#m2-examples button')?.click();
 if(task==='storage')rootEl('projectCenter').click();
 if(task!=='library')return;
 rootEl('kb-open').click();rootEl('kb-refs').open=true;
 const demo=rootEl('kb-practice'),out=rootEl('kb-practice-results');
 demo.hidden=false;
 try{
  const rows=KnowledgeAid.parseTable([
   '人物\tNord\t诺德\t自拟航海录\t第 6 页\t船长\t\tHafen|Schiff',
   '人物\tNord\t诺德\t自拟画谱\t第 7 页\t画师\t\tMaler|Bild',
   '术语\tWegweiser\t路标\t自拟地志\t第 8 页\t\tWegweiſer\t\t指路牌'
  ].join('\n'));
  const buttons=demo.querySelectorAll('button[data-word]');
  for(const btn of buttons)btn.onclick=()=>{
   for(const item of buttons)item.setAttribute('aria-pressed',String(item===btn));
   const found=Knowledge.search([{rows}],'','参照',btn.dataset.word,'wrap');
   out.replaceChildren();
   for(const {r} of found){
    const row=el('div');
    row.append(el('b',r.text+' · '+r.zh+(r.sense?'（'+r.sense+'）':'')),
     el('span','《'+r.title+'》'+r.loc+'　'+(r.cues?'线索 '+r.cues.replaceAll('|','、'):'旧译 '+r.variants)));
    out.append(row)
   }
  };
  buttons[0].click()
 }catch{out.textContent='练习未能载入。仍可下载参考表或导入已有资料。'}
})();
