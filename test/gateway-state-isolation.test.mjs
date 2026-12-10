import assert from 'node:assert/strict'
import test from 'node:test'
import { loadPluginInternals } from './helpers/load-plugin.mjs'

const pair={querySelector:()=>({getAttribute:()=> 'message-1'})}
test('long prompt expansion cannot leak between gateways with identical profile/session IDs',async()=>{
 let connection='local'
 const host={state:{profile:{get:()=> 'default'},activeSessionId:{get:()=> 'runtime-1'},connectionId:{get:()=>connection}},activeConnectionId:()=>connection}
 const {turnStorageKey}=await loadPluginInternals(['turnStorageKey'],{host,window:{location:{hash:'#/session-1'}}})
 const local=turnStorageKey(pair)
 assert.equal(local,'codex-chat-look:turn:default:session-1:message-1','retain local saved settings')
 connection='mr-chips'
 const remote=turnStorageKey(pair)
 assert.notEqual(remote,local,'different sources must not share expansion state')
 connection='scooter'
 assert.notEqual(turnStorageKey(pair),remote)
})

test('fleet header subscribes to connection changes even when profile and socket state stay the same',async()=>{
 const reads=[]
 const profile={get:()=> 'default'},gateway={get:()=> 'open'},connectionId={get:()=> 'local'}
 const {CodexProfileHeader}=await loadPluginInternals(['CodexProfileHeader'],{
  host:{state:{profile,gateway,connectionId},activeConnectionId:()=> 'local'},
  useValue:atom=>{reads.push(atom);return atom.get()},
  DropdownMenu:()=>{},DropdownMenuTrigger:()=>{},DropdownMenuContent:()=>{},DropdownMenuItem:()=>{},DropdownMenuSeparator:()=>{},Codicon:()=>{},
  useState:v=>[v,()=>{}],useQuery:()=>({data:{connections:[]}})
 })
 CodexProfileHeader()
 assert.ok(reads.includes(connectionId),'same-profile gateway switches must repaint the current label/checkmark')
})
