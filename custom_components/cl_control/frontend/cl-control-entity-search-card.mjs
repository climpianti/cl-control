import { GLASS_SURFACE, NATIVE_GLASS } from './cl-control-glass.mjs';
/* CL Control searchable systems: filter by name without changing entity states. */
const norm = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase().trim();
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
// Live state classification is intentionally independent from the HA summary sensor:
// a powered-on TV in "on", "idle" or "paused" still belongs among active devices.
const ACTIVE_MODULES = new Set(['lights','covers','climate','media','switches','outlets','fans','valves','locks','sirens','cameras']);
const DOMAIN_MODULES = {light:'lights',switch:'switches',fan:'fans',cover:'covers',climate:'climate',media_player:'media',valve:'valves',lock:'locks',siren:'sirens',camera:'cameras'};
const itemModule = (module,item) => item.module || (module==='area' ? DOMAIN_MODULES[item.entity.split('.')[0]] : module);
export function isSystemActive(module, state) {
  const value = String(typeof state === 'string' ? state : state?.state ?? '').toLowerCase();
  if (!value || value === 'unknown' || value === 'unavailable') return false;
  if (['lights','switches','outlets','fans','sirens'].includes(module)) return value === 'on';
  if (module === 'valves') return ['open','opening','closing'].includes(value);
  if (module === 'locks') return ['unlocked','unlocking','locking','open','opening'].includes(value);
  if (module === 'cameras') return ['streaming','recording'].includes(value);
  if (module === 'covers') return ['open','opening','closing'].includes(value);
  if (module === 'climate') return ['heat','cool','heat_cool','auto','dry','fan_only'].includes(value);
  if (module === 'media') return ['on', 'idle', 'paused', 'playing', 'buffering'].includes(value);
  return false;
}
// Commands, modes and unavailable entities have no binary activity classification.
export function activityState(module,item,states={}) {
  const kind=itemModule(module,item), state=states?.[item.entity]?.state ?? states?.[item.entity];
  if (!ACTIVE_MODULES.has(kind) || !state || ['unknown','unavailable'].includes(state)) return 'neutral';
  if (isSystemActive(kind,state)) return 'active';
  const inactive = {covers:['closed'],valves:['closed'],locks:['locked'],cameras:['idle','off'],media:['off','standby'],climate:['off']};
  return (inactive[kind] || ['off']).includes(state) ? 'inactive' : 'neutral';
}
export function filterSearchGroups(groups,module,states={},query='',filter='all') {
  const q=norm(query);
  return groups.map(group=>({...group,entities:group.entities.filter(item=>
    (!q || norm(item.name).includes(q) || norm(item.entity).includes(q)) &&
    (filter==='all' || activityState(module,item,states)===filter)
  )})).filter(group=>group.entities.length);
}
// Keep devices within their original area and installer order, but make active
// areas appear before any inactive devices. Never duplicate a device or an
// area-wide lights action when an area contains both active and inactive items.
export function groupActiveFirst(groups, module, states = {}) {
  if (module!=='area' && !ACTIVE_MODULES.has(module)) return {active: [], other: groups};
  const active = [], other = [];
  for (const group of groups) {
    const activeEntities = [], otherEntities = [];
    for (const item of group.entities) {
      (activityState(module,item,states)==='active' ? activeEntities : otherEntities).push(item);
    }
    if (activeEntities.length) active.push({...group, entities: activeEntities});
    if (otherEntities.length) other.push({
      ...group, entities: otherEntities,
      heading_card: activeEntities.length ? null : group.heading_card,
    });
  }
  return {active, other};
}
class CLControlEntitySearchCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({mode:'open'});
    this._groups = [];
    this._query = '';
    this._filter = 'all';
    this._cards = new Map();
    this._hass = null;
    this._renderToken = 0;
    this._helpers = null;
  }
  setConfig(config) {
    if (!Array.isArray(config.groups)) throw Error('groups is required');
    this._config = config;
    this._groups = config.groups.map((group, index) => ({
      id: index,
      name: String(group.name || ''),
      icon: String(group.icon || ''),
      heading_card: group.heading_card || null,
      entities: (group.entities || []).filter(item => item?.entity || item?.card?.entity).map(item => ({
        entity: String(item.entity || item.card.entity),
        name: String(item.name || item.card?.name || item.entity || item.card.entity),
        module: group.module || '',
        config: {...item},
      })),
    }));
    this._cards.clear();
    this._activeSignature = this._activitySignature();
    this._render();
  }
  set hass(hass) {
    this._hass = hass;
    for (const card of this._cards.values()) card.hass = hass;
    const next = this._activitySignature();
    if (next !== this._activeSignature) {
      this._activeSignature = next;
      this._renderResults();
    }
  }
  _activitySignature() {
    const module = this._config?.module;
    if (module!=='area' && !ACTIVE_MODULES.has(module)) return '';
    const states = this._hass?.states || {};
    return this._groups.map(group =>
      group.entities.map(item => activityState(module,item,states)[0]).join('')
    ).join('|');
  }
  getCardSize() { return Math.max(2, Math.ceil(this._groups.reduce((n,g)=>n+g.entities.length,0)/2)); }
  async _makeCard(item) {
    let card = this._cards.get(item.entity);
    if (card) return card;
    if (!this._helpers) this._helpers = await window.loadCardHelpers();
    card = this._helpers.createCardElement({...item.config});
    if (this._hass) card.hass = this._hass;
    this._cards.set(item.entity, card);
    return card;
  }
  _render() {
    if (!this.shadowRoot || !this._config) return;
    this.shadowRoot.innerHTML = `
      <style>
        :host{display:block;min-width:0}
        .search{display:flex;align-items:center;gap:11px;padding:12px 15px;border-radius:28px;
          color:#fff;${GLASS_SURFACE}}
        .search:focus-within{border-color:rgba(151,181,210,.65);box-shadow:0 0 0 1px rgba(151,181,210,.15)}
        .search ha-icon{color:#70bfff;--mdc-icon-size:23px}
        input{flex:1;min-width:0;border:0;outline:0;background:transparent!important;color:#fff!important;-webkit-text-fill-color:#fff!important;caret-color:#fff;font:inherit;font-size:16px;appearance:none;-webkit-appearance:none;border-radius:0}
        input::-webkit-search-cancel-button,input::-webkit-search-decoration{display:none;-webkit-appearance:none;appearance:none}
        input::selection{background:#426b9a;color:#fff}
        input::placeholder{color:#b9c4d1!important;-webkit-text-fill-color:#b9c4d1!important;opacity:1}
        .search button{border:0;background:rgba(150,185,220,.15);color:#fff;border-radius:50%;width:29px;height:29px;cursor:pointer;display:none;align-items:center;justify-content:center}
        .search button[aria-hidden="false"]{display:flex}
        .search button ha-icon{--mdc-icon-size:17px;color:inherit}
        .filters[hidden]{display:none}.filters{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 0}.filters button{font:inherit;cursor:pointer;padding:8px 14px;border:1px solid #477da8;border-radius:20px;background:#142a40;color:#eef6ff}.filters button[aria-pressed=true]{background:#295a83;border-color:#91d4ff}.filters button:focus-visible{outline:2px solid #91d4ff;outline-offset:2px}
        .meta{padding:10px 5px 3px;color:var(--secondary-text-color,#b3bfcd);font-size:12px}
        .priority{display:flex;align-items:center;gap:12px;margin:22px 6px 6px;color:var(--primary-text-color,#e3f3ff);font-size:15px;font-weight:650}
        .priority::after{content:'';flex:1;height:1px;background:linear-gradient(90deg,rgba(115,183,240,.42),transparent)}
        .group{margin-top:17px}
        .heading{display:flex;align-items:center;gap:9px;font-size:18px;font-weight:500;padding:0 7px 12px}
        .heading ha-icon{--mdc-icon-size:22px}
        .tiles{${NATIVE_GLASS}display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));gap:14px}
        .tiles hui-card{min-width:0}
        .empty{padding:30px 15px;text-align:center;border-radius:19px;border:1px solid rgba(130,180,220,.23);background:rgba(25,40,61,.5);margin-top:16px}
        .empty ha-icon{color:#70bfff;--mdc-icon-size:32px}
        .empty p{color:var(--secondary-text-color,#b3bfcd)}
        @media(max-width:600px){.tiles{grid-template-columns:minmax(0,1fr)}.search{padding:12px 14px}}
      </style>
      <div class="search" role="search">
        <ha-icon icon="mdi:magnify"></ha-icon>
        <input type="search" autocomplete="off" enterkeyhint="search" aria-label="Cerca dispositivo" placeholder="${esc(this._config.placeholder || 'Cerca un dispositivo...')}" value="${esc(this._query)}">
        <button type="button" aria-label="Cancella ricerca" aria-hidden="${this._query ? 'false':'true'}"><ha-icon icon="mdi:close"></ha-icon></button>
      </div>
      <div class="filters" role="group" aria-label="Filtra per stato" ${(this._config.module==='area'||ACTIVE_MODULES.has(this._config.module))?'':'hidden'}>
        ${[['all','Tutti'],['active','Attivi'],['inactive','Spenti / inattivi']].map(([value,label])=>`<button type="button" data-filter="${value}" aria-pressed="${this._filter===value}">${label}</button>`).join('')}
      </div>
      <div class="meta" aria-live="polite"></div>
      <div class="results"></div>`;
    const input = this.shadowRoot.querySelector('input');
    input.addEventListener('input', () => {
      this._query = input.value;
      this.shadowRoot.querySelector('button').setAttribute('aria-hidden',this._query ? 'false':'true');
      this._renderResults();
    });
    this.shadowRoot.querySelector('button').addEventListener('click',()=>{
      input.value='';this._query='';this.shadowRoot.querySelector('button').setAttribute('aria-hidden','true');this._renderResults();input.focus();
    });
    this.shadowRoot.querySelectorAll('[data-filter]').forEach(button=>button.addEventListener('click',()=>{
      this._filter=button.dataset.filter;
      this.shadowRoot.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
      this._renderResults();
    }));
    this._renderResults();
  }
  async _renderResults() {
    const token = ++this._renderToken;
    const root=this.shadowRoot.querySelector('.results');
    if (!root) return;
    const q=norm(this._query);
    const groups=filterSearchGroups(this._groups,this._config.module,this._hass?.states||{},q,this._filter);
    const total=groups.reduce((n,g)=>n+g.entities.length,0);
    const all=this._groups.reduce((n,g)=>n+g.entities.length,0);
    this.shadowRoot.querySelector('.meta').textContent=q || this._filter!=='all' ? `${total} di ${all} dispositivi` : `${all} dispositivi`;
    root.replaceChildren();
    if (!total) {
      const empty=document.createElement('div');empty.className='empty';
      empty.innerHTML='<ha-icon icon="mdi:magnify-close"></ha-icon><strong style="display:block;margin-top:9px">Nessun risultato</strong><p>Prova con un altro nome o modifica il filtro.</p>';
      root.append(empty);return;
    }
    const {active, other} = groupActiveFirst(groups, this._config.module, this._hass?.states || {});
    const batches = active.length
      ? [{title: 'Attivi', groups: active}, {title: 'Altri dispositivi', groups: other}]
      : [{title: '', groups: other}];
    for (const batch of batches) {
      if (!batch.groups.length) continue;
      if (batch.title) {
        const heading = document.createElement('div');
        heading.className = 'priority';
        heading.textContent = batch.title;
        root.append(heading);
      }
      for (const group of batch.groups) {
      if (token !== this._renderToken) return;
      const section=document.createElement('section');section.className='group';
      if (group.heading_card && !q && this._filter==='all') {
        if (!this._helpers) this._helpers = await window.loadCardHelpers();
        if (token !== this._renderToken) return;
        const heading = this._helpers.createCardElement(group.heading_card);
        if (this._hass) heading.hass = this._hass;
        section.append(heading);
      } else {
        const heading=document.createElement('div');heading.className='heading';
        const icon=document.createElement('ha-icon');icon.setAttribute('icon',group.icon||'mdi:lightbulb-group');
        const label=document.createElement('span');label.textContent=group.name;
        heading.append(icon,label);section.append(heading);
      }
      const tiles=document.createElement('div');tiles.className='tiles';
      for (const item of group.entities) {
        const card = await this._makeCard(item);
        if (token !== this._renderToken) return;
        tiles.append(card);
      }
      if (token !== this._renderToken) return;
      section.append(tiles);root.append(section);
      }
    }
  }
}
if (!customElements.get('cl-control-entity-search-card')) customElements.define('cl-control-entity-search-card',CLControlEntitySearchCard);
window.customCards=window.customCards||[];
if (!window.customCards.some(x=>x.type==='cl-control-entity-search-card')) window.customCards.push({
  type:'cl-control-entity-search-card',name:'CL Control Search',description:'Ricerca Blue Tech Glass per i sistemi CL Control.'
});
