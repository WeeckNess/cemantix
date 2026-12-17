import words from 'an-array-of-french-words' with { type: 'json' }
import { fold, inLexicon } from './language.js'

const dictionary = new Set(words.map(fold))
const categories = ['Lemmes', 'Noms propres', 'Formes de noms communs', 'Formes de verbes',
  'Formes d’adjectifs', 'Sigles', 'Abréviations', 'Prénoms', 'Noms de famille']
  .map(name => 'Catégorie:' + name + ' en français').join('|')

export async function wiktionary(word) {
  const lower = word.toLowerCase()
  const titles = new Set([lower, lower[0].toUpperCase()+lower.slice(1), word.toUpperCase(),word])
  const params = new URLSearchParams({
    action: 'query', prop: 'categories', titles: [...titles].join('|'), redirects: 1,
    clcategories: categories, cllimit: 'max', format: 'json', formatversion: 2
  })
  const response = await fetch('https://fr.wiktionary.org/w/api.php?' + params, {
    headers: { 'User-Agent': 'PedetixGame/0.2 (local French word game)' },
    signal: AbortSignal.timeout(2500)
  })
  if (!response.ok) throw Error()
  const { query } = await response.json()
  if (!query?.pages) throw Error()
  return query.pages.some(p => p.ns === 0 && p.categories?.length)
}

export function validator(lookup = wiktionary) {
  const cache = new Map()
  return async function validate(article, word) {
    const key = fold(word)
    // Toute graphie du tirage doit rester jouable, y compris les noms propres,
    // les nombres, les sigles et les fragments typographiques isolés.
    if (/^\p{N}+$/u.test(key) || dictionary.has(key) || inLexicon(key) ||
        article.title.some(t => t.key === key) || article.body.some(t => t.key === key)) return
    const query = 'missing:' + word.toLowerCase()
    const result = cache.get(key) ?? cache.get(query)
    if (result === true) return
    if (result === false) throw Error('Ce mot n’existe pas.')
    let exists
    try {
      exists = await lookup(word)
    } catch {
      throw Error('Wiktionnaire indisponible pour ce mot. Réessaie dans un instant.')
    }
    if (cache.size >= 4096) cache.delete(cache.keys().next().value)
    // Une graphie sans accent peut manquer même si la forme accentuée existe.
    cache.set(exists ? key : query, exists)
    if (!exists) throw Error('Ce mot n’existe pas.')
  }
}
