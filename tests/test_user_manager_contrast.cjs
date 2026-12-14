const {inlineSharedImports}=require('./frontend_source.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const out=path.resolve(process.env.CL_TEST_ARTIFACTS||'test-artifacts','user-manager-contrast');fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,channel:process.env.CL_TEST_BROWSER_CHANNEL||undefined});
 try{
 const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.setContent('<style>body{margin:12px;--primary-text-color:#121212;--secondary-text-color:#333;--card-background-color:#fff;background:#f5f5f5;font:14px Arial}main{max-width:1160px;margin:auto}</style><main></main>');
 await page.evaluate(()=>customElements.define('ha-card',class extends HTMLElement{constructor(){super();this.attachShadow({mode:'open'}).innerHTML='<style>:host{display:block}</style><slot></slot>';}}));
 await page.evaluate(inlineSharedImports(fs.readFileSync('custom_components/cl_control/frontend/cl-control-user-manager-card.mjs','utf8')));
 await page.evaluate(()=>{window.card=document.createElement('cl-control-user-manager-card');card._hass={user:{is_admin:true}};card._loaded=true;card._users=[{id:'u',name:'Utente di prova'}];card._selected='u';card._areas=[{id:'room',name:'Camera'}];card._commands=[{name:'Pulsante di prova',entity_id:'input_button.fixture',area_id:'room'}];card._policy={enabled:true,default_access:'full',profiles:{u:{areas:[],systems:['energy'],command_entities:['input_button.fixture']}}};card.setConfig({});document.querySelector('main').append(card);});
 for(const theme of ['light','dark']){
  await page.evaluate(theme=>{document.body.style.setProperty('--primary-text-color',theme==='light'?'#111':'#eee');document.body.style.background=theme==='light'?'#fff':'#111';},theme);
  for(const width of [320,390,768,1440]){
   await page.setViewportSize({width,height:900});
   const result=await page.evaluate(()=>{const root=card.shadowRoot;const color=s=>getComputedStyle(root.querySelector(s)).color;return {heading:color('h2'),muted:color('.muted'),warning:color('.warn'),select:color('select'),search:color('#commandSearch'),overflow:document.documentElement.scrollWidth>innerWidth};});
   assert.deepEqual(result,{heading:'rgb(245, 247, 252)',muted:'rgb(197, 214, 232)',warning:'rgb(255, 240, 211)',select:'rgb(245, 247, 252)',search:'rgb(245, 247, 252)',overflow:false});
   await page.screenshot({path:path.join(out,theme+'-'+width+'.png'),fullPage:true});
  }
 }
 assert.deepEqual(errors,[]);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
