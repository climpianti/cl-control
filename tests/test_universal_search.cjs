const {inlineSharedImports}=require('./frontend_source.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const out=path.resolve(process.env.CL_TEST_ARTIFACTS||'test-artifacts','universal-search');
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,channel:process.env.CL_TEST_BROWSER_CHANNEL||undefined});
 try{
 const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.setContent('<style>body{margin:12px;background:#f4f6f9;color:#111;font:14px Arial}main{max-width:1160px;margin:auto}</style><main></main>');
 const source=inlineSharedImports(fs.readFileSync('custom_components/cl_control/frontend/cl-control-entity-search-card.mjs','utf8')).replace(/export function /g,'function ');
 await page.evaluate(source);
 await page.evaluate(()=>{
  window.loadCardHelpers=async()=>({createCardElement:config=>{const el=document.createElement('div');el.dataset.entity=config.entity||config.card?.entity||'';el.textContent=config.name||config.card?.name||config.heading||'';el.style.cssText='padding:16px;background:#15283e;color:white;border-radius:12px';return el;}});
  window.states={'light.led':{state:'on'},'light.off':{state:'off'},'switch.garden':{state:'on'},'input_button.command':{state:'2026-01-01'},'camera.test':{state:'unavailable'}};
  window.card=document.createElement('cl-control-entity-search-card');
  card.setConfig({module:'area',groups:[
    {name:'Luci',module:'lights',heading_card:{type:'heading',heading:'Luci'},entities:[{entity:'light.led',name:'LED Cucìna'},{entity:'light.off',name:'LED bagno'}]},
    {name:'Interruttori',module:'switches',entities:[{entity:'switch.garden',name:'Giardino'}]},
    {name:'Comandi',module:'commands',entities:[{entity:'input_button.command',name:'Comando',require_confirmation:true}]},
    {name:'Telecamere',module:'cameras',entities:[{type:'custom:cl-control-home-surface',card:{entity:'camera.test',name:'Telecamera'}}]}
  ]});
  card.hass={states};document.querySelector('main').append(card);
 });
 const el=page.locator('cl-control-entity-search-card');
 const result=async expected=>{await page.waitForFunction(n=>card.shadowRoot.querySelectorAll('.tiles [data-entity]').length===n,expected.length);
  assert.deepEqual(await page.evaluate(()=>[...card.shadowRoot.querySelectorAll('.tiles [data-entity]')].map(e=>e.dataset.entity)),expected);};
 await result(['light.led','switch.garden','light.off','input_button.command','camera.test']);
 await el.locator('input').fill('cucina');await result(['light.led']);
 await el.locator('button[aria-label="Cancella ricerca"]').click();
 await el.locator('[data-filter=active]').click();await result(['light.led','switch.garden']);
 await page.evaluate(()=>{states['switch.garden']={state:'off'};card.hass={states};});
 await result(['light.led']);
 await el.locator('[data-filter=inactive]').click();await result(['light.off','switch.garden']);
 await el.locator('input').fill('giardino');await result(['switch.garden']);
 await el.locator('input').fill('nessun risultato');await result([]);
 await el.locator('button[aria-label="Cancella ricerca"]').click();
 await el.locator('[data-filter=all]').click();
 await result(['light.led','light.off','switch.garden','input_button.command','camera.test']);
 for(const width of [320,390,768,1440]){
   await page.setViewportSize({width,height:900});
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   await page.screenshot({path:path.join(out,'search-'+width+'.png'),fullPage:true});
 }
 assert.deepEqual(errors,[]);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
