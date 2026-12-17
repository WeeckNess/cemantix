import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { start } from '../server/index.js'
import { article } from './fixture.js'

let counter = 0
const pool = { prepare(){}, draw: async () => article(++counter) }
const useWiki = process.env.WIKI === '1'
const app = start({ port:0, file:':memory:', pool: useWiki ? undefined : pool })
await once(app.server,'listening')
const origin = 'http://127.0.0.1:' + app.server.address().port
const browser = await chromium.launch({channel: process.env.BROWSER || 'chrome'})
const errors = []
const debug = !!process.env.SHOTS
const shot = async (p,key) => {
  if (debug) {
    await p.evaluate(() => document.fonts.ready)
    await p.screenshot({path:'data/'+ key +'.png'})
  }
}
async function page(path) {
  const p = await browser.newPage({ viewport: { width: 1366, height: 825 }, reducedMotion: 'reduce' })
  p.setDefaultTimeout(5000)
  p.on('pageerror',e => errors.push(e.message))
  p.on('console',e => { if(e.type() === 'error') errors.push(e.text()) })
  await p.goto(path)
  await p.locator('.home').waitFor()
  return p
}
async function guess(p,word,count) {
  const input = p.getByLabel('Proposer un mot')
  await input.fill(word)
  await input.press('Enter')
  if (count) await p.waitForFunction(n => document.querySelectorAll('.history button').length === n,count)
}
try {
  const a = await page(origin)
  await shot(a,'home')
  await a.getByLabel('Ton pseudo').fill('Lune')
  await a.getByText('Créer un salon').click()
  await a.locator('.lobby').waitFor()
  const b = await page(a.url())
  await b.getByLabel('Ton pseudo').fill('Soleil')
  await b.getByText('Rejoindre',{exact:true}).click()
  await a.locator('.rosterItem').nth(1).waitFor()
  await shot(a,'lobby')
  await a.getByText('Lancer la partie').click()
  await a.locator('.mask').first().waitFor({timeout:40000})
  await b.locator('.mask').first().waitFor()
  await shot(a,'initial')
  await a.locator('.mask').first().click()
  await a.locator('.mask.selected').waitFor()
  await a.keyboard.press('Escape')
  const total = await a.locator('article .mask').count()
  const words = ['le','un','etre','cet','de','chat','animal','France','en','dans','roi','1910','pays']
  for (const [i,w] of words.entries()) await guess(a,w,i+1)
  assert.equal(await a.locator('article .mask, article .visibleWord').count(),total)
  await shot(a, useWiki ? 'wikipedia' : 'game')
  assert.equal(await b.locator('.history button').count(),0)
  assert.equal(await b.locator('.visibleWord').count(),0)
  await b.getByText('13 essais').waitFor()
  await a.getByTitle('Thème clair').click()
  await a.setViewportSize({width:1060,height:720})
  await shot(a,'small')
  await a.reload()
  await a.locator('.history button').nth(12).waitFor()
  await a.getByTitle('Thème sombre').click()
  if (!useWiki) {
    const c = await page(origin)
    await c.getByLabel('Ton pseudo').fill('Étoile')
    await c.getByLabel('Code du salon').fill(a.url().split('/').pop())
    await c.getByLabel('Code du salon').press('Enter')
    await c.locator('.mask').first().waitFor()
    assert.equal(await c.locator('.visibleWord').count(),0)
    await c.getByTitle('Quitter le salon').click()
    await c.locator('dialog').getByText('Quitter',{exact:true}).click()
    await c.locator('.home').waitFor()
    await a.locator('article h2 .clue').first().hover()
    assert.equal(await a.locator('article h2 .clue').first().innerText(),'chat')
    await guess(a,'FRANCÉ')
    await a.getByText('Mot déjà tapé').waitFor()
    await a.locator('.visibleWord.flash').first().waitFor()
    assert.equal(await a.locator('.history button').count(),13)
    await guess(a,'chien',14)
    await guess(a,'royal',15)
    await a.locator('.finish').waitFor()
    assert.equal(await b.locator('.finish').count(),0)
    await b.getByText('Général').click()
    await b.getByText('12 pts').waitFor()
    await guess(b,'royaux',1)
    await guess(b,'chiens',2)
    await a.getByText('Manche suivante').waitFor()
    await b.getByText('11 pts').waitFor()
    await shot(b,'end')
    await a.getByText('Statistiques').click()
    await a.locator('.result').waitFor()
    await a.getByLabel('Fermer').click()
    await a.getByText('Manche suivante').click()
    await b.getByText('Manche 2',{exact:true}).waitFor()
    assert.equal(await b.locator('.history button').count(),0)
    await a.getByText('Arrêter la manche').click()
    await a.locator('dialog').getByText('Arrêter la manche',{exact:true}).click()
    await b.getByText('Manche terminée').waitFor()
    await b.getByTitle('Quitter le salon').click()
    await b.locator('dialog').getByText('Quitter',{exact:true}).click()
    await b.locator('.home').waitFor()
  }
  assert.deepEqual(errors,[])
  console.log('Parcours Chrome à deux joueurs validé',useWiki ? '(Wikipédia)' : '(deux manches)')
} catch(e) {
  console.error(errors)
  for(const p of browser.contexts().flatMap(c => c.pages())) console.error((await p.locator('body').innerText()).slice(0,600))
  throw e
} finally {
  await browser.close()
  await app.close()
}
