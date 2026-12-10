import assert from 'node:assert/strict'
import test from 'node:test'
import {readFile} from 'node:fs/promises'
import {chromium} from './helpers/chromium.mjs'
import {loadPluginInternals} from './helpers/load-plugin.mjs'

const native=`:root{--portal-type-composer-size:15px;--portal-type-composer-line:22px}*{box-sizing:border-box}.portal-composer-body{display:grid}.portal-composer-field{position:relative;display:flex;align-items:center;min-width:0}[contenteditable]{display:block;width:100%;white-space:pre-wrap}
.portal-composer-placeholder{height:calc(var(--portal-type-composer-line) * var(--chat-text-scale-relative,1));margin-top:calc(var(--portal-type-composer-line) * var(--chat-text-scale-relative,1) * -.5);pointer-events:none;font-size:calc(var(--portal-type-composer-size) * var(--chat-text-scale-relative,1));line-height:calc(var(--portal-type-composer-line) * var(--chat-text-scale-relative,1));display:flex;align-items:center;position:absolute;top:50%;left:4px;right:4px;overflow:hidden}.portal-composer-body[data-expanded] .portal-composer-placeholder{left:8px;right:8px}.portal-composer-placeholder-phrase{position:absolute;inset-inline-start:0;display:inline-flex;white-space:pre}`

test('Portal placeholder and first typed glyph share an origin at every draft state and text scale',async()=>{
 const {CSS}=await loadPluginInternals(['CSS']);const base=process.env.HERMES_V1_CSS?await readFile(process.env.HERMES_V1_CSS,'utf8'):native
 const b=await chromium();try{
  for(const width of [360,783]){
   await b.call('Emulation.setDeviceMetricsOverride',{width,height:600,deviceScaleFactor:1,mobile:false})
   await b.call('Page.setDocumentContent',{frameId:(await b.call('Page.getFrameTree')).frameTree.frame.id,html:`<html data-codex-chat-look="true" data-shell="portal"><style>${base}\n${CSS}</style><body><form data-portal-composer data-slot="composer-root"><div data-slot="composer-surface"><div data-slot="composer-fade"><div class="portal-composer-body" data-slot="portal-composer-body"><div class="portal-composer-field"><div id="editor" contenteditable="true" data-slot="composer-rich-input">M</div><div class="portal-composer-placeholder" data-slot="portal-composer-placeholder"><span class="portal-composer-placeholder-phrase">M</span></div></div></div></div></div></form></body></html>`})
   for(const expanded of [false,true])for(const scale of [1,1.25]){
    const r=await b.evaluate(`(()=>{document.querySelector('[data-slot="portal-composer-body"]').toggleAttribute('data-expanded',${expanded});document.documentElement.style.setProperty('--chat-text-scale-relative','${scale}');const e=document.querySelector('#editor'),p=document.querySelector('.portal-composer-placeholder-phrase');e.focus();const box=el=>{const r=document.createRange();r.selectNodeContents(el);const b=r.getBoundingClientRect();return{x:b.x,y:b.y,h:b.height}},s=getComputedStyle(e),t=getComputedStyle(p);return{editor:box(e),placeholder:box(p),editorSize:s.fontSize,placeholderSize:t.fontSize,line:s.lineHeight,placeholderLine:t.lineHeight,pointerEvents:getComputedStyle(p.parentElement).pointerEvents}})()`)
    const context=`${width}px, expanded=${expanded}, scale=${scale}`
    assert.ok(Math.abs(r.editor.x-r.placeholder.x)<.5,`horizontal origin: ${context} ${JSON.stringify(r)}`)
    assert.ok(Math.abs(r.editor.y-r.placeholder.y)<.5,`baseline: ${context} ${JSON.stringify(r)}`)
    assert.equal(r.editorSize,r.placeholderSize);assert.equal(r.line,r.placeholderLine);assert.equal(r.pointerEvents,'none')
   }
  }
 }finally{b.close()}
})
