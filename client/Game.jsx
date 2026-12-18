import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Clock3, Trophy, Crown, History, BookOpen, CornerDownLeft, Flag, Square, Link2, ExternalLink, Sparkles, Check, Keyboard } from 'lucide-react'
import { sound, time, place, copy, url } from './utils'
import { StartButton } from './Screens'
import { VoteButtons, VoteBanner, Clue } from './Votes'
import { usePanels, PanelButtons, Divider, useZoomControl } from './ReadingTools'

function Timer({ start, end, offset }) {
  const [now,set] = useState(Date.now())
  useEffect(() => {
    if (end) return
    const id = setInterval(() => set(Date.now()), 250)
    return () => clearInterval(id)
  }, [end])
  return <span className="timer"><Clock3 size={17}/>{time((end || now + offset) - start)}</span>
}

function alignTip(event) {
  const button = event.currentTarget
  const box = button.getBoundingClientRect()
  button.style.setProperty('--pos-x', (box.left + box.width/2) + 'px')
  button.style.setProperty('--pos-y', (box.top - 6) + 'px')
}

function Words({ list, selected, pick, flash, focus }) {
  function token(t) {
    if (typeof t === 'string') return t
    if (t.value) return <span key={t.id} data-word={t.id} className={flash?.ids.includes(t.id) ? 'visibleWord flash' : 'visibleWord'}>{t.value}</span>
    const picked = selected === t.id
    const ratio = t.hint && Math.min(1, t.n / [...t.hint.word].length)
    const weight = t.hint && Math.min(800, 200 + (t.hint.score - 43) * 15)
    const length = t.n + (t.n === 1 ? ' caractère' : ' caractères')
    const score = t.hint ? 'Proximité ' + t.hint.score + ' %' : ''
    return <button key={t.id} className={'mask' + (picked ? ' selected' : '') + (t.hint ? ' clue' : '') + (flash?.key === t.hint?.word && t.hint ? ' pulse' : '')}
      style={{width: t.n + 'ch'}} aria-label={t.hint ? t.hint.word + ', ' + score : 'Mot masqué'}
      data-label={picked ? length : score} aria-pressed={picked}
      onMouseEnter={alignTip} onFocus={alignTip}
      onClick={e => { alignTip(e); pick(picked ? null : t.id); focus() }}>
      {t.hint && <span style={{ fontWeight: weight, fontSize: Math.max(.68,ratio) + 'em', transform: 'scaleX(' + Math.min(1,ratio/.68) + ')' }}>{t.hint.word}</span>}
    </button>
  }
  // Une formule telle que H₂O ne doit pas se casser en fin de ligne.
  const pieces = []
  for (let i=0; i<list.length; i++) {
    const first = list[i]
    if (typeof first === 'string') { pieces.push(first); continue }
    const group = [first]
    while (i+1 < list.length && typeof list[i+1] !== 'string') group.push(list[++i])
    if (group.length === 1 && !first.script) pieces.push(token(first))
    else pieces.push(<span key={first.id} className="formula">{group.map(t => {
      if (!t.script) return token(t)
      const Script = t.script === 'sup' ? 'sup' : 'sub'
      return <Script key={t.id}>{token(t)}</Script>
    })}</span>)
  }
  return pieces
}

const looseFrench = new Intl.Collator('fr', { sensitivity: 'base' })
function Recap({ item, board }) {
  // Montrer les deux graphies lorsque le texte contient par exemple « a » et « à ».
  const label = useMemo(() => {
    const forms = new Set()
    for (const token of [...board.title,...board.body]) {
      if (token.value && looseFrench.compare(token.value,item.word) === 0) forms.add(token.value.toLowerCase())
    }
    return forms.size > 1 ? [...forms].sort().join(' / ') : item.word
  }, [board,item])
  return <><span className="recapWord" title={label}>{label}</span><Counts item={item}/></>
}

function Counts({ item }) {
  const count = item.hits.length
  const near = item.near ?? 0
  return <span className="counts">
    <span className={count ? undefined : 'zero'} title="Occurrences trouvées, titre compris" aria-label={count + ' correspondances'}><span aria-hidden="true">🟩</span>{count}</span>
    <span className={near ? undefined : 'zero'} title="Indices ajoutés ou améliorés" aria-label={near + ' approximations'}><span aria-hidden="true">🟨</span>{near}</span>
  </span>
}

