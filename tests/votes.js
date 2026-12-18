import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { start } from '../server/index.js'
import { article } from './fixture.js'

let counter = 0
const app = start({ port:0, file:':memory:', voting:{ delay:1500 }, pool:{ prepare(){}, draw: async () => article(++counter) } })
await once(app.server,'listening')
const browser = await chromium.launch({ channel: process.env.BROWSER || 'chrome' })
const errors = []
const shot = async (p,key) => { if (process.env.SHOTS) await p.screenshot({ path:'data/' + key + '.png' }) }
async function page(path, name, join) {
  const p = await browser.newPage({ viewport:{ width:1366, height:825 }, reducedMotion:'reduce' })
  p.setDefaultTimeout(5000)
  p.on('pageerror',e => errors.push(e.message))
  p.on('console',e => { if (e.type() === 'error') errors.push(e.text()) })
  await p.goto(path)
  await p.getByLabel('Ton pseudo').fill(name)
  await p.getByText(join ? 'Rejoindre' : 'Créer un salon',{ exact:true }).click()
  await p.locator('.lobby').waitFor()
  return p
}
try {
  const a = await page('http://127.0.0.1:' + app.server.address().port,'Lune')
  const b = await page(a.url(),'Soleil',true)
  const c = await page(a.url(),'Comète',true)
  await a.getByText('Lancer la partie').click()
  await a.locator('.mask').first().waitFor()
  const hint = p => p.getByRole('button',{ name:/^Indice/ })
  const skip = p => p.getByRole('button',{ name:/^Passer/ })
  assert.equal(await hint(a).count(),0)
  await hint(b).click()
  await a.locator('.vote').waitFor()
  assert.match(await a.locator('.vote').innerText(),/lancé par Soleil · 2 oui requis sur 3/)
  assert.equal(await b.locator('.vote button').count(),0)
  assert.equal(await skip(a).isDisabled(),true)
  await shot(a,'vote')
  await a.setViewportSize({ width:1000, height:700 })
  await shot(a,'vote-small')
  // Les boutons de la barre ne doivent jamais se chevaucher ni déborder.
  const fits = await a.locator('.gameBar').evaluate(bar => bar.scrollWidth <= bar.clientWidth && bar.clientWidth <= innerWidth)
  assert.equal(fits,true)
  await a.setViewportSize({ width:1366, height:825 })
  await a.locator('.vote').getByRole('button',{ name:/Oui/ }).click()
  await c.locator('.clueBox').waitFor()
  assert.match(await c.locator('.clueBox').innerText(),/Créature imaginaire/)
  assert.equal(await hint(a).count(),0)
  await shot(a,'clue')
  await a.getByTitle('Thème clair').click()
  await skip(c).click()
  await a.locator('.vote').waitFor()
  await shot(a,'vote-light')
  await a.locator('.vote').getByRole('button',{ name:/Non/ }).click()
  await b.locator('.vote').getByRole('button',{ name:/Non/ }).click()
  await c.getByText('Vote rejeté').waitFor()
  await a.locator('.vote').waitFor({ state:'detached' })
  assert.match(await skip(a).innerText(),/0[12]:\d\d/)
  assert.equal(await skip(a).isDisabled(),true)
  await shot(a,'retry')
  await a.getByText('Arrêter la manche').click()
  await a.locator('dialog').getByText('Arrêter la manche',{ exact:true }).click()
  await a.getByText('Manche suivante').click()
  await b.getByText('Manche 2',{ exact:true }).waitFor()
  await skip(b).click()
  await c.locator('.vote').getByRole('button',{ name:/Oui/ }).click()
  await a.getByText('Manche 3',{ exact:true }).waitFor()
  await a.getByText('Article passé. C’était « Chien royal »').waitFor()
  assert.deepEqual(errors,[])
  console.log('Votes validés dans Chrome à trois joueurs')
} finally {
  await browser.close()
  await app.close()
}
