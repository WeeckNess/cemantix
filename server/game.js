import { fold, family, similarity } from './language.js'

export { makeArticle } from './article.js'

export const newProgress = () => ({
  history: [], found: [], hints: {}, bodyHits: 0, titleHits: 0, rank: 0, finishedAt: null
})

export function readGuess(input) {
  const word = typeof input === 'string' ? input.trim().normalize('NFC') : ''
  if (!/^[\p{L}\p{N}][\p{L}\p{N}\p{M}]*$/u.test(word) || word.length > 255) {
    throw Error('Propose un seul mot ou nombre à la fois.')
  }
  return word
}

export function propose(article, progress, input) {
  const word = readGuess(input)
  const key = fold(word)
  const prior = progress.history.findIndex(item => fold(item.word) === key)
  if (prior >= 0) return { index: prior, duplicate: true }

  const guess = family(key)
  const hits = []
  let near = 0
  const found = new Set(progress.found)
  const scores = new Map()
  for (const token of [...article.title, ...article.body]) {
    if (typeof token === 'string') continue
    const { id, key: target } = token
    if (target === key || guess.intersection(family(target)).size) {
      hits.push(id)
      found.add(id)
      delete progress.hints[id]
    } else if (!found.has(id)) {
      if (!scores.has(target)) scores.set(target, similarity(key, target))
      const score = scores.get(target)
      if (score >= 43 && score > (progress.hints[id]?.score || 0)) {
        progress.hints[id] = { word, score }
        near++
      }
    }
  }
  const before = progress.found.length
  progress.found = [...found]
  progress.titleHits = progress.found.filter(id => id < article.titleCount).length
  progress.bodyHits = found.size - progress.titleHits
  const index = progress.history.push({ word, hits, near }) - 1
  return { index, duplicate: false, revealed: found.size - before }
}

// Reconstituer les compteurs d'une ancienne sauvegarde sans modifier sa grille ni son classement.
export function upgradeHistory(room) {
  if (!room.article) return
  for (const { progress } of room.players) {
    if (!progress.history.some(item => item.near == null)) continue
    const simulation = newProgress()
    for (const item of progress.history) {
      const result = propose(room.article, simulation, item.word)
      item.near = simulation.history[result.index].near
    }
  }
}

// Ne jamais sérialiser l'article brut dans un salon.
export function privateView(room, player) {
  const p = player.progress
  const article = room.article
  if (!article) return null
  const solved = !!p.rank || room.phase === 'ended'
  const found = new Set(p.found)
  function hide(token) {
    if (typeof token === 'string') return token
    const { id, n, value, script } = token
    return solved || found.has(id) ? { id, n, script, value } : { id, n, script, hint: p.hints[id] }
  }
  return {
    title: article.title.map(hide), body: article.body.map(hide),
    history: p.history, pageid: solved ? article.pageid : undefined
  }
}

export function ranking(room) {
  return room.players.filter(player => player.active || player.progress.rank)
    .sort((a,b) => (a.progress.rank || 99) - (b.progress.rank || 99) ||
      b.progress.titleHits - a.progress.titleHits || b.progress.bodyHits - a.progress.bodyHits)
}
