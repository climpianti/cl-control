import { GLASS_SURFACE } from './cl-control-glass.mjs';
/* CL Control Media: Glass presentation adapted from the user supplied CL Glass 1.0.1. */
export class CLControlMediaCard extends HTMLElement {
  setConfig(config) {
    if (!config.entity?.startsWith('media_player.')) throw new Error('Specificare una entità media_player');
    this._config = {...config};
    if (!this.shadowRoot) this.attachShadow({mode:'open'});
    this._render();
    if (this._hass) this._update();
  }
  set hass(hass) { this._hass=hass; if(this._config) this._update(); }
  getCardSize() { return 4; }
  getGridOptions() { return {columns:12,rows:4,min_columns:6,min_rows:4}; }
  _render() {
    this.shadowRoot.innerHTML=`
    <style>
    :host{display:block;min-width:0;--accent-a:#39adff;--accent-b:#bd65f3}
    *{box-sizing:border-box}
    ha-card{position:relative;isolation:isolate;height:224px;width:100%;max-width:820px;margin:auto;overflow:hidden;border-radius:25px;color:#f6f7fb;font-family:var(--paper-font-body1_-_font-family,Arial,sans-serif);${GLASS_SURFACE}}
    .blur{position:absolute;inset:-24px;background-position:center;background-size:cover;filter:blur(17px);opacity:.22;z-index:-2;pointer-events:none}
    .veil{position:absolute;inset:0;background:linear-gradient(90deg,#0e17234d,#12162066);z-index:-1;pointer-events:none}
    button{appearance:none;border:0;color:inherit;font:inherit;cursor:pointer;display:grid;place-items:center;background:#ffffff0c;transition:background .15s,transform .15s;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
    button[hidden]{display:none!important}button:hover:not(:disabled){background:#ffffff20}button:active:not(:disabled){transform:scale(.94)}button:disabled{opacity:.27;cursor:default}button:focus-visible,select:focus-visible,input:focus-visible{outline:2px solid #67c5ff;outline-offset:3px}
    ha-icon{--mdc-icon-size:24px;display:block}
    .device{position:absolute;top:22px;left:24px;width:35px;--mdc-icon-size:30px;color:#fff;filter:drop-shadow(0 0 4px #8b8fff)}
    .text{position:absolute;top:21px;left:80px;right:175px;min-width:0}
    .name{font-size:18px;font-weight:650;line-height:25px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;letter-spacing:-.3px}
    .subtitle{font-size:13px;line-height:20px;color:#c6c8d0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .more{position:absolute;top:14px;right:14px;width:32px;height:36px;border-radius:12px;background:transparent}
    .cover{position:absolute;right:65px;top:30px;width:116px;height:99px;border-radius:19px;background:linear-gradient(140deg,#60b6f4,#323456 50%,#8a47c6);box-shadow:inset 0 1px 2px #fff5,0 6px 18px #0004;overflow:hidden;display:grid;place-items:center;border:1px solid #c9b1ff33}
    .cover ha-icon{--mdc-icon-size:55px;color:#bbacffbb;filter:drop-shadow(0 3px 8px #15123a77)}
    .cover img{width:100%;height:100%;object-fit:cover;position:absolute;inset:0}
    .cover img[hidden]{display:none}
    .transport{position:absolute;left:26px;top:88px;display:flex;align-items:center;gap:22px}
    .round{width:44px;height:44px;border-radius:50%}
    .primary{width:55px;height:55px;border-radius:50%;padding:3px;background:linear-gradient(145deg,var(--accent-b),#b68aff 35%,var(--accent-a));box-shadow:0 0 12px #9577ff66}
    .primary:hover:not(:disabled){background:linear-gradient(145deg,#d29bff,#52c6ff)}
    .primary span{width:100%;height:100%;display:grid;place-items:center;border-radius:50%;background:#262b38;box-shadow:inset 0 0 7px #d9c9ff33}
    .primary ha-icon{--mdc-icon-size:31px}
    .bottom{position:absolute;bottom:19px;left:22px;right:20px;height:41px;display:flex;align-items:center;gap:12px}
    .mute{width:37px;height:37px;border-radius:50%;background:transparent;flex:none}
    .volume{flex:1;min-width:45px;margin-right:26px}
    input[type=range]{appearance:none;-webkit-appearance:none;display:block;width:100%;height:7px;border-radius:8px;cursor:pointer;outline-offset:7px;background:#ffffff28}
    input[type=range]::-webkit-slider-thumb{appearance:none;width:19px;height:19px;border-radius:50%;background:#fff;border:0;box-shadow:0 2px 6px #0004}
    input[type=range]::-moz-range-thumb{width:19px;height:19px;border-radius:50%;background:#fff;border:0}
    .volume-step{display:flex;gap:12px;align-items:center}
    .volume-step button{width:44px;height:35px;border-radius:12px}
    .volume-step[hidden],.slider-wrap[hidden]{display:none}
    .tools{display:flex;align-items:center;gap:13px;margin-left:auto}
    .tool{position:relative;width:42px;height:39px;border-radius:13px;background:#ffffff0d}
    .tool select{position:absolute;inset:0;opacity:0;width:100%;height:100%;cursor:pointer;color-scheme:dark}
    .power{position:absolute;right:18px;top:105px;width:30px;height:30px;border-radius:50%;background:#ffffff0d}
    .power ha-icon{--mdc-icon-size:20px}
    .notice{position:absolute;left:24px;top:150px;font-size:11px;color:#bfc7d4;right:165px;white-space:nowrap;text-overflow:ellipsis;overflow:hidden}
    .error{position:absolute;inset:0;z-index:5;background:#17202df2;display:grid;place-items:center;padding:24px;text-align:center;font-size:13px}
    .alexa[hidden]{display:none!important}
    .error[hidden]{display:none}
    @media(prefers-reduced-motion:reduce){button{transition:none}}
    .more,.mute,.tool,.power,.round{min-width:44px;min-height:44px}.volume-step button{min-height:44px}input[type=range]{height:24px;background-size:100% 7px!important;background-repeat:no-repeat!important;background-position:center!important}
    @media(max-width:480px){.text{left:65px;right:116px;top:22px}.name{font-size:16px}.device{left:20px;width:28px}.cover{right:22px;top:67px;width:82px;height:78px;border-radius:17px}.cover ha-icon{--mdc-icon-size:44px}.transport{left:22px;top:88px;gap:16px}.round{width:38px;height:38px}.primary{width:50px;height:50px}.volume{margin-right:3px}.bottom{left:16px;right:16px;gap:6px}.tools{gap:7px}.tool{width:36px}.notice{left:22px;top:148px;right:112px;font-size:10px}.power{top:18px;right:49px;width:27px;height:27px}.more{right:10px;top:14px}.text{right:95px}.cover{top:72px}}
    .more,.mute,.tool,.power,.round{min-width:44px;min-height:44px}.bottom{bottom:14px;height:44px}.power{right:52px;top:8px}.more{right:8px;top:8px}@media(max-width:360px){.transport{left:16px;gap:10px}.cover{right:16px;width:70px}.text{left:60px;right:103px}.notice{left:16px;right:95px}}
    </style>
    <ha-card>
      <div class="blur"></div><div class="veil"></div>
      <ha-icon class="device"></ha-icon>
      <div class="text"><div class="name"></div><div class="subtitle"></div></div>
      <button class="more" aria-label="Informazioni dispositivo" title="Informazioni dispositivo"><ha-icon icon="mdi:dots-vertical"></ha-icon></button>
      <div class="cover"><ha-icon icon="mdi:music-note"></ha-icon><img hidden alt="Copertina multimediale"></div>
      <div class="transport">
        <button class="round prev" aria-label="Precedente" title="Precedente"><ha-icon icon="mdi:skip-previous"></ha-icon></button>
        <button class="primary play" aria-label="Riproduci o pausa" title="Riproduci o pausa"><span><ha-icon icon="mdi:play"></ha-icon></span></button>
        <button class="round next" aria-label="Successivo" title="Successivo"><ha-icon icon="mdi:skip-next"></ha-icon></button>
      </div>
      <button class="power" aria-label="Accensione" title="Accensione"><ha-icon icon="mdi:power"></ha-icon></button>
      <div class="notice"></div>
      <div class="bottom">
        <button class="mute" aria-label="Attiva o disattiva audio" title="Audio"><ha-icon icon="mdi:volume-high"></ha-icon></button>
        <div class="volume"><div class="slider-wrap"><input type="range" min="0" max="100" step="1" aria-label="Volume"></div><div class="volume-step" hidden><button class="minus" aria-label="Diminuisci volume"><ha-icon icon="mdi:minus"></ha-icon></button><button class="plus" aria-label="Aumenta volume"><ha-icon icon="mdi:plus"></ha-icon></button></div></div>
        <div class="tools"><button class="tool alexa" hidden aria-label="Funzioni Alexa" title="Funzioni Alexa"><ha-icon icon="mdi:amazon-alexa"></ha-icon></button><button class="tool sources" aria-label="Sorgenti e app" title="Sorgenti e app"><ha-icon icon="mdi:play-box-multiple-outline"></ha-icon><select aria-label="Seleziona sorgente" hidden></select></button><button class="tool remote" aria-label="Apri telecomando completo" title="Telecomando completo"><ha-icon icon="mdi:remote-tv"></ha-icon></button></div>
      </div>
      <div class="error" hidden role="alert"></div>
    </ha-card>`;
    const q=s=>this.shadowRoot.querySelector(s);
    q('.more').onclick=()=>this._more();
    q('.remote').onclick=()=>this._navigate();
    q('.alexa').onclick=()=>this._showAlexa();
    q('.cover').onclick=()=>this._navigate();
    q('.sources').onclick=e=>{if(e.target.tagName!=='SELECT' && !this._sources?.length) this._more();};
    q('select').onchange=e=>{if(e.target.value) this._call('media_player','select_source',{source:e.target.value});};
    q('.prev').onclick=()=>this._call('media_player','media_previous_track');
    q('.next').onclick=()=>this._call('media_player','media_next_track');
    q('.play').onclick=()=>this._call('media_player',this._state?.state==='playing'?'media_pause':'media_play');
    q('.mute').onclick=()=>this._config.volume_remote?this._remoteKey('MUTE'):this._call('media_player','volume_mute',{is_volume_muted:!this._state?.attributes.is_volume_muted});
    q('.minus').onclick=()=>this._config.volume_remote?this._remoteKey('VOLUME_DOWN'):this._call('media_player','volume_down');
    q('.plus').onclick=()=>this._config.volume_remote?this._remoteKey('VOLUME_UP'):this._call('media_player','volume_up');
    q('input').oninput=e=>this._paintVolume(Number(e.target.value));
    q('input').onchange=e=>this._call('media_player','volume_set',{volume_level:Number(e.target.value)/100});
    q('.power').onclick=()=>{
      if(this._online) this._call('media_player','turn_off');
      else if(this._config.wake_entity) this._call('button','press',{},this._config.wake_entity,true);
      else if(this._features&128) this._call('media_player','turn_on',{},null,true);
    };
    q('img').onerror=()=>{q('img').hidden=true;q('.blur').style.backgroundImage='none';};
  }
  _update() {
    const q=s=>this.shadowRoot.querySelector(s),s=this._hass.states[this._config.entity];
    this._state=s;this._features=Number(s?.attributes.supported_features||0);
    this._online=!!s && !['off','unavailable','unknown'].includes(s.state);
    this._syncRemoteDialog();
    this._syncAlexaDialog();
    const a=s?.attributes||{},f=this._features;
    q('.name').textContent=this._config.name||a.friendly_name||this._config.entity; q('.name').title=q('.name').textContent;
    q('.device').setAttribute('icon',this._config.icon||(this._config.alexa_entities?.length?'mdi:amazon-alexa':'mdi:speaker'));
    q('.alexa').hidden=!this._config.alexa_entities?.length;
    const stateNames={off:'Spento',unavailable:'Non raggiungibile',unknown:'Stato non disponibile',paused:'In pausa',idle:'Pronto',on:'Acceso',playing:'In riproduzione'};
    q('.subtitle').textContent=this._online?(a.media_title||a.source||this._config.subtitle||stateNames[s.state]):(stateNames[s?.state]||'Non disponibile');
    q('.notice').textContent=this._online?(this._config.subtitle||''):(!this._config.wake_entity && !(f&128)?'Accensione non configurata':'');
    q('.play ha-icon').setAttribute('icon',s?.state==='playing'?'mdi:pause':'mdi:play');
    q('.play').setAttribute('aria-label',s?.state==='playing'?'Pausa':'Riproduci');
    q('.play').disabled=!this._online||!(f&(s?.state==='playing'?1:16384));
    q('.prev').disabled=!this._online||!(f&16);q('.next').disabled=!this._online||!(f&32);
    q('.mute').disabled=!this._online||(!this._config.volume_remote&&!(f&8));
    q('.mute ha-icon').setAttribute('icon',a.is_volume_muted?'mdi:volume-off':'mdi:volume-high');
    const slider=!!(f&4)&&Number.isFinite(a.volume_level);
    q('.slider-wrap').hidden=!slider;q('.volume-step').hidden=slider;
    q('input').disabled=!this._online;
    q('.minus').disabled=q('.plus').disabled=!this._online||(!this._config.volume_remote&&!(f&(4|1024)));
    if(slider&&this.shadowRoot.activeElement!==q('input')){q('input').value=Math.round(a.volume_level*100);this._paintVolume(Number(q('input').value));}
    const canPower=this._config.show_power!==false && (!!this._config.wake_entity||!!(f&(128|256)));
    q('.power').hidden=!canPower;q('.power').disabled=this._online?!(f&256):(!this._config.wake_entity&&!(f&128));
    q('.power').title=this._online?'Spegni':'Accendi';
    const sources=Array.isArray(a.source_list)?a.source_list.filter(x=>typeof x==='string'):[];
    if(JSON.stringify(this._sources)!==JSON.stringify(sources)){
      this._sources=sources;const select=q('select');select.replaceChildren();
      const empty=document.createElement('option');empty.value='';empty.textContent='Sorgenti e app';select.append(empty);
      for(const source of sources){const opt=document.createElement('option');opt.value=source;opt.textContent=source;select.append(opt);}
    }
    q('select').hidden=!sources.length||!(f&2048);q('select').disabled=!this._online;if(this.shadowRoot.activeElement!==q('select'))q('select').value=a.source||'';
    q('.sources').disabled=!this._online;
    const remoteAvailable=!!this._config.remote_path || (this._config.remote_type==='webostv' && !!this._hass.services?.webostv?.button) || (typeof this._config.remote_entity==='string' && this._config.remote_entity.startsWith('remote.') && !!this._hass.services?.remote?.send_command);
    q('.remote').title=remoteAvailable?'Telecomando completo':'Dettagli dispositivo'; q('.remote').setAttribute('aria-label',q('.remote').title);
    q('.remote ha-icon').setAttribute('icon',remoteAvailable?'mdi:remote-tv':'mdi:information-outline');
    const picture=typeof a.entity_picture==='string'&&a.entity_picture.startsWith('/')&&!a.entity_picture.startsWith('//')?a.entity_picture:'';
    if(picture!==this._picture){this._picture=picture;q('img').hidden=!picture;if(picture){q('img').src=picture;q('.blur').style.backgroundImage=`url(${JSON.stringify(picture)})`;}else{q('img').removeAttribute('src');q('.blur').style.backgroundImage='none';}}
  }
  _paintVolume(value){const pct=Math.max(0,Math.min(100,value));const input=this.shadowRoot.querySelector('input');input.style.background=`linear-gradient(90deg,#39adff 0%,#9b83ff ${pct/2}%,#bd65f3 ${pct}%,#ffffff28 ${pct}%,#ffffff28 100%)`;input.setAttribute('aria-valuetext',`${pct}%`);}
  _more(){this.dispatchEvent(new CustomEvent('hass-more-info',{detail:{entityId:this._config.entity},bubbles:true,composed:true}));}
  _navigate(){
    if(!this._config.remote_path && typeof this._config.remote_entity==='string' && this._config.remote_entity.startsWith('remote.') && this._hass.services?.remote?.send_command)return this._showRemote();
    if(!this._config.remote_path && this._config.remote_type==='webostv' && this._hass.services?.webostv?.button)return this._showRemote();
    const path=this._config.remote_path;
    // Optional explicit local dashboard route; never infer a device remote.
    if(typeof path==='string' && /^\/[a-zA-Z0-9_-]+\/[a-zA-Z0-9_/-]+$/.test(path)){
      history.pushState(null,'',path);window.dispatchEvent(new Event('location-changed'));
    }else this._more();
  }

