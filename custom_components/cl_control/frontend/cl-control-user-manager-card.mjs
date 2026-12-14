import { GLASS_SURFACE } from './cl-control-glass.mjs';

const escapeText = value => String(value ?? '').replace(/[&<>"']/g,
  char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const SYSTEMS = [
  ['lights','Luci'], ['covers','Aperture'], ['climate','Clima'],
  ['media','Multimedia'], ['cameras','Telecamere'], ['energy','Energia'],
  ['outlets','Prese'], ['switches','Interruttori'], ['fans','Ventilatori'],
  ['valves','Valvole'], ['modes','Modalità'],
  // Sensitive domains are not implemented for limited users in beta.50.
];

class CLControlUserManagerCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({mode:'open'});
    this._hass = null;
    this._loaded = false;
    this._busy = false;
    this._users = [];
    this._areas = [];
    this._commands = [];
    this._policy = {enabled:false,profiles:{}};
    this._selected = '';
    this._error = '';
    this._success = '';
  }
  setConfig(config) { this._config = config || {}; this._render(); }
  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    if (first) this._load();
  }
  getCardSize() { return 7; }
  getGridOptions() { return {columns:12,rows:'auto'}; }

  async _load() {
    if (!this._hass?.user?.is_admin) return this._render();
    this._busy = true;
    this._render();
    try {
      const result = await this._hass.callWS({type:'cl_control/users/list'});
      this._users = (result.users || []).filter(user => !user.is_admin && user.is_active);
      this._commands = Array.isArray(result.commands) ? result.commands : [];
      this._policy = result.policy || {enabled:false,profiles:{}};
      this._areas = await this._hass.callWS({type:'config/area_registry/list'});
      if (!this._users.some(user => user.id === this._selected)) this._selected = this._users[0]?.id || '';
      this._loaded = true;
      this._error = '';
    } catch (error) {
      this._error = error?.message || 'Sblocca prima la sessione Installatore.';
      this._loaded = false;
    } finally { this._busy = false; this._render(); }
  }
  _current() {
    return this._policy.profiles?.[this._selected] || {mode:this._policy.default_access==='full'?'full':'restricted',areas:[],systems:[],command_entities:[]};
  }
  _collect() {
    const profile = this._current();
    if (this._selected) {
      this._policy.profiles = {...(this._policy.profiles || {})};
      const mode = this.shadowRoot.querySelector('#accessMode')?.value || (profile.mode==='full'?'full':'restricted');
      if (mode === 'full') {
        if (this._policy.default_access === 'full') delete this._policy.profiles[this._selected];
        else this._policy.profiles[this._selected] = {mode:'full',areas:[],systems:[],command_entities:[]};
      } else {
        this._policy.profiles[this._selected] = {
          areas: [...this.shadowRoot.querySelectorAll('[data-area]:checked')].map(x => x.value),
          systems: [...this.shadowRoot.querySelectorAll('[data-system]:checked')].map(x => x.value),
          command_entities: [...this.shadowRoot.querySelectorAll('[data-command]:checked')].map(x => x.value),
        };
      }
    }
    const enabled = this.shadowRoot.querySelector('#userManagerEnabled');
    if (enabled) this._policy.enabled = enabled.checked;
    return profile;
  }
  async _save() {
    if (this._busy || !this._hass) return;
    this._collect();
    this._busy = true;this._error = '';this._success = '';this._render();
    try {
      const policy = await this._hass.callWS({type:'cl_control/users/set',policy:this._policy});
      this._policy = policy;
      this._success = 'Autorizzazioni CL Control salvate.';
    } catch(error) {
      this._error = error?.message || 'Non è stato possibile salvare.';
    } finally { this._busy = false;this._render(); }
  }
  _render() {
    if (!this.shadowRoot) return;
    const css = `<style>
      :host{display:block;min-width:0;color:#f5f7fc;--primary-text-color:#f5f7fc;--secondary-text-color:#c5d6e8}
      ha-card{padding:18px;border-radius:22px;color:#f5f7fc;${GLASS_SURFACE}}
      *,*::before,*::after{box-sizing:border-box}
      h2,h3,label,p,.item{color:#f5f7fc}
      h2{margin:0 0 8px;font-size:21px}
      .muted{color:#c5d6e8;opacity:1;font-size:13px;line-height:1.55;overflow-wrap:anywhere}
      .row{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
      .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:10px}
      .item{display:flex;align-items:center;gap:12px;padding:12px;border:1px solid #6b8eb34a;border-radius:12px}
      input[type=checkbox]{width:19px;height:19px;flex:0 0 19px;accent-color:#58b7ff}
      .item span{min-width:0;overflow-wrap:anywhere}
      select,#commandSearch{width:100%;min-width:0;max-width:100%;padding:12px;color:#f5f7fc;background:#17253a;border:1px solid #669ac5;border-radius:12px;color-scheme:dark;font:inherit}
      select{margin:12px 0} #commandSearch{margin-bottom:10px}
      #commandSearch::placeholder{color:#c5d6e8;opacity:1}
      select:focus-visible,#commandSearch:focus-visible,button:focus-visible,input:focus-visible{outline:2px solid #91d4ff;outline-offset:2px}
      button{border:1px solid #7098bd60;border-radius:12px;padding:12px 18px;cursor:pointer;background:#265782;color:#fff;font-weight:600}
      button:disabled{opacity:.45}
      button.secondary{background:#15263b;color:#f5f7fc}
      .actions{display:flex;gap:10px;justify-content:flex-end;margin-top:18px}
      h3{margin:18px 0 10px;font-size:15px}
      .warn{padding:10px;border:1px solid #d6aa55;border-radius:11px;background:#352d20;color:#fff0d3;font-size:13px;line-height:1.55}
      .error{color:#ffb6b6}
      .ok{color:#a7e8ba}
    </style>`;
    if (!this._hass) {this.shadowRoot.innerHTML=css+'<ha-card>Caricamento…</ha-card>';return;}
    if (!this._hass.user?.is_admin) {
      this.shadowRoot.innerHTML=css+'<ha-card>Disponibile solo agli amministratori.</ha-card>';return;
    }
    if (!this._loaded) {
      this.shadowRoot.innerHTML=css+`<ha-card><h2>CL Control · Gestione utenti</h2>
      <p class="muted">${escapeText(this._error || 'Caricamento utenti Home Assistant…')}</p>
      <button id="refreshUsers">Riprova dopo aver sbloccato Installatore</button></ha-card>`;
      this.shadowRoot.querySelector('#refreshUsers')?.addEventListener('click',()=>this._load());
      return;
    }
    const profile=this._current(), areaSet=new Set(profile.areas || []),
      systemSet=new Set(profile.systems || []), commandSet=new Set(profile.command_entities || []);
    const fullAccess = profile.mode === 'full';
    const areaName = new Map(this._areas.map(area => [
      String(area.area_id || area.id || ''), String(area.name || 'Area')
    ]));
    const areas = this._areas.map(area=>({
      id:String(area.area_id||area.id||''),name:String(area.name||'Area'),
    })).filter(item=>item.id).sort((a,b)=>a.name.localeCompare(b.name,'it'));
    this.shadowRoot.innerHTML=css+`<ha-card>
      <div class="row"><h2>CL Control · Gestione utenti</h2>
        <button id="refreshUsers" class="secondary">Aggiorna elenco</button></div>
      <p class="muted">Associa gli utenti Home Assistant esistenti alle aree e ai sistemi visibili in CL Control.</p>
      <div class="warn"><strong>Ambito dei permessi:</strong> filtra solo CL Control.
        Gli utenti Home Assistant potrebbero comunque accedere alle entità tramite
        dashboard e API native. Non utilizzare per un isolamento di sicurezza.</div>
      <label class="item"><input id="userManagerEnabled" type="checkbox" ${this._policy.enabled?'checked':''}>
        <span><strong>Abilita i profili CL Control</strong><br>
        <span class="muted">Se disattivo, non cambia alcun accesso esistente.</span></span></label>
      <h3>Utente Home Assistant</h3>
      <select id="userSelect" aria-label="Seleziona utente">
        ${this._users.map(user=>`<option value="${escapeText(user.id)}" ${user.id===this._selected?'selected':''}>${escapeText(user.name||user.id)}</option>`).join('')}
      </select>
      ${this._users.length?'':'<p class="muted">Nessun utente standard attivo. Crea un utente in Impostazioni → Persone → Utenti.</p>'}
      <h3>Modalità di accesso</h3>
      <select id="accessMode" aria-label="Modalità di accesso" ${this._selected?'':'disabled'}>
        <option value="full" ${fullAccess?'selected':''}>Accesso completo (predefinito per i nuovi utenti)</option>
        <option value="restricted" ${!fullAccess?'selected':''}>Accesso personalizzato</option>
      </select>
      ${fullAccess?'<p class="muted">Tutte le funzioni CL Control disponibili per un utente standard, anche quelle aggiunte in futuro. Non assegna privilegi amministrativi HA.</p>':'<p class="muted">Seleziona solo le autorizzazioni da concedere. Nessuna selezione significa nessun accesso CL Control.</p>'}
      <div id="restrictedFields" ${fullAccess?'hidden':''}>
      <h3>Aree autorizzate</h3><div class="grid">
        ${areas.map(area=>`<label class="item"><input type="checkbox" data-area value="${escapeText(area.id)}" ${areaSet.has(area.id)?'checked':''}>${escapeText(area.name)}</label>`).join('')}
      </div>
      <h3>Sistemi autorizzati</h3><div class="grid">
        ${SYSTEMS.map(([id,label])=>`<label class="item"><input type="checkbox" data-system value="${id}" ${systemSet.has(id)?'checked':''}>${escapeText(label)}</label>`).join('')}
      </div>
      <h3>Pulsanti speciali autorizzati singolarmente</h3>
      <p class="muted">Seleziona solo i pulsanti necessari, ad esempio Apertura Scala.
      Questa autorizzazione è indipendente dalle aree e dagli altri sistemi. Ogni pressione
      richiede conferma ed è verificata dal backend di CL Control.</p>
      <input id="commandSearch" type="search" placeholder="Cerca pulsante o area…" aria-label="Cerca pulsante" >
      <div class="grid" id="commandList">
        ${this._commands.map(command=>`<label class="item" data-command-label="${escapeText([command.name,command.entity_id,areaName.get(command.area_id)||''].join(' ').toLocaleLowerCase('it'))}">
          <input type="checkbox" data-command value="${escapeText(command.entity_id)}" ${commandSet.has(command.entity_id)?'checked':''}>
          <span><strong>${escapeText(command.name)}</strong><br>
          <span class="muted">${escapeText(areaName.get(command.area_id)||'Altre aree')} · ${escapeText(command.entity_id)}</span></span>
        </label>`).join('')}
      </div>
      ${this._commands.length?'':'<p class="muted">Nessun pulsante button o input_button disponibile in CL Control.</p>'}
      <p class="muted">Per sicurezza i comandi non vengono assegnati automaticamente selezionando
      un'intera area o un sistema.</p>
      <p class="muted">Aree + sistemi selezionati = accesso ai dispositivi di quei sistemi nelle aree selezionate.
      Solo aree = dispositivi ordinari di quelle aree. Solo sistemi = dispositivi del sistema in tutte le aree.
      Energia è globale e richiede una selezione esplicita, anche se sono selezionate aree.
      Sicurezza e serrature restano escluse dai profili personalizzati; i soli pulsanti esplicitamente selezionati possono comparire.</p>
      </div>
      ${this._error?`<p class="error">${escapeText(this._error)}</p>`:''}
      ${this._success?`<p class="ok">${escapeText(this._success)}</p>`:''}
      <div class="actions"><button id="saveUsers" ${this._busy?'disabled':''}>SALVA AUTORIZZAZIONI</button></div>
    </ha-card>`;
    this.shadowRoot.querySelector('#refreshUsers')?.addEventListener('click',()=>this._load());
    this.shadowRoot.querySelector('#saveUsers')?.addEventListener('click',()=>this._save());
    this.shadowRoot.querySelector('#accessMode')?.addEventListener('change',event=>{
      const fields=this.shadowRoot.querySelector('#restrictedFields');
      if(fields) fields.hidden=event.target.value==='full';
    });
    this.shadowRoot.querySelector('#commandSearch')?.addEventListener('input',event=>{
      const query=event.target.value.trim().toLocaleLowerCase('it');
      this.shadowRoot.querySelectorAll('[data-command-label]').forEach(row=>{
        row.hidden=Boolean(query)&&!String(row.dataset.commandLabel||'').includes(query);
      });
    });
    this.shadowRoot.querySelector('#userSelect')?.addEventListener('change',event=>{
      this._collect();this._selected=event.target.value;this._success='';this._render();
    });
  }
}
if(!customElements.get('cl-control-user-manager-card'))
  customElements.define('cl-control-user-manager-card',CLControlUserManagerCard);
window.customCards=window.customCards||[];
if(!window.customCards.some(card=>card.type==='cl-control-user-manager-card'))
  window.customCards.push({type:'cl-control-user-manager-card',name:'CL Control User Manager',
    description:'Profili di visualizzazione per utenti Home Assistant.'});
