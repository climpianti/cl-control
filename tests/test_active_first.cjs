'use strict';
// State sorting regression for the CL Control Systems search views.
// Pure helper checks run without a browser or sending commands to Home Assistant.
const test = require('node:test');
const assert = require('node:assert/strict');

global.HTMLElement = class HTMLElement {};
global.customElements = {get: () => undefined, define: () => {}};
global.window = {customCards: []};

const load = () => import('../custom_components/cl_control/frontend/cl-control-entity-search-card.mjs');

test('state-aware classification for Lights, Covers, Climate and Multimedia', async () => {
  const {isSystemActive: active} = await load();
  const cases = [
    ['lights', 'on', true], ['lights', 'off', false],
    ['covers', 'open', true], ['covers', 'opening', true],
    ['covers', 'closing', true], ['covers', 'closed', false],
    ['climate', 'heat', true], ['climate', 'cool', true],
    ['climate', 'heat_cool', true], ['climate', 'off', false],
    ['media', 'playing', true], ['media', 'buffering', true],
    ['media', 'paused', true], ['media', 'idle', true],
    ['media', 'on', true], ['media', 'off', false],
    ['media', 'standby', false], ['media', 'unavailable', false],
    ['lights', 'unknown', false], ['covers', 'unavailable', false],
    ['climate', 'unknown', false],
  ];
  for (const [module, state, expected] of cases) {
    assert.equal(active(module, {state}), expected, `${module}: ${state}`);
  }
});

test('active groups are first, with area and installer order preserved and no duplicates', async () => {
  const {groupActiveFirst} = await load();
  const heading = {type: 'heading', heading: 'Soggiorno', badges: ['light.room']};
  const groups = [
    {name: 'Soggiorno', heading_card: heading, entities: [
      {entity: 'light.off_first'}, {entity: 'light.on_second'}, {entity: 'light.off_third'},
    ]},
    {name: 'Camera', heading_card: {type:'heading',heading:'Camera'}, entities: [
      {entity: 'light.on_fourth'}, {entity: 'light.off_fifth'},
    ]},
  ];
  const states = {
    'light.off_first': {state: 'off'}, 'light.on_second': {state: 'on'},
    'light.off_third': {state: 'off'}, 'light.on_fourth': {state: 'on'},
    'light.off_fifth': {state: 'off'},
  };
  const {active, other} = groupActiveFirst(groups, 'lights', states);
  assert.deepEqual(active.map(g => g.name), ['Soggiorno', 'Camera']);
  assert.deepEqual(active.flatMap(g => g.entities.map(e => e.entity)), ['light.on_second', 'light.on_fourth']);
  assert.deepEqual(other.flatMap(g => g.entities.map(e => e.entity)), ['light.off_first', 'light.off_third', 'light.off_fifth']);
  assert.equal(active[0].heading_card, heading);
  assert.equal(other[0].heading_card, null, 'Area-wide light controls must not be duplicated');
  const ids = [...active, ...other].flatMap(g => g.entities.map(e => e.entity));
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(groups[0].entities[0].entity, 'light.off_first', 'Original config must not mutate');
  assert.equal(groups[0].heading_card, heading);
});

test('all inactive means the original area view is preserved', async () => {
  const {groupActiveFirst} = await load();
  const groups = [{name:'Studio',heading_card:{type:'heading'},entities:[{entity:'climate.studio'}]}];
  const result = groupActiveFirst(groups,'climate',{'climate.studio':{state:'off'}});
  assert.equal(result.active.length, 0);
  assert.equal(result.other[0].heading_card, groups[0].heading_card);
});

test('unavailable and unrecognized state do not become active; search filters can be applied first', async () => {
  const {groupActiveFirst} = await load();
  const filtered = [{name:'TV',entities:[{entity:'media_player.one'}]}];
  const result = groupActiveFirst(filtered,'media',{'media_player.one':{state:'unknown'}});
  assert.equal(result.active.length, 0);
  assert.equal(result.other.length, 1);
  assert.deepEqual(result.other[0].entities.map(x=>x.entity),['media_player.one']);
});

test('mixed area: search by name or entity ID, filter active or inactive, exclude neutral states', async () => {
  const {filterSearchGroups, groupActiveFirst} = await load();
  const groups = [{name:'Luci',entities:[{entity:'light.led',name:'LED Cucìna'}, {entity:'light.off',name:'LED bagno'}, {entity:'light.na',name:'LED guasta'}]},
    {name:'Interruttori',module:'switches',entities:[{entity:'switch.garden',name:'Giardino'}]},
    {name:'Comandi',module:'commands',entities:[{entity:'input_button.action',name:'Comando'}]}];
  const states={'light.led':{state:'on'},'light.off':{state:'off'},'light.na':{state:'unavailable'},'switch.garden':{state:'on'},'input_button.action':{state:'2026-01-01'}};
  const ids=g=>g.flatMap(x=>x.entities.map(e=>e.entity));
  assert.deepEqual(ids(filterSearchGroups(groups,'area',states,'cucina','all')),['light.led']);
  assert.deepEqual(ids(filterSearchGroups(groups,'area',states,'switch.garden','active')),['switch.garden']);
  assert.deepEqual(ids(filterSearchGroups(groups,'area',states,'led','inactive')),['light.off']);
  assert.deepEqual(ids(filterSearchGroups(groups,'area',states,'','active')),['light.led','switch.garden']);
  assert.deepEqual(ids(filterSearchGroups(groups,'area',states,'','inactive')),['light.off']);
  assert.deepEqual(ids(groupActiveFirst(groups,'area',states).active),['light.led','switch.garden']);
  assert.deepEqual(ids(filterSearchGroups(groups,'area',states,'','all')),['light.led','light.off','light.na','switch.garden','input_button.action']);
});
