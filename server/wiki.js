import { randomInt } from 'node:crypto'
import { makeArticle } from './game.js'

export async function fetchArticles() {
  const params = new URLSearchParams({
    action: 'query', generator: 'random', grnnamespace: 0, grnlimit: 14,
    grnfilterredir: 'nonredirects', prop: 'extracts|pageprops|description|categories', exintro: 1,
    ppprop: 'displaytitle', exlimit: 'max', clshow: '!hidden', cllimit: 'max', format: 'json', formatversion: 2
  })
  const response = await fetch('https://fr.wikipedia.org/w/api.php?' + params, {
    headers: { 'User-Agent': 'PedetixGame/0.1 (local French word game)' },
    signal: AbortSignal.timeout(12000)
  })
  if (!response.ok) throw Error('Wikipédia HTTP ' + response.status)
  const data = await response.json()
  if (data.error) throw Error(data.error.info)
  return (data.query?.pages || []).map(makeArticle).filter(article => article?.clue)
}

// Précharger le prochain tirage pour ne pas ajouter le temps réseau au chrono.
export function wikiPool() {
  const reserve = []
  let pending
  function fill() {
    if (!pending) pending = fetchArticles().then(batch => reserve.push(...batch))
      .finally(() => { pending = undefined })
    return pending
  }
  function prepare() {
    if (reserve.length < 3) fill().catch(e => console.warn('Préchargement Wikipédia :', e.message))
  }
  async function draw(exclude = []) {
    for (let attempt = 0; attempt < 4; attempt++) {
      if (!reserve.length) await fill()
      while (reserve.length) {
        const [article] = reserve.splice(randomInt(reserve.length), 1)
        if (!exclude.includes(article.pageid)) {
          prepare()
          return article
        }
      }
    }
    throw Error('Tirage vide')
  }
  return { prepare, draw }
}
