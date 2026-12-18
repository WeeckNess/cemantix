import { networkInterfaces } from 'node:os'
import { createServer } from 'node:http'
import { mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import express from 'express'
import { Server } from 'socket.io'
import { gameService } from './service.js'
import { openStore } from './store.js'
import { wikiPool } from './wiki.js'
import { listener, printLinks, reportOccupied } from '../scripts/instance.js'

export function start({ host = '127.0.0.1', port = 3000, file = 'data/game.sqlite', pool = wikiPool(), validate, voting } = {}) {
  mkdirSync('data', { recursive: true })
  const store = openStore(file)
  const app = express()
  app.use(express.static('dist'))
  app.get('/salon/:code', (_, res) => res.sendFile('dist/index.html', { root: process.cwd() }))
  const server = createServer(app)
  const io = new Server(server, { maxHttpBufferSize: 4096 })
  const localAddress = host === '0.0.0.0' && Object.entries(networkInterfaces())
    .filter(([name]) => /^en\d+$/.test(name))
    .flatMap(([, addresses]) => addresses)
    .find(net => net.family === 'IPv4' && !net.internal)
  const inviteOrigin = localAddress ? 'http://' + localAddress.address + ':' + port : ''
  gameService(io, store, pool, inviteOrigin, validate, voting)
  server.listen(port, host)
  return { server, close: () => new Promise(resolve => io.close(() => { store.close(); resolve() })) }
}

export function serve(port, lan) {
  const host = lan ? '0.0.0.0' : '127.0.0.1'
  const { server, close } = start({ port, host })
  process.once('SIGTERM', close)
  process.once('SIGINT', close)
  server.once('listening', () => printLinks(server.address().port, lan))
  // Deux lancements simultanés peuvent avoir tous les deux passé le contrôle initial.
  server.once('error', error => {
    if (error.code !== 'EADDRINUSE') throw error
    reportOccupied(port, lan, listener(port))
    close()
  })
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  serve(Number(process.env.PORT || 3000), process.argv.includes('--lan'))
}
