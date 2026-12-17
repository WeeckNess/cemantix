// Ne télécharger que le début du fichier, trié par fréquence.
import { createGunzip } from 'node:zlib'
import { Readable } from 'node:stream'
import { createInterface } from 'node:readline'
import { existsSync, writeFileSync, mkdirSync, renameSync } from 'node:fs'

mkdirSync('data', { recursive: true })
const file = 'data/fasttext-fr.bin'
if (existsSync(file)) process.exit(0)

const size = 300
const limit = 200000
const data = Buffer.alloc(limit * size)
const words = []
const response = await fetch('https://dl.fbaipublicfiles.com/fasttext/vectors-crawl/cc.fr.300.vec.gz')
if (!response.ok) throw Error('fastText inaccessible (' + response.status + ')')
const stream = Readable.fromWeb(response.body)
const gzip = createGunzip()
stream.on('error', error => gzip.destroy(error))
const lines = createInterface({ input: stream.pipe(gzip), crlfDelay: Infinity })
console.log('Préparation du lexique sémantique français…')
for await (const line of lines) {
  const values = line.trimEnd().split(' ')
  if (values.length !== size + 1 || !/^\p{L}{3,}$/u.test(values[0])) continue
  const word = values.shift()
  let max = 0
  for (const x of values) max = Math.max(max, Math.abs(+x))
  if (!max) continue
  const start = words.length * size
  for (let j = 0; j < size; j++) data[start + j] = Math.round(127 * values[j] / max)
  words.push(word)
  if (words.length % 50000 === 0) console.log(words.length, 'formes')
  if (words.length === limit) break
}
stream.destroy()
gzip.destroy()
if (words.length !== limit) throw Error('Fichier fastText incomplet')
writeFileSync(file + '.tmp', Buffer.concat([data, Buffer.from(words.join('\n'))]))
renameSync(file + '.tmp', file)