function Scores({ room, hidden }) {
  const [general,set] = useState(false)
  const players = general ? [...room.players].sort((a,b) => b.points - a.points || b.wins - a.wins) : room.players
  return <aside className="scores" hidden={hidden}>
    <h3><Trophy/>Classement<span>{room.players.length}</span></h3>
    <div className="tabs">
      <button aria-pressed={!general} onClick={() => set(false)}>Manche</button>
      <button aria-pressed={general} onClick={() => set(true)}>Général</button>
    </div>
    <div className="scroll">
      {players.map((p,index) => {
        const percent = Math.floor(p.bodyHits / room.total * 100)
        return <div key={p.id} className={'player' + (room.me === p.id ? ' me' : '')}>
          <div className="playerTop">
            <span className="position">{!general && p.rank === 1 ? <Crown size={16}/> : index + 1}</span>
            <strong title={p.name}>{p.name}</strong>
            {!p.online && <i title="Hors ligne"/>}
            <span>{general ? p.points + ' pts' : p.rank ? time(p.finishedAt - room.start) : percent + ' %'}</span>
          </div>
          {general ? <small>{p.wins} victoire{p.wins > 1 ? 's' : ''}</small> : <>
            <div className="progress"><div style={{ width: percent + '%' }}/></div>
            <div className="detail"><span>{p.tries} essai{p.tries > 1 ? 's' : ''}</span><span>{p.bodyHits} mot{p.bodyHits > 1 ? 's' : ''}{!!p.rank && ' · ' + percent + ' %'}</span></div>
            <div className="detail"><span>Titre {p.titleHits}/{room.titleCount}</span>{!!p.rank && <b><Check size={12}/>{place(p.rank)}</b>}</div>
          </>}
        </div>
      })}
    </div>
  </aside>
}

function Confetti() {
  return <div className="confetti" aria-hidden="true">
    {Array.from({ length: 46 },(_,i) => <i key={i} style={{
      left: (i * 37 % 100) + '%', animationDelay: (i * 71 % 500) + 'ms',
      background: ['var(--gold)','var(--green)','#ee826c','#85b6ef'][i % 4]
    }}/>)}
  </div>
}

