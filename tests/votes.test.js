import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { setTimeout as sleep } from 'node:timers/promises'
import { io } from 'socket.io-client'
import { start } from '../server/index.js'
import { makeArticle } from '../server/game.js'
import { article } from './fixture.js'

const clueOf = fields => makeArticle({ ns:0, pageid:1, title:'Baccalauréat de Lyon', extract:'mot '.repeat(100), ...fields })?.clue
const category = name => ({ title: 'Catégorie:' + name })

test('indice : catégorie utile et description, sans les mots du titre', () => {
  assert.deepEqual(article().clue,[
    { label:'Catégorie', text:'Créature imaginaire' },
    { label:'Description', text:'race de … de conte' }
  ])
  // Les mots de liaison du titre restent lisibles, les formes fléchies sont masquées.
  assert.deepEqual(clueOf({ description:'examen de la ville de Lyon', categories:[category('Baccalauréats'),category('Examen français')] }),[
    { label:'Catégorie', text:'Examen français' }, { label:'Description', text:'examen de la ville de …' }
  ])
  assert.deepEqual(clueOf({ categories:[category('Naissance à Gap'),category('Examen'),category('Diplôme')] }).map(c => c.text),['Examen','Diplôme'])
  assert.deepEqual(clueOf({ description:'baccalauréat de Lyon', categories:[category('Naissance à Gap')] }).map(c => c.text),['Naissance à Gap'])
  assert.equal(clueOf({ description:'baccalauréat' }),null)
  assert.equal(clueOf({}),null)
})

// Laisser arriver les messages destinés aux autres joueurs.
const settle = () => sleep(60)

async function salon(t, n, voting) {
  const server = start({ port:0, file:':memory:', voting, pool:{ prepare(){}, draw: async used => article(used.length + 1) } })
  await once(server.server,'listening')
  const sockets = [], players = []
  t.after(async () => { sockets.forEach(s => s.close()); await server.close() })
  let code
  for (let i=1;i<=n;i++) {
    const s = io('http://127.0.0.1:' + server.server.address().port, { auth:{ token:i.toString(16).padStart(48,'0') }, forceNew:true, reconnection:false })
    sockets.push(s)
    const view = { notices:[] }
    s.on('board',v => { view.board = v })
    s.on('room',v => { view.room = v })
    s.on('notice',v => view.notices.push(v))
    await once(s,'connect')
    const call = (event,payload=null) => s.timeout(2500).emitWithAck(event,payload)
    code = (await call('enter',{ name:'Joueur'+i, code })).code
    players.push({ view, call, socket:s, open: kind => call('callVote',{ kind, number:view.room.number }), vote: yes => call('vote',{ id:view.room.vote?.id, yes }) })
  }
  await players[0].call('start')
  await settle()
  return players
}

test('aucun vote avant le délai', async t => {
  const [a] = await salon(t,1)
  assert.equal((await a.open('hint')).ok,false)
  assert.equal((await a.open('skip')).ok,false)
  assert.equal(a.view.room.voteFrom.skip,a.view.room.start + 20 * 60000)
})

test('indice à la majorité absolue, une seule fois par manche', async t => {
  const [a,b,c,d] = await salon(t,4,{ delay:0 })
  assert.equal((await b.open('hint')).ok,true)
  await settle()
  assert.equal(a.view.room.vote.need,3)
  assert.equal(a.view.room.vote.yes,1)
  assert.equal(a.view.room.vote.canVote,true)
  assert.equal(b.view.room.vote.canVote,false)
  assert.equal((await b.vote(true)).ok,false)
  assert.equal((await c.open('skip')).ok,false)
  await a.vote(true)
  assert.equal(a.view.room.clue,undefined)
  assert.doesNotMatch(JSON.stringify(d.view),/imaginaire|royal/i)
  await c.vote(true)
  await settle()
  assert.equal(d.view.room.vote,undefined)
  assert.deepEqual(d.view.room.clue,article().clue)
  assert.equal(d.view.room.voteFrom.hint,null)
  assert.equal((await a.open('hint')).ok,false)
  await a.call('stop',1)
  await a.call('start')
  assert.equal(a.view.room.clue,undefined)
  assert.notEqual(a.view.room.voteFrom.hint,null)
})

test('égalité rejetée, abstention rejetée et délai avant un nouveau vote', async t => {
  const [a,b] = await salon(t,2,{ delay:0, duration:200, cooldown:300 })
  await a.open('hint')
  await settle()
  await b.vote(false)
  await settle()
  assert.equal(a.view.room.vote,undefined)
  assert.equal(a.view.room.clue,undefined)
  assert.match(a.view.notices.at(-1),/rejeté/)
  assert.equal((await b.open('hint')).ok,false)
  // L'autre vote reste possible. Personne n'y répond.
  assert.equal((await b.open('skip')).ok,true)
  await sleep(320)
  assert.equal(b.view.room.vote,undefined)
  assert.equal(b.view.room.number,1)
  assert.equal((await b.open('hint')).ok,true)
})

test('un joueur qui trouve ou quitte ne compte plus', async t => {
  const [a,b,c] = await salon(t,3,{ delay:0 })
  await a.call('guess',{ word:'chien', number:1 })
  await a.call('guess',{ word:'royal', number:1 })
  assert.equal((await a.open('hint')).ok,false)
  await b.open('hint')
  await settle()
  assert.equal(a.view.room.vote.size,2)
  assert.equal((await a.vote(true)).ok,false)
  await c.call('leave')
  await settle()
  assert.ok(b.view.room.clue)
})

test('passer l’article lance la manche suivante et garde les points', async t => {
  const [a,b,c] = await salon(t,3,{ delay:0 })
  await a.call('guess',{ word:'chien', number:1 })
  await a.call('guess',{ word:'royal', number:1 })
  await b.open('skip')
  await settle()
  await c.vote(true)
  await settle()
  for (const p of [a,b,c]) {
    assert.equal(p.view.room.number,2)
    assert.equal(p.view.room.phase,'playing')
    assert.equal(p.view.board.history.length,0)
    assert.match(p.view.notices.at(-1),/Chien royal/)
  }
  assert.equal(a.view.room.players.find(p => p.id === a.view.room.me).points,12)
  assert.equal((await b.call('stats')).rounds,1)
})

test('arrêter la manche annule le vote', async t => {
  const [a,b] = await salon(t,2,{ delay:0, duration:150 })
  await b.open('skip')
  await a.call('stop',1)
  assert.equal(a.view.room.vote,undefined)
  await sleep(200)
  assert.equal(a.view.room.number,1)
  assert.equal(a.view.notices.length,0)
})
