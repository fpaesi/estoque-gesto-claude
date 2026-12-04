// uso: node hshot.js <dir-build> <steps.json> <prefixo-saida>
const fs=require('fs');const {chromium}=require('playwright');
const [dir,stepsF,out]=process.argv.slice(2);const steps=JSON.parse(fs.readFileSync(stepsF,'utf8'));
(async()=>{const b=await chromium.launch();
 for(const vp of steps.viewports||[{name:'fone',w:390,h:844}]){
  const ctx=await b.newContext({viewport:{width:vp.w,height:vp.h},deviceScaleFactor:1,hasTouch:true,isMobile:vp.w<500});
  const p=await ctx.newPage();
  p.on('pageerror',e=>console.log('ERRO',e.message.slice(0,300)));
  p.on('console',m=>{if(m.type()==='error')console.log('console.error',m.text().slice(0,200));});
  await p.route('**/*',r=>r.request().url().startsWith('file:')?r.continue():r.abort());
  if(steps.papel)await p.addInitScript(k=>{try{localStorage.setItem('gesto-hml-usuario',k)}catch(e){}},steps.papel);
  await p.goto('file://'+dir+'/index.html');await p.waitForTimeout(1500);
  for(const s of steps.shots){try{if(s.js)await p.evaluate(s.js);}catch(e){console.log('FALHOU',s.name,e.message.slice(0,300));}
   await p.waitForTimeout(s.wait||500);if(s.name)await p.screenshot({path:`${out}-${vp.name}-${s.name}.png`});
   if(s.text)console.log(s.name,'=>',(await p.evaluate(s.text)));}
  await ctx.close();}
 await b.close();})();
