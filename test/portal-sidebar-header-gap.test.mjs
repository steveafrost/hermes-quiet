import assert from 'node:assert/strict'
import test from 'node:test'
import { chromium } from './helpers/chromium.mjs'
import { loadPluginInternals } from './helpers/load-plugin.mjs'

test('Portal does not reserve classic profile-header space inside the native sidebar', async () => {
 const { CSS } = await loadPluginInternals(['CSS'])
 const b = await chromium()
 try {
  const html=`<html data-shell="portal" data-codex-chat-look="true"><style>${CSS}</style><body><div data-titlebar-cluster="left" hidden inert><div data-codex-profile-header><button>Laptop</button></div></div><aside data-slot="sidebar"><div data-slot="sidebar-content" style="display:flex;flex-direction:column"><div>Native agent heading</div></div></aside></body></html>`
  await b.call('Page.setDocumentContent',{frameId:(await b.call('Page.getFrameTree')).frameTree.frame.id,html})
  assert.equal(await b.evaluate(`getComputedStyle(document.querySelector('[data-slot="sidebar-content"]'),'::before').content`),'none')
  // The old shell still needs its visible header's space.
  await b.evaluate(`document.documentElement.removeAttribute('data-shell');document.querySelector('[data-titlebar-cluster]').removeAttribute('hidden')`)
  assert.equal(await b.evaluate(`getComputedStyle(document.querySelector('[data-slot="sidebar-content"]'),'::before').flexBasis`),'52px')
 } finally { b.close() }
})
