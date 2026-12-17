import test from 'node:test'
import assert from 'node:assert/strict'
import { article } from './fixture.js'
import { makeArticle, privateView, propose, newProgress } from '../server/game.js'
import { fold, family, similarity } from '../server/language.js'

test('les accords, formes irrégulières et conjugaisons fonctionnent dans les deux sens', () => {
  for (const forms of [
    'ce cet cette ces', 'grand grande grandes grands', 'cheval chevaux',
    'être est sont était sera suis sommes', 'manger mange mangé mangeaient',
    'français française françaises', 'acteur actrice acteurs actrices', 'auteurs auteure autrices', 'écrivain écrivaines', 'roi reines reine rois'
  ]) {
    const group = forms.split(' ')
    for (const a of group) for (const b of group) {
      assert.ok(family(fold(a)).intersection(family(fold(b))).size, a + ' / ' + b)
    }
  }
  for (const [a,b] of [['france','francais'],['rapide','rapidement'],['rapide','rapidite']]) {
    assert.equal(family(a).intersection(family(b)).size,0)
    assert.ok(similarity(a,b) >= 43)
  }
})

test('limites inclusives, traits d’union, dates, références et ponctuation', () => {
  const page = n => makeArticle({ ns:0, pageid:99, title:'États-Unis (1910)', extract: 'mot[1] '.repeat(n) })
  assert.equal(page(99),undefined)
  assert.equal(page(501),undefined)
  assert.equal(page(500).total,500)
  const a = page(100)
  assert.equal(a.total,100)
  assert.equal(a.titleCount,3)
  assert.equal(a.title[1],'-')
  const p = newProgress()
  for (const word of ['etats','Unis','1910']) propose(a,p,word)
  assert.equal(p.titleHits,3)
  assert.equal(propose(a,p,'mot').revealed,100)
  assert.equal(p.bodyHits,100)
})

test('occurrences comptées une seule fois, même en variant les formes', () => {
  const a = article()
  const p = newProgress()
  assert.throws(() => propose(a,p,'Victor Hugo'))
  assert.throws(() => propose(a,p,'États-Unis'))
  assert.throws(() => propose(a,p,''))
  const first = propose(a,p,'CET')
  assert.ok(first.revealed >= 4)
  assert.equal(propose(a,p,'cette').revealed,0)
  assert.equal(p.bodyHits,first.revealed)
  assert.equal(propose(a,p,'cèt').duplicate,true)
  assert.equal(p.history.length,2)
  assert.deepEqual(p.history[0].hits,p.history[1].hits)
  assert.equal(propose(a,p,'pÂRis').revealed,1)
  assert.equal(propose(a,p,'1910').revealed,1)
})

test('un indice peut être une découverte ailleurs et seul le meilleur indice reste', () => {
  const p = newProgress(), a = article()
  propose(a,p,'ordinateur')
  assert.equal(p.hints[0],undefined)
  const result = propose(a,p,'chat')
  assert.ok(result.revealed)
  assert.equal(p.hints[0].word,'chat')
  assert.ok(Object.values(p.hints).filter(h => h.word === 'chat').length > 1)
  propose(a,p,'animal')
  assert.equal(p.hints[0].word,'chat')
  propose(a,p,'chiot')
  assert.equal(p.hints[0].word,'chiot')
  propose(a,p,'chien')
  assert.equal(p.hints[0],undefined)
  assert.equal(p.titleHits,1)
})

test('aucune fuite du titre ou de l’identifiant Wikipédia vers un joueur en cours de jeu', () => {
  const player = {progress: newProgress()}
  const room = {article: article(),phase:'playing'}
  const data = JSON.stringify(privateView(room,player))
  assert.doesNotMatch(data,/chien|royal|pageid|key|value/i)
  room.phase = 'ended'
  assert.equal(privateView(room,player).title[0].value,'Chien')
})
