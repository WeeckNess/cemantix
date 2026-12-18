import React, { useState, useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { ChartNoAxesColumn, Volume2, VolumeX, Sun, Moon, CircleHelp, LogOut, X, BookOpen, Crown, Copy, Check } from 'lucide-react'
import '@fontsource-variable/space-grotesk'
import '@fontsource-variable/jetbrains-mono'
import './style.css'
import { call, socket, getCode, route, sound, unlock, copy } from './utils'
import { Home, Lobby, Rules, Stats, Credits } from './Screens'
import { Game } from './Game'

function Dialog({ title, children, close }) {
  const ref = useRef()
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return <dialog ref={ref} aria-label={title} onCancel={close} onClick={e => {
    if (e.target === e.currentTarget) close()
  }}>
    <section>
      <div className="dialogHead"><h2>{title}</h2><button className="icon" aria-label="Fermer" onClick={close}><X/></button></div>
      {children}
    </section>
  </dialog>
}

const titles = { rules: 'Comment jouer', stats: 'Mes statistiques', credits: 'Crédits', leave: 'Quitter le salon ?', stop: 'Arrêter la manche ?' }

function App() {
  const [connected,setConnected] = useState(false)
  const [ready,setReady] = useState(false)
  const [light,setLight] = useState(localStorage.getItem('theme') === 'light')
  const [muted,setMuted] = useState(localStorage.getItem('sound') === 'off')
  const [name,setName] = useState('')
  const [room,setRoom] = useState(null)
  const [board,setBoard] = useState(null)
  const [dialog,open] = useState('')
  const [toast,setToast] = useState('')
  const timer = useRef(null)
  const current = useRef(null)
  const notify = (message, duration = 2600) => {
    clearTimeout(timer.current)
    setToast(message)
    timer.current = setTimeout(() => setToast(''), duration)
  }
  useEffect(() => {
    document.documentElement.dataset.theme = light ? 'light' : 'dark'
    localStorage.setItem('theme',light ? 'light' : 'dark')
  }, [light])
  useEffect(() => {
    function left() {
      route('')
      current.current = null
      setRoom(null)
      setBoard(null)
      open('')
    }
    socket.on('connect', async () => {
      try {
        const profile = await call('sync',getCode())
        setName(profile.name)
        if (!profile.resumed && current.current) left()
        setReady(true)
        setConnected(true)
      } catch (e) { notify(e.message) }
    })
    socket.on('disconnect',() => setConnected(false))
    socket.on('left',left)
    socket.on('room',next => {
      if (current.current && next.number !== current.current.number) { sound('start'); setToast('') }
      if (next.vote && next.vote.id !== current.current?.vote?.id) sound('join')
      if (next.phase !== current.current?.phase) {
        open(value => value === 'stop' ? '' : value)
      }
      current.current = next
      if (getCode() !== next.code) route(next.code)
      setRoom({ ...next, offset: next.serverTime - Date.now() })
    })
    socket.on('board',setBoard)
    socket.on('notice',text => notify(text,5000))
    socket.connect()
    document.addEventListener('pointerdown',unlock,{ once: true })
    document.addEventListener('keydown',unlock,{ once: true })
    return () => { socket.removeAllListeners(); socket.disconnect() }
  }, [])

  async function act(event, data) {
    try {
      const result = await call(event,data)
      if (event === 'enter') {
        setName(result.name)
        sound('join')
      }
      return result
    } catch (e) {
      notify(e.message)
    }
  }
  const inGame = room && room.phase !== 'lobby'
  const isHost = room?.host === room?.me
  const close = () => open('')
  const actions = { room, isHost, act, open, notify, connected }
  return <div className={inGame ? 'app playing' : 'app'}>
    <header>
      <div className="brand"><img src="/cat.svg" alt="" />PédéTix</div>
      {room && <button className="roomTag" onClick={() => copy(room.code,notify)} title="Copier le code du salon">
        <span>Salon</span> {room.code} <Copy size={14}/>
      </button>}
      <nav>
        <button onClick={() => open('rules')}><CircleHelp/>Règles</button>
        <button onClick={() => open('stats')}><ChartNoAxesColumn/>Statistiques</button>
        <span className="divider"/>
        <button className="icon" title={muted ? 'Activer le son' : 'Couper le son'} onClick={() => {
          localStorage.setItem('sound',muted ? 'on' : 'off')
          setMuted(!muted)
          if (muted) sound('join')
        }}>{muted ? <VolumeX/> : <Volume2/>}</button>
        <button className="icon" title={light ? 'Thème sombre' : 'Thème clair'} onClick={() => setLight(!light)}>{light ? <Moon/> : <Sun/>}</button>
        {room && <><span className="divider"/><button className="icon quit" title="Quitter le salon" onClick={() => open('leave')}><LogOut/></button></>}
      </nav>
    </header>
    {toast && <div className="toast" role="status">{toast}</div>}
    {!ready ? <main className="center">Connexion au serveur…</main> :
      !room ? <Home {...actions} initialName={name}/> :
      !inGame ? <Lobby {...actions}/> :
      board ? <Game key={room.code + room.number} {...actions} board={board}/> : <main className="center">Chargement…</main>}
    <footer>
      <span className="connection"><i className={connected ? 'online' : ''}/>{connected ? 'Connecté' : 'Reconnexion…'}</span>
      {room && isHost && <span className="role"><Crown size={15}/> Hôte du salon</span>}
      <button onClick={() => open('credits')}><BookOpen size={15}/> Wikipédia FR <span>·</span> Crédits</button>
    </footer>
    {dialog && <Dialog title={titles[dialog]} close={close}>
      {dialog === 'rules' && <Rules/>}
      {dialog === 'stats' && <Stats/>}
      {dialog === 'credits' && <Credits/>}
      {['stop','leave'].includes(dialog) && <>
        <p>{dialog === 'stop' ? 'Le titre sera révélé à tout le salon. Les points déjà gagnés seront conservés.' :
          isHost && room.players.length > 1 ? 'Un autre joueur deviendra hôte. Tu pourras revenir avec le code du salon.' :
          'Tu pourras revenir avec le code du salon.'}</p>
        <div className="confirm">
          <button className="secondary" onClick={close}>Annuler</button>
          <button className="primary" onClick={() => { act(dialog,room.number); close() }}>
            <Check size={18}/>{dialog === 'stop' ? 'Arrêter la manche' : 'Quitter'}
          </button>
        </div>
      </>}
    </Dialog>}
  </div>
}

createRoot(document.getElementById('root')).render(<App/>)
