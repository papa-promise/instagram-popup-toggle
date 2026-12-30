const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const m = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));
assert.deepEqual(m.permissions, ['storage']);
assert.equal(m.host_permissions, undefined);
assert.ok(m.version);
assert.ok(Object.values(m.action.default_icon).every(f=>f.includes('/off-')));
const events = {};
const event = name => ({addListener(fn){events[name]=fn;}});
const ready = new Set([1, 2]);
const ids = [1,2,3];
const icons = {}, titles = {};
const defer = new Map();
let settings = {};
const chrome = {
 action: {
  setIcon:async ({tabId,path})=>{icons[tabId ?? 'default']=path[16];},
  setTitle:async ({tabId,title})=>{titles[tabId ?? 'default']=title;},
  setBadgeText:async()=>{},
  onClicked:event('click')
 },
 runtime:{onInstalled:event('install'),onStartup:event('startup'),onMessage:event('message')},
 storage:{local:{get:async()=>settings,set:async v=>{settings={...settings,...v};events.storage({enabled:{newValue:settings.enabled}},'local');}},onChanged:event('storage')},
 tabs:{query:async()=>ids.map(id=>({id})),sendMessage:async (id,msg,options)=>{
   assert.equal(msg.type,'ig-popup-status');assert.equal(options.frameId,0);
   if(defer.has(id))return defer.get(id);
   if(!ready.has(id))throw Error('No receiver');
   return {ready:true};
 },onActivated:event('activate'),onUpdated:event('update'),onRemoved:event('remove'),onReplaced:event('replace')}
};
vm.runInNewContext(fs.readFileSync(path.join(root,'background.js'),'utf8'),{chrome,console,URL});
const settle=()=>new Promise(r=>setTimeout(r,25));
const on=id=>assert.equal(icons[id],'icons/on-16.png');
const off=id=>assert.equal(icons[id],'icons/off-16.png');
const click=async id=>{events.click({id});await settle();};
(async()=>{
 events.install();await settle();off('default');on(1);on(2);off(3);assert.match(titles[3],/only on Instagram/);console.log('PASS default and two Instagram tabs vs other site');
 await click(3);assert.equal(settings.enabled,undefined);off(3);on(1);console.log('PASS outside click is no-op');
 await click(1);assert.equal(settings.enabled,false);off(1);off(2);off(3);assert.match(titles[1],/disabled/);console.log('PASS disable applies to Instagram tabs only');
 await click(2);assert.equal(settings.enabled,true);on(1);on(2);off(3);console.log('PASS enable applies across Instagram tabs');
 ready.delete(1);events.update(1,{status:'loading'});await settle();off(1);on(2);
 events.update(1,{status:'complete'});await settle();off(1);console.log('PASS navigate away clears colored icon');
 ready.add(1);events.message({type:'ig-popup-ready'},{frameId:0,url:'https://instagram.com/',tab:{id:1}});await settle();on(1);console.log('PASS navigation back and bare hostname');
 ready.delete(1);events.update(1,{status:'loading'});await settle();off(1);
 ready.add(1);events.message({type:'ig-popup-ready'},{frameId:0,url:'https://instagram.com.example.org/',tab:{id:1}});await settle();off(1);console.log('PASS rejects lookalike origin');
 ready.add(1);events.activate({tabId:1});await settle();on(1);console.log('PASS tab activation refreshes');
 let resolve;defer.set(1,new Promise(r=>resolve=r));events.activate({tabId:1});await settle();
 ready.delete(1);events.update(1,{status:'loading'});await settle();off(1);
 defer.delete(1);resolve({ready:true});await settle();off(1);console.log('PASS stale status cannot recolor after navigation');
 events.remove(1);ready.delete(1);events.startup();await settle();off(1);off(3);on(2);console.log('PASS startup rebuilds state');
 console.log('PASS all toolbar state tests');
})().catch(err=>{console.error(err);process.exit(1)});
