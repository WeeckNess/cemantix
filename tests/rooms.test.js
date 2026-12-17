import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { io } from 'socket.io-client'
import { start } from '../server/index.js'
import { article } from './fixture.js'

test('salon privé, 12 places, arrivées tardives, redémarrage, manches et stats persistantes',async t => {
  const dir = mkdtempSync(join(tmpdir(),'pedetix-'))
  let server, port
  const sockets = []
  async function launch() {
    server = start({ port:0, file:join(dir,'test.sqlite'), pool: {
      prepare(){}, draw: async used => article(used.length + 1)
    } })
    await once(server.server,'listening')
    port = server.server.address().port
  }
  async function client(n) {
    const token = n.toString(16).padStart(48,'0')
    const s = io('http://127.0.0.1:' + port, { auth:{token}, forceNew:true, reconnection:false })
    sockets.push(s)
    const view = {}
    s.on('board',value => { view.board = value })
    s.on('room',value => { view.room = value })
    await once(s,'connect')
    return { view, call:(event,payload=null) => s.timeout(2500).emitWithAck(event,payload) }
  }
  t.after(async () => {
    sockets.forEach(s => s.close())
    await server.close()
    rmSync(dir,{ recursive:true })
  })
  await launch()
  const a = await client(1), b = await client(2)
  const {code} = await a.call('enter',{name:'Hôte'})
  assert.equal((await b.call('enter',{name:'hote',code})).ok,false)
  assert.equal((await b.call('enter',{name:'Joueur2',code})).ok,true)
  assert.equal((await b.call('start')).ok,false)
  assert.equal((await a.call('start')).ok,true)
  assert.equal((await b.call('stop',1)).ok,false)
  await a.call('guess',{word:'chien',number:1})
  assert.equal(a.view.board.history.length,1)
  for (let i=3;i<=13;i++) {
    const c = await client(i)
    const result = await c.call('enter',{name:'Joueur'+i, code})
    assert.equal(result.ok,i<=12)
    if (i<=12) {
      assert.equal(c.view.room.phase,'playing')
      assert.equal(c.view.board.history.length,0)
      assert.equal(c.view.room.players[0].titleHits,1)
      assert.doesNotMatch(JSON.stringify(c.view),/chien|royal|pageid/i)
    }
  }
  assert.equal((await a.call('guess',{word:'royal',number:1})).rank,1)
  assert.equal(a.view.room.phase,'playing')
  assert.equal((await b.call('stats')).rounds,0)
  assert.doesNotMatch(JSON.stringify(b.view),/chien|royal|pageid/i)
  assert.equal((await b.call('guess',{word:'chiens',number:1})).ok,true)
  for (const s of sockets) s.close()
  await server.close()
  await launch()
  const a2 = await client(1), b2 = await client(2)
  assert.equal((await a2.call('sync',code)).resumed,true)
  assert.equal((await b2.call('sync',code)).resumed,true)
  assert.equal(b2.view.board.history.length,1)
  assert.equal((await b2.call('guess',{word:'royaux',number:1})).rank,2)
  assert.equal((await a2.call('stop',1)).ok,true)
  assert.equal((await a2.call('start')).ok,true)
  assert.equal(a2.view.room.number,2)
  assert.equal(a2.view.room.players[0].points,12)
  assert.equal(a2.view.room.players[1].points,11)
  assert.equal(a2.view.board.history.length,0)
  assert.equal((await a2.call('guess',{word:'chien',number:1})).ok,false)
  assert.equal((await a2.call('stop',2)).ok,true)
  const stats = await a2.call('stats')
  assert.equal(stats.rounds,2)
  assert.equal(stats.solved,1)
  assert.equal(stats.wins,1)
  assert.equal(stats.recent[0].pageid,2)
  assert.equal((await b2.call('stats')).wins,0)
})
