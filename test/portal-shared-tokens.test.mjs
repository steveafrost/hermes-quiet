import assert from 'node:assert/strict'
import test from 'node:test'
import {readFile} from 'node:fs/promises'
import {chromium} from './helpers/chromium.mjs'
import {loadPluginInternals} from './helpers/load-plugin.mjs'

// Native Portal token contracts, not recreated controls. The same cases also
// run against the installed renderer CSS through HERMES_V1_CSS.
const native=`:root[data-shell=portal]{--portal-font-display:Oswald;--portal-font-body:'Mona Sans';--portal-font-signal:monospace;--portal-font-mono:var(--dt-font-mono);--portal-radius-card:4px;--portal-radius-surface:6px;--portal-radius-floating:8px;--portal-radius-control:3px;--portal-type-display-xl-size:2.5rem;--portal-type-display-lg-size:1.875rem}
[data-page-surface] h1,[data-slot=dialog-title]{font-family:var(--portal-font-display)}[data-page-surface] h1{font-size:var(--portal-type-display-xl-size)}[data-slot=dialog-title]{font-size:var(--portal-type-display-lg-size)}.signal{font-family:var(--portal-font-signal)}code{font-family:var(--portal-font-mono)}
[data-slot=dropdown-menu-content],[data-slot=context-menu-content],[data-slot=select-content],[data-slot=alert],.global-settings-card{border-radius:var(--portal-radius-card)}[data-slot=popover-content],[data-slot=tooltip-content]{border-radius:var(--portal-radius-floating)}[data-slot=dialog-content]{border-radius:var(--portal-radius-surface)}[data-slot=input],[data-slot=select-trigger]{border-radius:var(--portal-radius-control)}
`
const fixture=`<nav id="rail" style="width:180px"><button class="portal-nav-row">Chats</button></nav><main id="page" data-page-surface style="margin-left:180px;width:600px"><h1 id="heading">Settings</h1><div class="portal-overview-card global-settings-card"><label>Profile<input data-slot="input" value="Default"></label><button data-slot="select-trigger">Choose model</button><span class="signal">Connected</span><code id="code">const keepNative = true</code></div><div data-slot="alert" role="alert">Connection warning</div></main><div data-slot="dropdown-menu-content"><button data-slot="dropdown-menu-item">New chat</button></div><div data-slot="context-menu-content">Actions</div><div data-slot="select-content">Models</div><div data-slot="popover-content">Details</div><div data-slot="tooltip-content">Help</div><div data-slot="dialog-content" role="dialog"><h2 data-slot="dialog-title">Create project</h2><input data-slot="input"><button id="confirm">Create</button></div>`
async function setup(mode){const b=await chromium();const {CSS}=await loadPluginInternals(['CSS']);const base=process.env.HERMES_V1_CSS?await readFile(process.env.HERMES_V1_CSS,'utf8'):native;await b.call('Page.setDocumentContent',{frameId:(await b.call('Page.getFrameTree')).frameTree.frame.id,html:`<html data-shell="portal" data-codex-chat-look="true" class="${mode}"><style>${base}\n:root{--dt-font-sans:'Chosen UI',sans-serif;--dt-font-mono:'Chosen Mono',monospace}\n${CSS}</style><body>${fixture}</body></html>`});return b}

test('shared Portal typography uses the configured UI face, not condensed or monospaced chrome',async()=>{
 const b=await setup('dark');try{
  const v=await b.evaluate(`(()=>{const s=q=>getComputedStyle(document.querySelector(q));return{body:s('body').fontFamily,heading:s('#heading').fontFamily,dialog:s('[data-slot="dialog-title"]').fontFamily,signal:s('.signal').fontFamily,code:s('#code').fontFamily,headingSize:s('#heading').fontSize,dialogSize:s('[data-slot="dialog-title"]').fontSize}})()`)
  for(const key of ['heading','dialog','signal'])assert.equal(v[key],v.body,`${key} should share the configured UI family`)
  assert.match(v.code,/Chosen Mono/);assert.equal(v.headingSize,'28px');assert.equal(v.dialogSize,'24px')
 }finally{b.close()}
})

for(const mode of ['dark','light'])test(`shared Portal radii carry through menus, forms, dialogs and settings cards (${mode})`,async()=>{
 const b=await setup(mode);try{
  const v=await b.evaluate(`(()=>{const radius=q=>parseFloat(getComputedStyle(document.querySelector(q)).borderRadius);return{menu:radius('[data-slot="dropdown-menu-content"]'),context:radius('[data-slot="context-menu-content"]'),select:radius('[data-slot="select-content"]'),popover:radius('[data-slot="popover-content"]'),dialog:radius('[data-slot="dialog-content"]'),card:radius('.global-settings-card'),alert:radius('[data-slot="alert"]'),input:radius('[data-slot="input"]'),trigger:radius('[data-slot="select-trigger"]')}})()`)
  for(const key of ['menu','context','select','popover','dialog','card','alert'])assert.equal(v[key],12,key)
  assert.equal(v.input,8);assert.equal(v.trigger,8)
  const behavior=await b.evaluate(`(()=>{const b=document.querySelector('#confirm');let calls=0;b.onclick=()=>calls++;b.focus();b.click();return{focused:document.activeElement===b,calls,railWidth:document.querySelector('#rail').getBoundingClientRect().width,pageWidth:document.querySelector('#page').getBoundingClientRect().width,order:[...document.body.children].slice(0,2).map(e=>e.id)}})()`)
  assert.ok(behavior.focused);assert.equal(behavior.calls,1);assert.equal(behavior.railWidth,180);assert.equal(behavior.pageWidth,600);assert.deepEqual(behavior.order,['rail','page'])
 }finally{b.close()}
})
