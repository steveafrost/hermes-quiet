import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import { chromium } from './helpers/chromium.mjs'
import { loadPluginInternals } from './helpers/load-plugin.mjs'

// Portal slot/class contracts from Hermes Desktop 1.0.0. Set HERMES_V1_CSS
// to exercise the same fixture against the installed build's complete CSS.
const native = `
.portal-composer-body{display:grid;grid-template-columns:auto minmax(6rem,1fr) auto;grid-template-areas:"q q q" "chips chips chips" "add field tools"}
.portal-composer-field{grid-area:field;min-width:0}.portal-composer-add{grid-area:add}.portal-composer-tools{grid-area:tools}
.portal-composer-body[data-dictating]{display:flex;flex-direction:column}
.portal-composer-body[data-voice-active]{grid-template-columns:minmax(0,1fr);grid-template-areas:"strip"}
.portal-session-row{display:flex;min-height:var(--portal-sidebar-chat-row,36px)}
.portal-session-title{font-size:var(--portal-sidebar-chat-size,13px)}
`

test('Hermes v1 Portal composer retains native grid areas and voice layouts', async () => {
 const { CSS } = await loadPluginInternals(['CSS'])
 const b = await chromium()
 try {
  const base = process.env.HERMES_V1_CSS ? await readFile(process.env.HERMES_V1_CSS,'utf8') : native
  const html = `<html data-shell="portal" data-codex-chat-look="true" data-codex-sidebar-density="compact"><head><style>${base}\n${CSS}</style></head><body><form data-slot="composer-root" data-portal-composer><div data-slot="composer-surface"><div data-slot="composer-fade"><div class="portal-composer-body" data-slot="portal-composer-body"><div class="portal-composer-add" data-slot="composer-leading-actions"><button>Attach</button></div><div class="portal-composer-field"><div contenteditable="true" data-slot="composer-rich-input">Draft</div></div><div class="portal-composer-tools" data-slot="composer-tools"><button>Send</button></div></div></div></div></form></body></html>`
  await b.call('Page.setDocumentContent',{frameId:(await b.call('Page.getFrameTree')).frameTree.frame.id,html})
  const areas = await b.evaluate(`getComputedStyle(document.querySelector('[data-slot="portal-composer-body"]')).gridTemplateAreas`)
  for (const area of ['field','add','tools','chips','q']) assert.ok(areas.includes(area), `missing native area ${area}: ${areas}`)
  assert.ok(!areas.includes('input'), 'legacy composer areas must not replace Portal areas')
  await b.evaluate(`document.querySelector('[data-slot="portal-composer-body"]').setAttribute('data-dictating','')`)
  assert.equal(await b.evaluate(`getComputedStyle(document.querySelector('[data-slot="portal-composer-body"]')).display`),'flex')
  await b.evaluate(`const el=document.querySelector('[data-slot="portal-composer-body"]');el.removeAttribute('data-dictating');el.setAttribute('data-voice-active','true')`)
  assert.equal(await b.evaluate(`getComputedStyle(document.querySelector('[data-slot="portal-composer-body"]')).gridTemplateAreas`),'"strip"')
 } finally { b.close() }
})

test('Hermes v1 Portal sidebar follows reversible Quiet density without hiding active status', async () => {
 const { CSS } = await loadPluginInternals(['CSS'])
 const b = await chromium()
 try {
  const base = process.env.HERMES_V1_CSS ? await readFile(process.env.HERMES_V1_CSS,'utf8') : native
  const html = `<html data-shell="portal" data-codex-chat-look="true" data-codex-sidebar-density="compact"><head><style>${base}\n${CSS}</style></head><body><aside data-slot="sidebar" class="portal-sidebar"><div class="portal-agent-sessions"><div class="portal-session-item"><div id="row" class="portal-session-row"><span id="idle" class="portal-row-mark" data-slot="session-status" data-state="idle"></span><button class="portal-session-open"><span id="title" class="portal-session-title">Chat</span></button></div><div class="portal-session-row"><span id="working" class="portal-row-mark" data-slot="session-status" data-state="working">Working</span></div></div></div></aside></body></html>`
  await b.call('Page.setDocumentContent',{frameId:(await b.call('Page.getFrameTree')).frameTree.frame.id,html})
  const read = () => b.evaluate(`(()=>{const s=id=>getComputedStyle(document.getElementById(id));return {row:s('row').minHeight,title:s('title').fontSize,idle:s('idle').display,working:s('working').display}})()`)
  let v=await read();assert.equal(v.row,'28px');assert.equal(v.title,'14px');assert.equal(v.idle,'none');assert.notEqual(v.working,'none')
  await b.evaluate(`document.documentElement.dataset.codexSidebarDensity='comfortable'`)
  v=await read();assert.equal(v.row,'32px');assert.notEqual(v.working,'none')
 } finally { b.close() }
})
