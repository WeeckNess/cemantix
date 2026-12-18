import { fold, family } from './language.js'

const lexer = /[\p{L}\p{N}][\p{L}\p{N}\p{M}]*/gu
const common = new Set(('a à au aux avec ce ces d dans de des du elle en est et il l la le les leur ' +
  'ne ou par pas pour qu que qui s sa se ses son sous sur un une').split(' ').map(fold))
// Vraies pour des milliers d'articles, ces catégories n'aident presque pas.
const vague = /^(naissance|décès|mort |personnalité inhumée|chevalier|officier|commandeur|grand-croix|homonymie|article|page)/i

// L'indice voté : une catégorie et la description courte, sans aucun mot du titre.
// Sans description, une deuxième catégorie la remplace.
export function makeClue(page, title) {
  const secrets = title.filter(t => t.key && !common.has(t.key)).map(t => t.key)
  const leaks = word => {
    const key = fold(word)
    return secrets.some(secret => family(key).intersection(family(secret)).size ||
      secret.length > 3 && key.includes(secret))
  }
  const words = text => text.normalize('NFC').match(lexer) || []
  const safe = (page.categories || []).map(c => c.title.replace(/^[^:]+:/, ''))
    .filter(name => !words(name).some(leaks))
  const categories = [...safe.filter(name => !vague.test(name)), ...safe.filter(name => vague.test(name))]

  let description = page.description?.normalize('NFC')
  if (description) {
    const useful = words(description).some(word => !leaks(word) && !common.has(fold(word)))
    description = useful ? description.replace(lexer, word => leaks(word) ? '…' : word) : undefined
  }
  const clue = [...categories.slice(0, description ? 1 : 2).map(text => ({ label: 'Catégorie', text })),
    ...(description ? [{ label: 'Description', text: description }] : [])]
  return clue.length ? clue : null
}
