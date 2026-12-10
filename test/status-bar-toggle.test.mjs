import assert from 'node:assert/strict'
import test from 'node:test'
import {chromium} from './helpers/chromium.mjs'
import {loadPluginInternals} from './helpers/load-plugin.mjs'

test('Quiet hides only the Portal status-bar toggle and restores it when disabled',async()=>{
 const {CSS}=await loadPluginInternals(['CSS']);const b=await chromium()
 try{
  await b.call('Page.setDocumentContent',{frameId:(await b.call('Page.getFrameTree')).frameTree.frame.id,html:`<html data-codex-chat-look="true" data-shell="portal"><style>${CSS}</style><body><div data-slot="portal-status-bar"><button data-slot="portal-status-bar-toggle">Toggle status bar</button><span id="status">Status information</span></div><button id="send">Send</button></body></html>`})
  const display=selector=>b.evaluate(`getComputedStyle(document.querySelector(${JSON.stringify(selector)})).display`)
  assert.equal(await display('[data-slot="portal-status-bar-toggle"]'),'none')
  assert.notEqual(await display('#status'),'none');assert.notEqual(await display('#send'),'none')
  await b.evaluate(`document.documentElement.removeAttribute('data-codex-chat-look')`)
  assert.notEqual(await display('[data-slot="portal-status-bar-toggle"]'),'none')
 }finally{b.close()}
})
