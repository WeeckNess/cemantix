import { parseDocument } from 'htmlparser2'
import { fold } from './language.js'
import { makeClue } from './clue.js'

const block = new Set(['p', 'div', 'br', 'li', 'ul', 'ol', 'blockquote', 'dl', 'dt', 'dd'])
const skip = new Set(['style', 'script', 'table', 'figure', 'noscript', 'math', 'img'])
const raised = /[⁰¹²³⁴⁵⁶⁷⁸⁹ⁱⁿᵃᵇᶜᵈᵉᶠᵍʰʲᵏˡᵐᵒᵖʳˢᵗᵘᵛʷˣʸᶻ]+|[₀-₉ₐₑₒₓₔₕₖₗₘₙₚₛₜ]+/gu
const lexer = /[\p{L}\p{N}][\p{L}\p{N}\p{M}]*/gu

// Seuls le texte et la position typographique passent au moteur. Les balises,
// attributs (souvent le mot en clair) et appels de note restent côté serveur.
function runs(source) {
  const parts = []
  function add(text, script) {
    if (!text) return
    const last = parts.at(-1)
    if (last && last.script === script) last.text += text
    else parts.push({ text, script })
  }
  function visit(node, script) {
    if (node.type === 'text') {
      let offset = 0
      for (const match of node.data.matchAll(raised)) {
        add(node.data.slice(offset,match.index),script)
        add(match[0].normalize('NFKC'), /[₀-ₜ]/u.test(match[0]) ? 'sub' : 'sup')
        offset = match.index + match[0].length
      }
      add(node.data.slice(offset),script)
      return
    }
    const { name, attribs, children } = node
    if (!children || skip.has(name) || /(?:^|\s)(reference|mw-ref|references|mw-editsection|noprint)(?:\s|$)/.test(attribs?.class)) return
    if (block.has(name)) add('\n')
    const position = name === 'sup' || name === 'sub' ? name : script
    for (const child of children) visit(child,position)
    if (block.has(name)) add('\n')
  }
  visit(parseDocument(source))
  return parts
}

export function makeArticle(page) {
  if (!page.extract || page.ns !== 0 || !page.pageid || !page.title) return
  let id = 0
  function tokens(source) {
    const list = []
    function punctuation(value) {
      if (!value) return
      if (typeof list.at(-1) === 'string') list[list.length - 1] += value
      else list.push(value)
    }
    for (const run of runs(source)) {
      const text = run.text.normalize('NFC')
        .replace(/\[(?:\d+|réf\.[^\]]*|note \d+)\]/gi, '')
        .replace(/[ \t\u00a0\u202f]+/g,' ')
        .replace(/\s*\n+\s*/g,'\n\n')
      let offset = 0
      for (const match of text.matchAll(lexer)) {
        punctuation(text.slice(offset,match.index))
        const value = match[0]
        const n = [...value].filter(ch => !/\p{M}/u.test(ch)).length
        list.push({ id: id++, value, key: fold(value), n, script: run.script })
        offset = match.index + value.length
      }
      punctuation(text.slice(offset))
    }
    if (typeof list[0] === 'string') list[0] = list[0].trimStart()
    if (typeof list.at(-1) === 'string') list[list.length - 1] = list.at(-1).trimEnd()
    return list.filter(Boolean)
  }
  const title = tokens(page.pageprops?.displaytitle || page.title)
  const titleCount = id
  const body = tokens(page.extract)
  if (titleCount === 0 || id - titleCount < 100 || id - titleCount > 500) return
  return { pageid: page.pageid, title, body, titleCount, total: id - titleCount, clue: makeClue(page, title) }
}
