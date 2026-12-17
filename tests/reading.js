import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { start } from '../server/index.js'
import { makeArticle } from '../server/game.js'
import { validator } from '../server/dictionary.js'

const demo = makeArticle({
  ns:0, pageid:123, title:'XXe siècle',
  pageprops:{displaytitle:'<abbr>XX<sup>e</sup></abbr> siècle'},
  extract:'<p>À Paris, Zébrùlak a écrit à Chloé au XX<sup>e</sup> siècle. H<sub>2</sub>O existe.</p>' +
    '<p>' + 'Le chien et le chat sont des animaux qui vivent en France. '.repeat(11) + '</p>'
})
const long = makeArticle({ ns:0, pageid:456, title:'Un article très long',
  extract: 'Une introduction contient plusieurs centaines de mots sur différents sujets. '.repeat(50) })
assert.equal(long.total,500)
let round = 0
const pool = { prepare(){}, draw:async () => (++round === 1 ? demo : long) }
const app = start({ port:0, file:':memory:', pool, validate:validator(async () => false) })
await once(app.server,'listening')
const origin = 'http://127.0.0.1:' + app.server.address().port
const browser = await chromium.launch({ channel:process.env.BROWSER || 'chrome' })
const p = await browser.newPage({ viewport:{ width:1366, height:825 } })
const input = p.getByLabel('Proposer un mot')
const history = p.locator('.history button')
const zoom = p.getByLabel('Ajuster à la page')
const errors = []
p.setDefaultTimeout(5000)
p.on('pageerror',e => errors.push(e.message))
const guess = async word => {
  await input.fill(word)
  await input.press('Enter')
}
const shot = async name => {
  if (process.env.SHOTS) await p.screenshot({path:'data/' + name + '.png'})
}
const fit = async () => {
  await p.waitForFunction(() => {
    const el = document.querySelector('article')
    const percent = parseInt(document.querySelector('.zoom [aria-pressed]').innerText)
    return el.scrollHeight <= el.clientHeight && el.scrollWidth <= el.clientWidth &&
      Math.abs(parseFloat(getComputedStyle(el).fontSize) - percent*.18) < .02
  })
}
try {
  await p.goto(origin)
  await p.getByLabel('Ton pseudo').fill('Lecture')
  await p.getByText('Créer un salon').click()
  await p.getByText('Lancer la partie').click()
  await input.waitFor()
  await p.evaluate(() => document.fonts.ready)
  await fit()
  assert.equal(await p.locator('sup .mask').count(),2)
  assert.equal(await p.locator('sub .mask').count(),1)
  for (const [selector,sign] of [['sup',-1],['sub',1]]) {
    const difference = await p.locator(selector).first().evaluate(s => {
      const center = el => { const r = el.getBoundingClientRect(); return r.y + r.height/2 }
      return center(s.firstElementChild) - center(s.previousElementSibling)
    })
    assert.ok(sign*difference > 1)
  }
  await guess('à')
  await p.locator('.recapWord').getByText('a / à',{exact:true}).waitFor()
  assert.deepEqual(await p.locator('.text .visibleWord').allTextContents(),['À','a','à'])
  await guess('a')
  await p.getByText('Mot déjà tapé').waitFor()
  assert.equal(await p.locator('.text .flash').count(),3)
  await fit()
  await guess('xzqxzzb')
  await p.getByText('Ce mot n’existe pas.').waitFor()
  assert.equal(await history.count(),1)
  assert.equal(await input.inputValue(),'')
  await input.fill('brouillon')
  for (const [arrow,value] of [['Up','xzqxzzb'],['Up','a'],['Up','à'],['Down','a'],['Down','xzqxzzb'],['Down','brouillon']]) {
    await input.press('Arrow'+arrow)
    assert.equal(await input.inputValue(),value)
  }
  for (const w of ['zebrulak','e','2','chat']) {
    await guess(w)
    await p.locator('.recapWord').getByText(w,{exact:true}).waitFor()
  }
  assert.equal(await p.locator('sup .visibleWord').count(),2)
  assert.equal(await p.locator('sub .visibleWord').count(),1)
  assert.equal(await p.locator('h2 .mask').count(),2)
  assert.equal(await history.count(),5)
  assert.equal(await history.first().locator('.counts > span').count(),2)
  assert.match(await history.first().innerText(),/11/)
  await shot('lecture')
  const percent = parseInt(await zoom.innerText())
  await p.getByRole('button',{name:'Zoomer',exact:true}).click()
  assert.equal(parseInt(await zoom.innerText()),percent+10)
  await p.getByRole('button',{name:'Dézoomer',exact:true}).click()
  assert.equal(parseInt(await zoom.innerText()),percent)
  await zoom.click()
  await fit()
  const width = async selector => (await p.locator(selector).boundingBox()).width
  const before = await width('.history')
  const line = p.locator('.resize.left')
  const box = await line.boundingBox()
  await p.mouse.move(box.x+6,box.y+55)
  await p.mouse.down()
  await p.mouse.move(box.x+86,box.y+55,{steps:5})
  await p.mouse.up()
  assert.equal(await width('.history'),before+80)
  const rightWidth = await width('.scores')
  await p.locator('.resize.right').press('ArrowLeft')
  assert.equal(await width('.scores'),rightWidth+10)
  await p.getByTitle('Masquer le classement').click()
  assert.equal(await p.locator('.scores').isVisible(),false)
  await p.reload()
  await input.waitFor()
  assert.equal(await width('.history'),before+80)
  assert.equal(await p.locator('.scores').isVisible(),false)
  await p.getByTitle('Afficher le classement').click()
  await line.dblclick()
  await fit()
  assert.equal(await width('.history'),before)
  await p.getByText('Arrêter la manche').click()
  await p.locator('dialog').getByText('Arrêter la manche',{exact:true}).click()
  await p.getByText('Manche suivante').click()
  await input.waitFor()
  for (const [width,height] of [[1060,720],[1440,900]]) {
    await p.setViewportSize({width,height})
    await fit()
    await shot('long'+width)
  }
  assert.deepEqual(errors,[])
  console.log('Zoom, panneaux, exposants, accents, apparitions, dictionnaire et rappel validés.')
} finally {
  await browser.close()
  await app.close()
}