  _showAlexa(){
    const members=Array.isArray(this._config.alexa_entities)?this._config.alexa_entities:[];
    if(!members.length)return;
    const prior=this.shadowRoot.querySelector('dialog.cl-alexa-modal');
    if(prior?.open)return;
    prior?.remove();
    const make=(tag,cls,text)=>{
      const el=document.createElement(tag);
      if(cls)el.className=cls;
      if(text!==undefined)el.textContent=text;
      return el;
    };
    const dialog=make('dialog','cl-alexa-modal');
    dialog.setAttribute('aria-label','Funzioni e stati Alexa');
    const style=make('style');
    style.textContent=[
      'dialog.cl-alexa-modal{border:1px solid #83bffbb0;border-radius:24px;padding:0;width:min(470px,calc(100vw - 20px));max-width:calc(100vw - 20px);max-height:88dvh;overflow:auto;color:#f7faff;color-scheme:dark;background:linear-gradient(145deg,#173b59,#171e30 55%,#281d3d);box-shadow:0 25px 70px #000b,inset 0 1px 2px #ffffff40}',
      'dialog.cl-alexa-modal::backdrop{background:#07121ecf;backdrop-filter:blur(6px)}',
      '.cl-alexa-modal .alexa-shell{padding:17px;display:grid;gap:12px;font-family:var(--paper-font-body1_-_font-family,Arial,sans-serif)}',
      '.cl-alexa-modal .alexa-head{display:flex;align-items:start;justify-content:space-between;gap:10px}',
      '.cl-alexa-modal h2{font-size:19px;margin:0;line-height:1.3}.cl-alexa-modal p{font-size:12px;color:#bed1e7;margin:4px 0 0;line-height:1.5}',
      '.cl-alexa-modal .alexa-list{display:grid;gap:8px}',
      '.cl-alexa-modal .alexa-row{min-height:64px;padding:10px 12px;border-radius:16px;border:1px solid #81c0f333;background:#ffffff0d;display:grid;grid-template-columns:29px minmax(0,1fr) auto;gap:10px;align-items:center}',
      '.cl-alexa-modal .alexa-row[data-available=false]{opacity:.55}',
      '.cl-alexa-modal .alexa-icon{--mdc-icon-size:25px;color:#9acbff}',
      '.cl-alexa-modal .alexa-name{font-size:14px;line-height:1.4;font-weight:650;overflow-wrap:anywhere}',
      '.cl-alexa-modal .alexa-status{font-size:12px;color:#bed0e3;margin-top:3px;overflow-wrap:anywhere}',
      '.cl-alexa-modal button{border:1px solid #9dcdf746;min-height:44px;min-width:44px;color:#f5f8ff;border-radius:13px;background:linear-gradient(145deg,#367dab55,#6347a366);font:inherit;cursor:pointer;padding:7px 11px}',
      '.cl-alexa-modal button[data-on=true]{background:linear-gradient(125deg,#2588ad,#694cc2);box-shadow:0 0 15px #517cdd55}',
      '.cl-alexa-modal button:disabled,.cl-alexa-modal select:disabled,.cl-alexa-modal input:disabled{opacity:.37;cursor:default}',
      '.cl-alexa-modal select,.cl-alexa-modal input{min-height:44px;max-width:136px;border-radius:11px;border:1px solid #87bfed55;background:#101f35;color:white;padding:8px;font:inherit;font-size:13px}',
      '.cl-alexa-modal input{max-width:85px}.cl-alexa-modal button:focus-visible,.cl-alexa-modal select:focus-visible,.cl-alexa-modal input:focus-visible{outline:2px solid #6dccff;outline-offset:3px}',
      '.cl-alexa-modal .alexa-feedback{min-height:15px;color:#ffccdc}',
      '@media(max-width:360px){.cl-alexa-modal .alexa-shell{padding:12px}.cl-alexa-modal .alexa-row{padding:9px 8px;gap:7px;grid-template-columns:24px minmax(0,1fr) auto}.cl-alexa-modal .alexa-name{font-size:13px}.cl-alexa-modal select{max-width:100px}}'
    ].join('\n');
    const shell=make('div','alexa-shell'),head=make('div','alexa-head'),intro=make('div');
    intro.append(make('h2','',this._config.name||'Dispositivo Alexa'));
    intro.append(make('p','','Comandi e sensori dello stesso dispositivo Echo'));
    const close=make('button','','✕');
    close.type='button';close.setAttribute('aria-label','Chiudi funzioni Alexa');
    close.onclick=()=>dialog.close();
    head.append(intro,close);shell.append(head);
    const list=make('div','alexa-list');
    const icons={switch:'mdi:toggle-switch',light:'mdi:lightbulb',select:'mdi:form-dropdown',number:'mdi:tune',button:'mdi:gesture-tap-button',sensor:'mdi:thermometer',binary_sensor:'mdi:motion-sensor',remote:'mdi:remote'};
    for(const member of members){
      if(!member||typeof member.entity!=='string'||!member.entity.includes('.'))continue;
      const row=make('div','alexa-row');row.dataset.entity=member.entity;
      const icon=make('ha-icon','alexa-icon');
      icon.setAttribute('icon',member.icon||icons[member.domain]||'mdi:information-outline');
      const info=make('div');
      info.append(make('div','alexa-name',member.name||member.entity),make('div','alexa-status',''));
      const controls=make('div','alexa-controls');
      if(['switch','light'].includes(member.domain)){
        const toggle=make('button','alexa-toggle','OFF');
        toggle.type='button';toggle.setAttribute('aria-label','Attiva o disattiva '+(member.name||member.entity));
        toggle.onclick=()=>this._callAlexa(member,this._hass?.states?.[member.entity]?.state==='on'?'turn_off':'turn_on');
        controls.append(toggle);
      }else if(member.domain==='select'){
        const select=make('select');
        select.setAttribute('aria-label','Seleziona '+(member.name||member.entity));
        select.onchange=()=>{if(select.value)this._callAlexa(member,'select_option',{option:select.value});};
        controls.append(select);
      }else if(member.domain==='number'){
        const input=make('input');input.type='number';
        input.setAttribute('aria-label','Valore '+(member.name||member.entity));
        input.onchange=()=>{const value=Number(input.value);if(input.value!==''&&Number.isFinite(value))this._callAlexa(member,'set_value',{value});};
        controls.append(input);
      }else{
        const button=make('button','alexa-action',member.domain==='button'?'Esegui':'Dettagli');
        button.type='button';
        button.setAttribute('aria-label',(member.domain==='button'?'Esegui ':'Dettagli ')+(member.name||member.entity));
        button.onclick=()=>member.domain==='button'?this._callAlexa(member,'press'):this._moreAlexa(member.entity);
        controls.append(button);
      }
      row.append(icon,info,controls);list.append(row);
    }
    shell.append(list);
    const feedback=make('p','alexa-feedback','');
    feedback.setAttribute('role','status');feedback.setAttribute('aria-live','polite');shell.append(feedback);
    dialog.append(style,shell);
    dialog.addEventListener('close',()=>{dialog.remove();this.shadowRoot.querySelector('.alexa')?.focus();},{once:true});
    this.shadowRoot.append(dialog);
    this._syncAlexaDialog();dialog.showModal();close.focus();
  }
  _syncAlexaDialog(){
    const dialog=this.shadowRoot?.querySelector('dialog.cl-alexa-modal');
    if(!dialog||!this._hass)return;
    for(const row of dialog.querySelectorAll('.alexa-row')){
      const member=(this._config.alexa_entities||[]).find(m=>m?.entity===row.dataset.entity);
      if(!member)continue;
      const state=this._hass.states?.[member.entity],attrs=state?.attributes||{};
      const offline=!state||['unknown','unavailable'].includes(state.state);
      row.dataset.available=String(!offline);
      const value=!state?'':state.state;
      row.querySelector('.alexa-status').textContent=offline?'Non disponibile':(member.domain==='binary_sensor'
        ?(value==='on'?'Rilevato':value==='off'?'Non rilevato':value)
        :value==='on'?'Acceso':value==='off'?'Spento':value)
        +(attrs.unit_of_measurement?' '+attrs.unit_of_measurement:'');
      const toggle=row.querySelector('.alexa-toggle');
      if(toggle){
        const on=value==='on';toggle.dataset.on=String(on);
        toggle.textContent=on?'ON':'OFF';toggle.disabled=offline||this._busy;
      }
      const select=row.querySelector('select');
      if(select){
        const opts=Array.isArray(attrs.options)?attrs.options.filter(o=>typeof o==='string'):[];
        if(select.dataset.options!==JSON.stringify(opts)){
          select.dataset.options=JSON.stringify(opts);select.replaceChildren();
          for(const option of opts){const el=document.createElement('option');el.value=option;el.textContent=option;select.append(el);}
        }
        select.disabled=offline||this._busy||!opts.length;
        if(this.shadowRoot.activeElement!==select)select.value=opts.includes(value)?value:'';
      }
      const input=row.querySelector('input');
      if(input){
        for(const key of ['min','max','step'])if(attrs[key]!==undefined&&Number.isFinite(Number(attrs[key])))input[key]=String(attrs[key]);
        input.disabled=offline||this._busy;
        if(this.shadowRoot.activeElement!==input)input.value=offline?'':value;
      }
      const action=row.querySelector('.alexa-action');
      if(action)action.disabled=offline||this._busy;
    }
  }
  _moreAlexa(entity){
    this.dispatchEvent(new CustomEvent('hass-more-info',{detail:{entityId:entity},bubbles:true,composed:true}));
  }
  async _callAlexa(member,service,data={}){
    if(this._busy||!this._hass)return;
    const state=this._hass.states?.[member.entity];
    if(!state||['unknown','unavailable'].includes(state.state))return;
    this._busy=true;this._syncAlexaDialog();
    try{
      await this._hass.callService(member.domain,service,{...data,entity_id:member.entity});
      const label=this.shadowRoot.querySelector('.alexa-feedback');
      if(label)label.textContent='';
    }catch(error){
      const label=this.shadowRoot.querySelector('.alexa-feedback');
      if(label)label.textContent='Comando non riuscito. Verifica il dispositivo.';
    }finally{this._busy=false;this._syncAlexaDialog();}
  }
  _remoteCommands(){
    // A paired HA device does not imply that its remote accepts universal key names.
    // Override per key with installer mappings; unsupported keys stay disabled.
    const profiles={
      samsungtv:{HOME:'KEY_HOME',UP:'KEY_UP',MENU:'KEY_MENU',LEFT:'KEY_LEFT',ENTER:'KEY_ENTER',RIGHT:'KEY_RIGHT',BACK:'KEY_RETURN',DOWN:'KEY_DOWN',EXIT:'KEY_EXIT',VOLUMEDOWN:'KEY_VOLDOWN',MUTE:'KEY_MUTE',VOLUMEUP:'KEY_VOLUP',CHANNELDOWN:'KEY_CHDOWN',GUIDE:'KEY_GUIDE',CHANNELUP:'KEY_CHUP'},
      androidtv:{HOME:'HOME',UP:'UP',MENU:'MENU',LEFT:'LEFT',ENTER:'CENTER',RIGHT:'RIGHT',BACK:'BACK',DOWN:'DOWN',EXIT:'ESCAPE',VOLUMEDOWN:'VOLUME_DOWN',MUTE:'MUTE',VOLUMEUP:'VOLUME_UP'},
      androidtv_remote:{HOME:'HOME',UP:'DPAD_UP',MENU:'MENU',LEFT:'DPAD_LEFT',ENTER:'DPAD_CENTER',RIGHT:'DPAD_RIGHT',BACK:'BACK',DOWN:'DPAD_DOWN',VOLUMEDOWN:'VOLUME_DOWN',MUTE:'MUTE',VOLUMEUP:'VOLUME_UP',CHANNELDOWN:'CHANNEL_DOWN',GUIDE:'GUIDE',CHANNELUP:'CHANNEL_UP'},
      vidaa:{HOME:'home',UP:'up',MENU:'menu',LEFT:'left',ENTER:'ok',RIGHT:'right',BACK:'back',DOWN:'down',EXIT:'exit',VOLUMEDOWN:'volume_down',MUTE:'mute',VOLUMEUP:'volume_up',CHANNELDOWN:'channel_down',GUIDE:'guide',CHANNELUP:'channel_up'},
    };
    const platform=String(this._config.remote_platform||'').toLowerCase();
    return {...(profiles[platform]||{}),...(this._config.remote_commands||{})};
  }
  _syncRemoteDialog(){
    const dialog=this.shadowRoot.querySelector('dialog.cl-remote-modal');
    if(!dialog)return;
    const isLG=dialog.dataset.remoteMode==='webostv';
    const services=this._hass?.services||{};
    const serviceAvailable=isLG?!!services.webostv?.button:!!services.remote?.send_command;
    const available=!!this._online&&serviceAvailable;
    const mapped=this._remoteCommands();
    const state=dialog.querySelector('.cl-remote-state');
    if(state){
      state.dataset.available=String(available);
      state.textContent=!this._online?'TV spenta o non disponibile':!serviceAvailable?'Servizio telecomando non disponibile':'Connessa · pronta ai comandi';
    }
    dialog.querySelectorAll('button[data-remote-key]').forEach(button=>{
      const supported=isLG||!!mapped[button.dataset.remoteKey];
      button.disabled=!available||this._busy||!supported;
      button.title=!supported?'Tasto non configurato':!available?'TV o servizio non disponibile':'';
    });
  }
  _showRemote(){
    const existing=this.shadowRoot.querySelector('dialog.cl-remote-modal');
    if(existing?.open)return;
    existing?.remove();
    const isLG=!this._config.remote_entity&&this._config.remote_type==='webostv'&&!!this._hass?.services?.webostv?.button;
    const platform=String(this._config.remote_platform||'').toLowerCase();
    const platformNames={samsungtv:'Samsung TV',androidtv:'Android TV / Fire TV',androidtv_remote:'Android TV Remote',vidaa:'Telecomando VIDAA'};
    const dialog=document.createElement('dialog');
    dialog.className='cl-remote-modal';
    dialog.dataset.remoteMode=isLG?'webostv':'remote';
    const title=isLG?'Telecomando LG webOS':(platformNames[platform]||'Telecomando TV');
    dialog.setAttribute('aria-label',title);
    const style=document.createElement('style');
    style.textContent=[
      'dialog.cl-remote-modal{border:1px solid #8aafe0a8;border-radius:26px;padding:0;width:min(430px,calc(100vw - 20px));max-width:calc(100vw - 20px);max-height:min(90vh,90dvh);overflow:auto;color:#f5f7ff;color-scheme:dark;background:linear-gradient(145deg,#1c3650,#151b2c 55%,#231c37);box-shadow:0 24px 65px #000a,inset 0 1px 1px #ffffff44}',
      'dialog.cl-remote-modal::backdrop{background:rgba(5,11,24,.76);backdrop-filter:blur(5px)}',
      '.cl-remote-modal .cl-remote-shell{padding:20px;display:grid;gap:15px;font-family:var(--paper-font-body1_-_font-family,Arial,sans-serif)}',
      '.cl-remote-modal .cl-remote-heading{display:flex;align-items:flex-start;gap:10px;justify-content:space-between}',
      '.cl-remote-modal h2{font-size:20px;line-height:1.3;margin:0;font-weight:700;letter-spacing:-.3px}',
      '.cl-remote-modal .cl-remote-device{color:#c7d5e7;font-size:13px;line-height:1.5;margin:4px 0 0;overflow-wrap:anywhere}',
      '.cl-remote-modal .cl-remote-close{border:1px solid #ffffff38;background:#ffffff15;border-radius:13px;min-width:44px;min-height:44px;flex-shrink:0}',
      '.cl-remote-modal .cl-remote-state{font-size:12px;margin:0;color:#9bcaff;display:flex;gap:8px;align-items:center}',
      '.cl-remote-modal .cl-remote-state:before{content:"";width:8px;height:8px;flex:none;background:#7796b1;border-radius:50%}',
      '.cl-remote-modal .cl-remote-state[data-available=true]:before{background:#55d6ad;box-shadow:0 0 12px #55d6ad88}',
      '.cl-remote-modal .cl-remote-group{display:grid;gap:9px}',
      '.cl-remote-modal .cl-remote-label{text-transform:uppercase;letter-spacing:.11em;font-size:11px;font-weight:700;color:#b6cbe4}',
      '.cl-remote-modal .cl-remote-quick,.cl-remote-modal .cl-remote-volume{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}',
      '.cl-remote-modal .cl-remote-volume{grid-template-columns:repeat(3,minmax(0,1fr))}',
      '.cl-remote-modal button.cl-remote-key{font-size:14px;font-weight:650;min-height:52px;border:1px solid #a6c7ee44;border-radius:15px;background:linear-gradient(155deg,#47678a52,#292e5366);color:#f5f7ff;box-shadow:inset 0 1px 1px #ffffff28;padding:6px 4px;touch-action:manipulation;transition:transform .12s,background .12s}',
      '.cl-remote-modal button.cl-remote-key:active:not(:disabled){transform:scale(.96);background:#426f9e99}',
      '.cl-remote-modal button.cl-remote-key:disabled{opacity:.32;cursor:not-allowed}',
      '.cl-remote-modal button:focus-visible{outline:2px solid #72cbff;outline-offset:3px}',
      '.cl-remote-modal .cl-remote-dpad{display:grid;grid-template-columns:repeat(3,minmax(0,66px));grid-template-rows:repeat(3,60px);gap:8px;justify-content:center;padding:14px;border-radius:24px;border:1px solid #ffffff1c;background:radial-gradient(ellipse at 50% 50%,#4f5e9155,transparent 75%),#0714255e}',
      '.cl-remote-modal .cl-remote-dpad .cl-remote-key{min-height:60px;border-radius:17px;font-size:22px}',
      '.cl-remote-modal .cl-remote-dpad .cl-remote-key[data-remote-key=ENTER]{border-radius:50%;background:linear-gradient(125deg,#2772ac,#684aab);font-size:16px;box-shadow:0 0 16px #6587ed55,inset 0 1px 2px #fff5}',
      '.cl-remote-modal .cl-remote-feedback{min-height:20px;margin:0;font-size:12px;color:#c9d8f0}',
      '.cl-remote-modal .cl-remote-footer{font-size:11px;color:#9cacbf;text-align:center;margin:0}',
      '@media(max-width:360px){.cl-remote-modal .cl-remote-shell{padding:14px;gap:12px}.cl-remote-modal .cl-remote-quick{gap:5px}.cl-remote-modal button.cl-remote-key{font-size:12px;min-height:48px}.cl-remote-modal .cl-remote-dpad{grid-template-columns:repeat(3,minmax(0,62px));grid-template-rows:repeat(3,55px);padding:10px}.cl-remote-modal .cl-remote-dpad .cl-remote-key{min-height:55px;font-size:19px}}',
      '@media(prefers-reduced-motion:reduce){.cl-remote-modal button.cl-remote-key{transition:none}}'
    ].join('\n');
    const make=(tag,cls,label)=>{
      const el=document.createElement(tag);
      if(cls)el.className=cls;
      if(label!==undefined)el.textContent=label;
      return el;
    };
    const shell=make('div','cl-remote-shell');
    const heading=make('div','cl-remote-heading');
    const headingText=make('div');
    headingText.append(make('h2','',title),make('p','cl-remote-device',this._config.name||this._state?.attributes?.friendly_name||this._config.entity));
    const close=make('button','cl-remote-close','✕');
    close.type='button';close.setAttribute('aria-label','Chiudi telecomando');
    const dismiss=()=>{if(dialog.open)dialog.close();dialog.remove();this.shadowRoot.querySelector('.remote')?.focus();};
    close.onclick=dismiss;
    heading.append(headingText,close);
    const state=make('p','cl-remote-state','');
    const feedback=make('p','cl-remote-feedback','');
    feedback.setAttribute('role','status');feedback.setAttribute('aria-live','polite');
    const keyButton=(key,label,cssClass='',accessibleLabel=label)=>{
      const button=make('button','cl-remote-key '+cssClass,label);
      button.type='button';button.dataset.remoteKey=key;button.setAttribute('aria-label',accessibleLabel);
      button.onclick=async()=>{
        if(button.disabled||this._busy)return;
        this._busy=true;feedback.textContent='Invio comando…';this._syncRemoteDialog();
        try{
          if(isLG)await this._hass.callService('webostv','button',{entity_id:this._config.entity,button:key});
          else await this._hass.callService('remote','send_command',{entity_id:this._config.remote_entity,command:this._remoteCommands()[key]});
          if(dialog.isConnected)feedback.textContent='Comando inviato: '+accessibleLabel;
        }catch(e){
          if(dialog.isConnected)feedback.textContent='Comando non riuscito. Verifica la connessione della TV.';
        }finally{
          this._busy=false;
          if(dialog.isConnected)this._syncRemoteDialog();
        }
      };
      return button;
    };
    const group=(label,cls)=>{const el=make('section','cl-remote-group');el.append(make('div','cl-remote-label',label));const inner=make('div',cls);el.append(inner);shell.append(el);return inner;};
    shell.append(heading,state);
    const quick=group('Accesso rapido','cl-remote-quick');
    for(const [key,label] of [['HOME','Home'],['MENU','Menu'],['BACK','Indietro'],['EXIT','Esci']])quick.append(keyButton(key,label));
    const dpad=group('Navigazione','cl-remote-dpad');
    for(const [key,label,aria,row,col] of [
      ['UP','↑','Su',1,2],['LEFT','←','Sinistra',2,1],['ENTER','OK','OK',2,2],
      ['RIGHT','→','Destra',2,3],['DOWN','↓','Giù',3,2]
    ]){
      const button=keyButton(key,label,'',aria);
      button.style.gridRow=String(row);button.style.gridColumn=String(col);dpad.append(button);
    }
    const volume=group('Volume','cl-remote-volume');
    for(const [key,label,aria] of [['VOLUMEDOWN','−','Volume meno'],['MUTE','Muto','Muto'],['VOLUMEUP','+','Volume più']])volume.append(keyButton(key,label,'',aria));
    const channels=group('Canali','cl-remote-volume');
    for(const [key,label,aria] of [['CHANNELDOWN','CH −','Canale meno'],['GUIDE','Guida','Guida TV'],['CHANNELUP','CH +','Canale più']])channels.append(keyButton(key,label,'',aria));
    shell.append(feedback,make('p','cl-remote-footer','I tasti non supportati dal dispositivo restano disabilitati.'));
    dialog.append(style,shell);
    dialog.addEventListener('close',dismiss,{once:true});
    this.shadowRoot.append(dialog);
    this._syncRemoteDialog();
    dialog.showModal();
    (dpad.querySelector('button[data-remote-key="ENTER"]:not(:disabled)')||close).focus();
  }
  _remoteKey(command){return this._call('remote','send_command',{command},this._config.volume_remote);}
  async _call(domain,service,data={},entity=null,allowOff=false){
    if(this._busy||!this._hass||(!this._online&&!allowOff))return;
    this._busy=true; this.setAttribute('aria-busy','true');
    try{await this._hass.callService(domain,service,{...data,entity_id:entity||this._config.entity});}
    catch(e){const error=this.shadowRoot.querySelector('.error');error.textContent='Comando non riuscito. Verifica la connessione del dispositivo.';error.hidden=false;error.onclick=()=>{error.hidden=true;};}
    finally{this._busy=false;this.removeAttribute('aria-busy');}
  }
}
if(!customElements.get('cl-control-media-card'))customElements.define('cl-control-media-card',CLControlMediaCard);
window.customCards=window.customCards||[];
if(!window.customCards.some(x=>x.type==='cl-control-media-card'))window.customCards.push({type:'cl-control-media-card',name:'CL Glass Media',description:'Widget multimediale scuro con copertina, riproduzione, volume e telecomando.'});
