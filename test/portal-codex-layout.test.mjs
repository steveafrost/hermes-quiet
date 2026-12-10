import assert from 'node:assert/strict'
import test from 'node:test'
import {readFile} from 'node:fs/promises'
import {chromium} from './helpers/chromium.mjs'
import {loadPluginInternals} from './helpers/load-plugin.mjs'

const native=`:root[data-shell=portal]{--portal-radius-control:3px;--portal-radius-chip:2px;--portal-radius-round:999px}
*{box-sizing:border-box}body{margin:0}.portal-composer-body{display:grid;grid-template-columns:auto minmax(6rem,1fr) auto;grid-template-areas:"q q q" "chips chips chips" "add field tools";align-items:end}.portal-composer-body[data-expanded]{grid-template-areas:"q q q" "chips chips chips" "field field field" "add . tools"}.portal-composer-body[data-dictating]{display:flex}.portal-composer-body[data-voice-active]{grid-template-areas:"strip";grid-template-columns:1fr}
.portal-composer-field{grid-area:field;min-width:0}.portal-composer-add{grid-area:add}.portal-composer-tools{grid-area:tools;display:flex;align-items:center;gap:2px}.portal-composer-model{display:flex}button{height:28px;border:0;border-radius:var(--portal-radius-control)}[data-slot=composer-rich-input]{white-space:pre-wrap;overflow:auto}[data-slot=composer-surface]{padding:7px 7px 9px}[data-slot=composer-dock]::before{content:'';background:#11111b}.portal-nav-wing-badge{border-radius:var(--portal-radius-chip)}
`
const fixture=`<main data-chat-surface style="--ui-chat-surface-background:transparent"><div data-slot="composer-bounds"><div data-slot="aui_thread-viewport">Transcript</div><div data-slot="composer-dock" data-redesigned-composer><form data-slot="composer-root" data-portal-composer><div data-slot="composer-surface"><div data-slot="composer-fade"><div data-slot="portal-composer-body" class="portal-composer-body"><div data-slot="composer-leading-actions" class="portal-composer-add"><button class="portal-composer-attach" type="button">+</button></div><div class="portal-composer-field"><div contenteditable="true" data-slot="composer-rich-input"></div></div><div data-slot="composer-tools" class="portal-composer-tools"><div data-slot="portal-composer-model-slot" class="portal-composer-model"><button type="button" aria-label="Model · Test">Model</button><button type="button" aria-label="Effort: Medium">Medium</button></div><button class="portal-composer-send" type="button">Send</button></div></div></div></div></form></div></div></main><aside data-slot="sidebar"><button data-slot="tooltip-trigger" style="border-radius:2.5px">New chat</button></aside><nav><button class="portal-nav-wing-badge">Collapse</button></nav>`
async function setup(width=783){const b=await chromium();const {CSS}=await loadPluginInternals(['CSS']);const base=process.env.HERMES_V1_CSS?await readFile(process.env.HERMES_V1_CSS,'utf8'):native;await b.call('Emulation.setDeviceMetricsOverride',{width,height:700,deviceScaleFactor:1,mobile:false});await b.call('Page.setDocumentContent',{frameId:(await b.call('Page.getFrameTree')).frameTree.frame.id,html:`<html data-shell="portal" data-codex-chat-look="true" data-codex-composer-width="codex"><head><style>${base}\n:root{--ui-chat-surface-background:#1e1e2e;--ui-sidebar-surface-background:#181825;--ui-text-primary:#cdd6f4;--ui-text-secondary:#a6adc8;--dt-card:#313244;--ui-stroke-tertiary:#45475a}main{width:100%}[data-slot=composer-dock]{position:relative!important;inset:auto!important;translate:none!important;transform:none!important;width:100%!important;max-width:100%!important}\n${CSS}</style></head><body>${fixture}</body></html>`});return b}

test('Portal composer controls stay below the text for empty, one-line, two-line and long drafts',async()=>{
 for(const width of [360,783]){const b=await setup(width);try{
  let firstAreas, restingTop;
  for(const [lines,expanded] of [[0,false],[1,false],[2,true],[12,true]]){
   const result=await b.evaluate(`(()=>{const body=document.querySelector('[data-slot="portal-composer-body"]');body.toggleAttribute('data-expanded',${expanded});const input=document.querySelector('[contenteditable]');input.textContent=${JSON.stringify(Array.from({length:lines},()=> 'A line of text').join('\n'))};const field=document.querySelector('.portal-composer-field').getBoundingClientRect(),tools=document.querySelector('[data-slot="composer-tools"]').getBoundingClientRect(),surface=document.querySelector('[data-slot="composer-surface"]').getBoundingClientRect();return{top:tools.top,areas:getComputedStyle(body).gridTemplateAreas,below:tools.top>=field.bottom-1,inside:tools.right<=surface.right&&tools.bottom<=surface.bottom}})()`)
   assert.ok(result.below,`controls must be below ${lines} lines at ${width}px`);assert.ok(result.inside)
   firstAreas??=result.areas;assert.equal(result.areas,firstAreas,'typing must not rearrange grid areas')
   restingTop??=result.top;if(lines<=2)assert.equal(result.top,restingTop,'first two lines must not move the controls')
  }
 }finally{b.close()}}
})

test('chat underlay and dock fade match the transcript instead of revealing dark corner blocks',async()=>{
 const b=await setup();try{
  const colors=await b.evaluate(`(()=>{const color=s=>getComputedStyle(document.querySelector(s)).backgroundColor;return{chat:color('[data-slot="aui_thread-viewport"]'),surface:color('[data-chat-surface]'),bounds:color('[data-slot="composer-bounds"]'),fade:getComputedStyle(document.querySelector('[data-slot="composer-dock"]'),'::before').backgroundColor}})()`)
  assert.equal(colors.surface,colors.chat);assert.equal(colors.bounds,colors.chat);assert.equal(colors.fade,colors.chat)
 }finally{b.close()}
})

test('Portal buttons share Quiet rounding without removing keyboard focus or native handlers',async()=>{
 const b=await setup();try{
  const v=await b.evaluate(`(()=>{const radius=s=>parseFloat(getComputedStyle(document.querySelector(s)).borderRadius);const button=document.querySelector('[data-slot="sidebar"] button');let clicks=0;button.onclick=()=>clicks++;button.focus();button.click();return{sidebar:radius('[data-slot="sidebar"] button'),badge:radius('.portal-nav-wing-badge'),model:radius('[data-slot="portal-composer-model-slot"] button'),focused:document.activeElement===button,clicks}})()`)
  assert.ok(v.sidebar>=8);assert.ok(v.badge>=8);assert.ok(v.model>=14);assert.ok(v.focused);assert.equal(v.clicks,1)
 }finally{b.close()}
})
