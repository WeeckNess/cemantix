import test from 'node:test'
import assert from 'node:assert/strict'
import { makeArticle, propose, newProgress, privateView, upgradeHistory } from '../server/game.js'
import { validator } from '../server/dictionary.js'
import { article } from './fixture.js'

const fixture = makeArticle({
  pageid: 42, ns: 0, title:'XXe siècle',
  pageprops: { displaytitle: '<abbr title="20e siècle">XX<sup>e</sup></abbr>&nbsp;siècle' },
  extract: '<p>À la fin du XX<sup>e</sup> siècle, Zébrùlak a écrit à Zoé. A a\u0300 H<sub>2</sub>O CO₂ 5ᵉ<br/>XXᵉ<br/>km²<sup class="reference">[29]</sup>.</p>' +
           '<p>Che<strong>val</strong> ' + 'mot '.repeat(103) + '</p>'
})

test('titres, texte HTML, indicateurs Unicode, références et positions masquées', () => {
  const title = fixture.title.filter(t => t.key)
  assert.deepEqual(title.map(t => [t.value,t.script]),[['XX',undefined],['e','sup'],['siècle',undefined]])
  const tokens = fixture.body.filter(t => t.key)
  assert.deepEqual(tokens.filter(t => t.script).map(t => [t.value,t.script]),
    [['e','sup'],['2','sub'],['2','sub'],['e','sup'],['e','sup'],['2','sup']])
  assert.ok(tokens.some(t => t.value === 'Cheval'))
  assert.ok(!tokens.some(t => t.value === '29'))
  const p = newProgress()
  const view = () => privateView({article:fixture,phase:'playing'}, { progress:p })
  assert.equal(view().title[1].script,'sup')
  assert.equal(view().title[1].value,undefined)
  propose(fixture,p,'xx')
  assert.equal(p.titleHits,1)
  assert.equal(view().title[1].value,undefined)
  propose(fixture,p,'e')
  assert.equal(p.titleHits,2)
  assert.equal(view().title[1].value,'e')
  assert.equal(view().title[1].script,'sup')
  propose(fixture,p,'2')
  assert.equal(view().body.filter(t => t.value === '2').length,3)
})

test('a, à, À et accent grave décomposé se révèlent ensemble dans les deux sens', () => {
  for (const word of ['a','à','À','a\u0300']) {
    const p = newProgress()
    propose(fixture,p,word)
    const board = privateView({article:fixture,phase:'playing'}, {progress:p})
    assert.deepEqual(board.body.filter(t => t.value).map(t => t.value),['À','a','à','A','à'])
    assert.equal(p.history[0].hits.length,5)
    assert.equal(propose(fixture,p,word === 'a' ? 'à' : 'a').duplicate,true)
    assert.equal(p.history.length,1)
  }
})

test('compteurs privés par essai et conservation après reprise d’une ancienne partie', () => {
  const a = article()
  const p = newProgress()
  propose(a,p,'chat')
  const near = Object.keys(p.hints).length
  assert.ok(near > 0)
  assert.equal(p.history[0].near,near)
  assert.equal(p.history[0].hits.length,1)
  propose(a,p,'animal')
  assert.equal(p.history[1].near,Object.values(p.hints).filter(h => h.word === 'animal').length)
  delete p.history[0].near
  const room = {article:a, players:[{progress:p}]}
  const before = [...p.found]
  upgradeHistory(room)
  assert.equal(p.history[0].near,near)
  assert.deepEqual(p.found,before)
})

test('validation hors ligne, noms propres, chiffres, erreurs et mémoire du dictionnaire', async () => {
  const calls = []
  const validate = validator(async word => {
    calls.push(word)
    if (word === 'zztmpxx') throw Error()
    return word === 'floribuxzz'
  })
  for (const word of ['zebrulak','e','xx','1912','etoile','chiens','francais','chevaux','À']) await validate(fixture,word)
  assert.equal(calls.length,0)
  await validate(fixture,'floribuxzz')
  await validate(fixture,'FLORIBUXZZ')
  for (const word of ['zzxhqezz','ZZXHQEZZ']) await assert.rejects(validate(fixture,word),/n’existe pas/)
  await assert.rejects(validate(fixture,'zztmpxx'),/indisponible/)
  assert.deepEqual(calls,['floribuxzz','zzxhqezz','zztmpxx'])
})
