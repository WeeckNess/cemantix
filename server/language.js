import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

export const fold = word => word.toLowerCase().normalize('NFD')
  .replace(/\p{M}/gu, '').replaceAll('œ', 'oe').replaceAll('æ', 'ae')

const entries = new Map()
const knownWords = new Set()
export const inLexicon = key => knownWords.has(key)
const require = createRequire(import.meta.url)
const lexicon = require.resolve('node-lefff/src/lefff-3.4.mlex/lefff-3.4.mlex')
for (const row of readFileSync(lexicon, 'utf8').split('\n')) {
  const [form, pos, lemma] = row.split('\t')
  if (/^\p{L}+$/u.test(form)) knownWords.add(fold(form))
  if (!['nc','adj','v','det','auxAvoir','auxEtre'].includes(pos) || !/^\p{L}+$/u.test(lemma)) continue
  const key = fold(form)
  const base = fold(lemma)
  if (key === base) continue
  if (!entries.has(key)) entries.set(key, new Set())
  entries.get(key).add(base)
}

// Ne pas confondre les familles de déterminants et de pronoms homographes.
for (const group of [
  'ce cet cette ces', 'le la les l', 'un une des', 'il elle ils elles',
  'mon ma mes', 'ton ta tes', 'son sa ses', 'notre nos', 'votre vos', 'leur leurs',
  'au aux', 'roi rois reine reines', 'français française françaises', 'france', 'paris',
  'auteur auteurs auteure auteures autrice autrices', 'écrivain écrivains écrivaine écrivaines',
  'professeur professeurs professeure professeures', 'docteur docteurs docteure docteures doctoresse doctoresses',
  'ingénieur ingénieurs ingénieure ingénieures', 'chef chefs cheffe cheffes', 'loup loups louve louves',
  'autre autres', 'de d', 'du', 'en', 'et', 'sur', 'dans', 'pas', 'ou', 'que qu'
]) {
  const words = group.split(' ').map(fold)
  for (const word of words) {
    knownWords.add(word)
    entries.set(word, new Set([words[0]]))
  }
}

export function family(key) {
  return new Set([key, ...(entries.get(key) || [])])
}

const dim = 300
const count = 200000
const raw = readFileSync('data/fasttext-fr.bin')
const vectors = new Int8Array(raw.buffer, raw.byteOffset, count * dim)
const index = new Map()
const norms = new Float32Array(count)
for (const [i, word] of raw.toString('utf8', count * dim).split('\n').entries()) {
  const key = fold(word)
  if (!index.has(key)) index.set(key, i)
}
const ignored = new Set(('les une des sur par dans pour sous avec est etre sont ete avoir ou aux ' +
  'devant vers apres avant comme selon son ses cette ces cet dont qui mais elle elles ils lui leur ' +
  'leurs pas plus sans tout tous entre autre autres quand que quels quel quelle tres aussi nous vous ' +
  'plusieurs ainsi depuis meme deux trois quatre cinq six sept huit neuf dix lors peut fait faire').split(' '))

function vector(key) {
  if (key.length < 3 || ignored.has(key)) return
  const id = index.get(key) ?? Array.from(family(key)).map(w => index.get(w)).find(i => i !== undefined)
  if (id === undefined) return
  const row = vectors.subarray(id * dim, id * dim + dim)
  if (!norms[id]) {
    let squares = 0
    for (const n of row) squares += n * n
    norms[id] = Math.sqrt(squares)
  }
  return { row, norm: norms[id] }
}

export function similarity(a, b) {
  const left = vector(a), right = vector(b)
  if (!left || !right) return 0
  let dot = 0
  for (let i = 0; i < dim; i++) dot += left.row[i] * right.row[i]
  return Math.round(100 * dot / (left.norm * right.norm))
}
