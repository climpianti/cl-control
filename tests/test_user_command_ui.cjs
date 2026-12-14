'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

global.HTMLElement = class HTMLElement {
  attachShadow() {
    this.shadowRoot = {
      innerHTML: '',
      button: {onclick: null},
      querySelector: function (selector) {
        return selector === 'button' ? this.button : null;
      },
    };
    return this.shadowRoot;
  }
};
const registry = new Map();
global.customElements = {
  get: name => registry.get(name),
  define: (name, klass) => registry.set(name, klass),
};
global.window = {customCards: [], confirm: () => false};

async function card() {
  await import('../custom_components/cl_control/frontend/cl-control-command-glass-card.mjs');
  const C = registry.get('cl-control-command-glass-card');
  const instance = new C();
  instance.setConfig({
    entity: 'input_button.apertura_scala',
    name: 'Apertura Scala',
    confirmation: false,
    use_user_manager_ws: true,
    require_confirmation: true,
  });
  const calls = [];
  instance.hass = {
    states: {'input_button.apertura_scala': {
      state: 'unknown', attributes: {friendly_name: 'Apertura Scala'},
    }},
    callWS: async message => {calls.push({kind:'ws',message}); return {success:true};},
    callService: async (...args) => {calls.push({kind:'service',args});},
  };
  return {instance, calls};
}

test('limited command is cancelled without backend or native service call', async () => {
  const {instance, calls} = await card();
  window.confirm = () => false;
  await instance.shadowRoot.button.onclick();
  assert.equal(calls.length, 0);
});

test('limited command always uses scoped WebSocket with exact button entity', async () => {
  const {instance, calls} = await card();
  let asked = 0;
  window.confirm = () => {asked++; return true;};
  await instance.shadowRoot.button.onclick();
  assert.equal(asked, 1, 'confirmation is mandatory even if confirmation=false');
  assert.deepEqual(calls, [{kind:'ws',message: {
    type:'cl_control/users/command/press',entity_id:'input_button.apertura_scala',
  }}]);
  assert.equal(instance._status, 'Comando inviato');
});

test('scoped WebSocket failure never falls back to native callService', async () => {
  const {instance, calls} = await card();
  window.confirm = () => true;
  instance.hass = {
    states: {'input_button.apertura_scala': {state: 'unknown',attributes:{}}},
    callWS: async message => {calls.push({kind:'ws',message});throw Error('not_allowed');},
    callService: async (...args) => {calls.push({kind:'service',args});},
  };
  const oldWarn = console.warn;
  console.warn = () => {};
  try {await instance.shadowRoot.button.onclick();}
  finally {console.warn = oldWarn;}
  assert.equal(calls.length, 1);
  assert.equal(calls[0].kind, 'ws');
  assert.equal(instance._status, 'Comando non eseguito');
});
