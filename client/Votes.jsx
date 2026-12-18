import React, { useEffect, useState } from 'react'
import { Lightbulb, SkipForward, ThumbsUp, ThumbsDown } from 'lucide-react'
import { time } from './utils'

function useNow(offset) {
  const [now,set] = useState(Date.now())
  useEffect(() => {
    const id = setInterval(() => set(Date.now()),250)
    return () => clearInterval(id)
  },[])
  return now + offset
}

export function VoteButtons({ room, act, focus, connected }) {
  const now = useNow(room.offset)
  function button(kind, label, Icon) {
    const from = room.voteFrom[kind]
    // Avant l'ouverture, rien à afficher. Après un refus, montrer l'attente.
    if (from === null || (now < from && !room.voteFrom.retried[kind])) return null
    const wait = Math.max(0,from - now)
    return <button disabled={!!room.vote || wait > 0 || !connected}
      title={wait ? 'Vote refusé. Nouveau vote possible dans ' + time(wait) : 'Lancer un vote'}
      onClick={() => { act('callVote',{ kind, number: room.number }); focus() }}>
      <Icon/>{label}{wait > 0 && ' ' + time(wait)}
    </button>
  }
  return <>{button('hint','Indice',Lightbulb)}{button('skip','Passer',SkipForward)}</>
}

export function VoteBanner({ room, act, focus, connected }) {
  const { vote } = room
  const now = useNow(room.offset)
  const [sent,setSent] = useState(false)
  async function cast(yes) {
    setSent(true)
    focus()
    if (!await act('vote',{ id: vote.id, yes })) setSent(false)
  }
  const Icon = vote.kind === 'hint' ? Lightbulb : SkipForward
  return <section className="vote" aria-label="Vote en cours">
    <Icon className="voteIcon"/>
    <div className="voteText" role="status">
      <strong>{vote.kind === 'hint' ? 'Obtenir un indice ?' : 'Passer cet article ?'}</strong>
      <small>Vote lancé par {vote.by} · {vote.need} oui requis sur {vote.size}</small>
    </div>
    <span className="voteTime">{Math.max(0,Math.ceil((vote.end - now) / 1000))} s</span>
    {vote.canVote && !sent ? <>
      <button className="yes" disabled={!connected} onClick={() => cast(true)}><ThumbsUp/>Oui<b>{vote.yes}</b></button>
      <button className="no" disabled={!connected} onClick={() => cast(false)}><ThumbsDown/>Non<b>{vote.no}</b></button>
    </> : <>
      <span className="yes"><ThumbsUp/>Oui<b>{vote.yes}</b></span>
      <span className="no"><ThumbsDown/>Non<b>{vote.no}</b></span>
    </>}
  </section>
}

export function Clue({ list }) {
  return <div className="clueBox" role="note" aria-label="Indice">
    <Lightbulb/>
    <div>{list.map((item,i) => <p key={i}><span>{item.label}</span> {item.text}</p>)}</div>
  </div>
}