export function Game(props) {
  const { board, room, act, open, isHost, notify, connected } = props
  const layout = usePanels()
  const [recap,setRecap] = useState(null)
  const [checking,setChecking] = useState(false)
  const [selected,pick] = useState(null)
  const [flash,setFlash] = useState(null)
  const [celebrate,setCelebrate] = useState(false)
  const input = useRef()
  const article = useRef()
  const zoomControl = useZoomControl(article,board.pageid)
  const history = useRef()
  const highlightTimer = useRef()
  const pickTimer = useRef()
  const pending = useRef(false)
  const attempts = useRef(null)
  if (attempts.current === null) attempts.current = board.history.map(item => item.word)
  const position = useRef(attempts.current.length)
  const draft = useRef('')
  function recall(e) {
    if (e.isComposing || e.altKey || e.ctrlKey || e.metaKey || !['ArrowUp','ArrowDown'].includes(e.key)) return
    const list = attempts.current
    if (!list.length) return
    e.preventDefault()
    const field = e.currentTarget
    if (position.current === list.length) draft.current = field.value
    const next = position.current + (e.key === 'ArrowUp' ? -1 : 1)
    position.current = Math.max(0,Math.min(next,list.length))
    field.value = list[position.current] ?? draft.current
    field.setSelectionRange(field.value.length,field.value.length)
  }
  const me = room.players.find(p => p.id === room.me)
  const ended = room.phase === 'ended'
  const focus = () => input.current?.focus({ preventScroll: true })
  useEffect(() => {
    if (selected === null) return
    pickTimer.current = setTimeout(() => pick(null),2500)
    return () => clearTimeout(pickTimer.current)
  }, [selected])
  useEffect(() => {
    const key = e => {
      if (e.key === 'Escape') pick(null)
      if (!document.querySelector('dialog[open]') && e.key.length === 1 && !e.altKey && !e.ctrlKey && !e.metaKey) focus()
    }
    document.addEventListener('keydown',key)
    return () => {
      clearTimeout(highlightTimer.current)
      document.removeEventListener('keydown',key)
    }
  },[])
  useEffect(() => {
    if (!celebrate) return
    const timeout = setTimeout(() => setCelebrate(false), 2500)
    return () => clearTimeout(timeout)
  }, [celebrate])
  useEffect(() => {
    if (!flash?.ids.length || !article.current) return
    const container = article.current
    const elements = flash.ids.map(id => container.querySelector('[data-word="' + id + '"]')).filter(Boolean)
    const box = container.getBoundingClientRect()
    if (elements.some(el => el.getBoundingClientRect().top > box.top && el.getBoundingClientRect().bottom < box.bottom)) return
    elements[0]?.scrollIntoView({ block: 'center' })
  },[flash])
  function replay(item) {
    pick(null)
    focus()
    clearTimeout(highlightTimer.current)
    setRecap(item)
    setFlash({ ids: item.hits, key: item.word })
    highlightTimer.current = setTimeout(() => setFlash(null),2400)
  }
  async function submit(e) {
    e.preventDefault()
    const word = input.current.value.trim()
    if (!word || pending.current || !connected) return
    pending.current = true
    attempts.current.push(word)
    position.current = attempts.current.length
    draft.current = ''
    input.current.value = ''
    focus()
    notify('')
    const waiting = setTimeout(() => setChecking(true), 180)
    const result = await act('guess', { word, number: room.number })
    clearTimeout(waiting)
    pending.current = false
    setChecking(false)
    if (!result || !article.current) return
    const item = result.duplicate ? board.history[result.index] : result.item
    if (result.duplicate) notify('Mot déjà tapé')
    else if (result.rank) {
      sound('win')
      setCelebrate(true)
      article.current.scrollTop = 0
    } else if (result.revealed) sound('hit')
    if (history.current) history.current.scrollTop = 0
    if (item) replay(item)
  }
  const common = { selected, pick, flash, focus }
  return <main className="game">
    {celebrate && <Confetti/>}
    {room.vote && <VoteBanner key={room.vote.id} room={room} act={act} focus={focus} connected={connected}/>}
    <div className="gameBar">
      <span className="round"><Flag size={17}/>{ended ? 'Fin de la manche' : 'Manche'} {room.number}</span>
      <Timer start={room.start} end={me.finishedAt || room.end} offset={room.offset}/>
      <div className="gameActions">
        <PanelButtons layout={layout}/>
        {!ended && !me.rank && <VoteButtons room={room} act={act} focus={focus} connected={connected}/>}
        <button onClick={() => copy(room.invite || location.href,notify)}><Link2/>Inviter</button>
        {isHost && !ended && <button className="stop" onClick={() => open('stop')}><Square/>Arrêter la manche</button>}
      </div>
    </div>
    <div className="columns" ref={layout.grid} style={layout.style}>
      <aside className="history" hidden={!layout.left}>
        <h3><History/>Historique<span>{board.history.length}</span></h3>
        <div className="scroll" ref={history}>
          {!board.history.length && <div className="empty"><Keyboard size={24}/><p>Tes propositions<br/>apparaîtront ici.</p></div>}
          {board.history.map((item,i) => <button key={i} className={flash?.key === item.word ? 'current' : ''} onClick={() => replay(item)}>
            <span className="number">{i+1}</span><span className="term" title={item.word}>{item.word}</span><Counts item={item}/>
          </button>).reverse()}
        </div>
      </aside>
      <section className="reading">
        {!!layout.left && <Divider side="left" layout={layout}/>}
        {!!layout.right && <Divider side="right" layout={layout}/>}
        <div className="articleInfo">
          <span><BookOpen size={16}/>{me.bodyHits} / {room.total} mots</span>
          {zoomControl}
          <span>Titre {me.titleHits} / {room.titleCount}</span>
        </div>
        {room.clue && <Clue list={room.clue}/>}
        <article ref={article} onScroll={() => pick(null)}>
          <h2><Words list={board.title} {...common}/></h2>
          <div className="text"><Words list={board.body} {...common}/></div>
        </article>
        {ended || me.rank ? <div className="finish">
          <div>
            <strong>{me.rank ? <><Sparkles size={19}/> Titre trouvé · {place(me.rank)} en {time(me.finishedAt-room.start)}</> : 'Manche terminée'}</strong>
            <a href={url(board.pageid)} target="_blank" rel="noreferrer">Lire sur Wikipédia <ExternalLink size={14}/></a>
          </div>
          {ended ? <StartButton {...props}/> : <small>Les autres jouent encore…</small>}
        </div> : <form className="guess" onSubmit={submit}>
          <div className="textbox">
            <span className="prompt">›</span>
            <input ref={input} onKeyDown={recall} onChange={() => { position.current = attempts.current.length }}
              aria-label="Proposer un mot" autoFocus autoComplete="off" maxLength={255} placeholder="Proposer un mot…" spellCheck={false}/>
            <div className="recap" aria-live="polite">
              {checking ? 'Vérification…' : recap && <Recap item={recap} board={board}/>}
            </div>
            <button type="submit" className="primary" aria-label="Valider" disabled={!connected || checking}><CornerDownLeft size={21}/></button>
          </div>
        </form>}
      </section>
      <Scores room={room} hidden={!layout.right}/>
    </div>
  </main>
}
