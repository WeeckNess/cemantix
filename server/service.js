import { validator } from './dictionary.js'
import { createHash, randomInt, randomUUID } from 'node:crypto'
import { newProgress, privateView, propose, ranking, readGuess, upgradeHistory } from './game.js'
import { fold } from './language.js'

const capacity = 12
function newCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  return Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join('')
}
function lookup(room, uid) {
  return room.players.find(p => p.uid === uid)
}
function endIfDone(room) {
  if (room.phase === 'playing' && room.players.every(p => !p.active || p.progress.rank)) {
    room.phase = 'ended'
    room.end = Date.now()
  }
}

export function gameService(io, store, pool, inviteOrigin = '', validate = validator(), voting = {}) {
  const { delay, duration, cooldown } = { delay: 20 * 60000, duration: 30000, cooldown: 2 * 60000, ...voting }
  // Les votes en cours restent en mémoire. Un redémarrage les annule.
  const ballots = new WeakMap()
  const rooms = new Map()
  const loading = new Set()
  const sockets = room => Array.from(io.sockets.adapter.rooms.get(room.code) || [])
    .map(id => io.sockets.sockets.get(id)).filter(Boolean)
  const connected = (room, player) => sockets(room).some(socket => socket.data.uid === player.uid)
  function findRoom(code) {
    if (!/^[A-Z0-9]{6}$/.test(code)) return
    if (!rooms.has(code)) {
      const saved = store.load(code)
      if (saved) {
        upgradeHistory(saved)
        rooms.set(code, saved)
      }
    }
    return rooms.get(code)
  }

  function closeBallot(room) {
    clearTimeout(ballots.get(room)?.timer)
    ballots.delete(room)
  }
  // Date d'ouverture du prochain vote, ou null s'il n'est plus possible.
  function voteFrom(room, kind) {
    if (room.phase !== 'playing' || (kind === 'hint' && (room.hinted || !room.article.clue))) return null
    return Math.max(room.start + delay, room.retry?.[kind] || 0)
  }
  function ballotView(room, player) {
    const ballot = ballots.get(room)
    if (!ballot) return
    const { id, kind, by, end, voters, yes, no } = ballot
    return {
      id, kind, by, end, size: voters.size, need: majority(ballot), yes: yes.size, no: no.size,
      canVote: voters.has(player.id) && !yes.has(player.id) && !no.has(player.id)
    }
  }
  const majority = ballot => Math.floor(ballot.voters.size / 2) + 1
  const announce = (room, text) => io.to(room.code).emit('notice', text)

  function tally(room, expired = false) {
    const ballot = ballots.get(room)
    if (!ballot) return
    const { kind, voters, yes, no } = ballot
    const need = majority(ballot)
    if (yes.size >= need) {
      closeBallot(room)
      if (kind === 'skip') return skip(room).catch(e => {
        if (e.code || e instanceof TypeError) console.error(e)
        announce(room, e.code ? 'Le serveur a rencontré un problème.' : e.message)
      })
      room.hinted = true
      store.save(room)
      publish(room)
      announce(room, 'Vote accepté, voici un indice')
    } else if (expired || no.size > voters.size - need) {
      closeBallot(room)
      room.retry = { ...room.retry, [kind]: Date.now() + cooldown }
      store.save(room)
      publish(room)
      announce(room, 'Vote rejeté, pas de majorité')
    } else publish(room)
  }
  // Un joueur qui part ou qui trouve le titre ne compte plus dans la majorité.
  function withdraw(room, player) {
    const ballot = ballots.get(room)
    if (!ballot?.voters.delete(player.id)) return
    ballot.yes.delete(player.id)
    ballot.no.delete(player.id)
    tally(room)
  }
  async function skip(room) {
    const title = room.article.title.map(t => typeof t === 'string' ? t : t.value).join('')
    room.phase = 'ended'
    room.end = Date.now()
    store.save(room)
    publish(room, 'all')
    await newRound(room)
    announce(room, 'Article passé. C’était « ' + title + ' »')
  }

  function publish(room, boardFor) {
    if (room.phase !== 'playing') closeBallot(room)
    const players = ranking(room).map(p => ({
      id: p.id, name: p.name, online: connected(room, p), active: p.active,
      points: p.points, wins: p.wins, rank: p.progress.rank,
      finishedAt: p.progress.finishedAt, tries: p.progress.history.length,
      titleHits: p.progress.titleHits, bodyHits: p.progress.bodyHits
    }))
    for (const client of sockets(room)) {
      const p = lookup(room, client.data.uid)
      if (!p?.active) continue
      client.emit('room', {
        code: room.code, me: p.id, host: room.host, players,
        invite: inviteOrigin ? inviteOrigin + '/salon/' + room.code : undefined,
        phase: room.phase, number: room.number, start: room.start, end: room.end,
        total: room.article?.total, titleCount: room.article?.titleCount,
        vote: ballotView(room, p), voteFrom: { hint: voteFrom(room, 'hint'), skip: voteFrom(room, 'skip'), retried: room.retry || {} },
        clue: room.hinted ? room.article?.clue : undefined,
        serverTime: Date.now(), loading: loading.has(room.code)
      })
      if (boardFor === 'all' || boardFor === p.uid) client.emit('board', privateView(room, p))
    }
    if (!sockets(room).length && !loading.has(room.code)) rooms.delete(room.code)
  }

  async function newRound(room) {
    loading.add(room.code)
    publish(room)
    let article
    try {
      article = await pool.draw(room.used)
    } catch {
      throw Error('Wikipédia ne répond pas. Réessaie dans un instant.')
    } finally {
      loading.delete(room.code)
      if (!article) publish(room)
    }
    if (!room.players.some(p => p.active)) return publish(room)
    room.number++
    room.phase = 'playing'
    room.article = article
    room.used.push(article.pageid)
    room.start = Date.now()
    room.end = null
    room.hinted = false
    room.retry = {}
    for (const p of room.players) {
      p.progress = newProgress()
      p.playing = p.active
    }
    store.save(room)
    publish(room, 'all')
  }
  function passHost(room) {
    const next = room.players.find(p => p.active && connected(room,p)) || room.players.find(p => p.active)
    room.host = next?.id
  }
  function watchHost(room) {
    const previous = room.host
    const host = room.players.find(p => p.id === previous)
    if (!host || connected(room,host)) return
    setTimeout(() => {
      if (rooms.get(room.code) !== room || room.host !== previous || connected(room,host)) return
      passHost(room)
      store.save(room)
      publish(room)
    }, 30000).unref()
  }

  io.use((socket, next) => {
    const key = socket.handshake.auth.token
    if (typeof key !== 'string' || !/^[0-9a-f]{48}$/.test(key)) return next(Error('Identité manquante'))
    socket.data.uid = createHash('sha256').update(key).digest('hex')
    next()
  })
  io.on('connection', socket => {
    const uid = socket.data.uid
    function on(event, handler) {
      socket.on(event, async (arg, ack) => {
        if (typeof ack !== 'function') return
        try {
          const result = await handler(arg, socket.data.room)
          ack({ ok: true, ...result })
        } catch (e) {
          if (e.code || e instanceof TypeError) {
            console.error(e)
            ack({ ok: false, error: 'Le serveur a rencontré un problème.' })
          } else ack({ ok: false, error: e.message })
        }
      })
    }
    function subscribe(room) {
      const old = socket.data.room
      if (old && old !== room) {
        socket.leave(old.code)
        publish(old)
        watchHost(old)
      }
      socket.data.room = room
      socket.join(room.code)
      publish(room, uid)
      watchHost(room)
      if (room.phase !== 'playing') pool.prepare()
    }
    function asHost(room) {
      if (!room || lookup(room,uid)?.id !== room.host) throw Error('Seul l’hôte peut le faire.')
    }
    on('sync', code => {
      const room = findRoom(code)
      const active = room && lookup(room,uid)?.active
      if (active) subscribe(room)
      return { name: store.profile(uid)?.name || '', resumed: !!active }
    })
    on('enter', ({ code, name }) => {
      name = typeof name === 'string' ? name.normalize('NFC').trim() : ''
      if (!/^[\p{L}\p{N}_-]{2,18}$/u.test(name)) throw Error('Pseudo de 2 à 18 caractères, lettres, chiffres, _ ou -.')
      let room
      if (!code) {
        do { code = newCode() } while (findRoom(code))
        room = { code, players: [], phase: 'lobby', number: 0, used: [] }
      } else {
        room = findRoom(code)
        if (!room) throw Error('Salon introuvable. Vérifie le code.')
      }
      let player = lookup(room,uid)
      const occupiesSeat = p => p?.active || (room.phase === 'playing' && p?.playing)
      if (!occupiesSeat(player) && room.players.filter(occupiesSeat).length >= capacity) {
        throw Error('Les 12 places du salon sont prises.')
      }
      store.register(uid, name, fold(name))
      if (!player) {
        player = { id: randomUUID(), uid, progress: newProgress(), points: 0, wins: 0 }
        room.players.push(player)
      }
      player.name = name
      player.active = true
      if (room.phase === 'playing') player.playing = true
      room.host ??= player.id
      rooms.set(code, room)
      store.save(room)
      subscribe(room)
      return { code, name }
    })
    on('start', async (_, room) => {
      asHost(room)
      if (loading.has(room.code) || room.phase === 'playing') throw Error('La manche est déjà en cours.')
      await newRound(room)
    })
    on('guess', async ({ word, number }, room) => {
      if (!room || room.phase !== 'playing' || number !== room.number) throw Error('Cette manche est terminée.')
      const p = lookup(room,uid)
      word = readGuess(word)
      if (!p.progress.history.some(t => fold(t.word) === fold(word))) await validate(room.article,word)
      // Le salon a pu changer pendant la requête distante.
      if (!socket.connected || socket.data.room !== room || room.phase !== 'playing' || number !== room.number) throw Error('Cette manche est terminée.')
      if (!p.active || p.progress.rank) throw Error('Tu as déjà terminé cette manche.')
      const result = propose(room.article, p.progress, word)
      if (result.duplicate) return result
      if (p.progress.titleHits === room.article.titleCount) {
        p.progress.finishedAt = Date.now()
        p.progress.rank = room.players.filter(v => v.progress.rank).length + 1
        p.points += capacity + 1 - p.progress.rank
        if (p.progress.rank === 1) p.wins++
        result.rank = p.progress.rank
        endIfDone(room)
      }
      store.save(room)
      publish(room, room.phase === 'ended' ? 'all' : uid)
      result.item = p.progress.history[result.index]
      if (result.rank) withdraw(room, p)
      return result
    })
    on('callVote', ({ kind, number }, room) => {
      if (!room || room.phase !== 'playing' || number !== room.number) throw Error('Cette manche est terminée.')
      if (!['hint', 'skip'].includes(kind)) throw Error('Vote inconnu.')
      const p = lookup(room,uid)
      if (!p.active || p.progress.rank) throw Error('Tu as déjà terminé cette manche.')
      if (ballots.has(room)) throw Error('Un vote est déjà en cours.')
      const from = voteFrom(room, kind)
      if (from === null) throw Error('Aucun autre indice pour cet article.')
      if (Date.now() < from) throw Error('Ce vote n’est pas encore disponible.')
      const voters = room.players.filter(v => v.active && !v.progress.rank && connected(room,v)).map(v => v.id)
      ballots.set(room, {
        id: randomUUID(), kind, by: p.name, end: Date.now() + duration,
        voters: new Set(voters), yes: new Set([p.id]), no: new Set(),
        timer: setTimeout(() => {
          if (rooms.get(room.code) === room) tally(room, true)
        }, duration).unref()
      })
      tally(room)
    })
    on('vote', ({ id, yes }, room) => {
      const ballot = room && ballots.get(room)
      if (!ballot || ballot.id !== id) throw Error('Ce vote est terminé.')
      const p = lookup(room,uid)
      if (!ballot.voters.has(p.id)) throw Error('Tu ne participes pas à ce vote.')
      if (ballot.yes.has(p.id) || ballot.no.has(p.id)) throw Error('Tu as déjà voté.')
      ballot[yes === true ? 'yes' : 'no'].add(p.id)
      tally(room)
    })
    on('stop', (number, room) => {
      asHost(room)
      if (room.phase !== 'playing' || room.number !== number) throw Error('Aucune manche à arrêter.')
      room.phase = 'ended'
      room.end = Date.now()
      store.save(room)
      publish(room, 'all')
    })
    on('leave', (_,room) => {
      if (!room) return
      const p = lookup(room,uid)
      p.active = false
      for (const client of sockets(room).filter(s => s.data.uid === uid)) {
        client.leave(room.code)
        client.data.room = undefined
        client.emit('left')
      }
      if (p.id === room.host) passHost(room)
      endIfDone(room)
      store.save(room)
      publish(room, 'all')
      withdraw(room, p)
    })
    on('stats', () => store.stats(uid))
    socket.on('disconnect', () => {
      const room = socket.data.room
      if (!room) return
      publish(room)
      watchHost(room)
    })
  })
}
