import { io } from 'socket.io-client'

function getToken() {
  let token = localStorage.getItem('pedetix.identity')
  if (!token) {
    token = [...crypto.getRandomValues(new Uint8Array(24))].map(x => x.toString(16).padStart(2,'0')).join('')
    localStorage.setItem('pedetix.identity', token)
  }
  return token
}
export const socket = io({ autoConnect: false, auth: { token: getToken() } })
export async function call(event, args = null) {
  if (!socket.connected) throw Error('Connexion interrompue. Reconnexion en cours…')
  let result
  try {
    result = await socket.timeout(event === 'start' ? 55000 : 8000).emitWithAck(event, args)
  } catch {
    throw Error('Le serveur ne répond pas. Réessaie.')
  }
  if (!result.ok) throw Error(result.error)
  return result
}
export function time(ms) {
  if (ms == null) return '—'
  const seconds = Math.max(0, Math.floor(ms / 1000))
  const pad = n => String(n).padStart(2,'0')
  return (seconds >= 3600 ? pad(Math.floor(seconds / 3600)) + ':' : '') +
    pad(Math.floor(seconds / 60) % 60) + ':' + pad(seconds % 60)
}
export const place = rank => rank === 1 ? '1er' : rank + 'e'
export const url = id => 'https://fr.wikipedia.org/?curid=' + id
export const getCode = () => location.pathname.match(/^\/salon\/([a-z0-9]{6})\/?$/i)?.[1].toUpperCase() || ''
export const route = code => history.replaceState(null,'', code ? '/salon/' + code : '/')

let audio
export function unlock() {
  if (!window.AudioContext) return
  audio ??= new AudioContext()
  if (audio.state === 'suspended') audio.resume()
}
export function sound(kind) {
  if (!audio || localStorage.getItem('sound') === 'off') return
  const notes = { win: [523,659,784,1047,1319], hit: [659,880], join: [523,784], start: [392,524,784] }
  notes[kind].forEach((hz,i) => {
    const osc = audio.createOscillator(), gain = audio.createGain()
    const begin = audio.currentTime + i * (kind === 'hit' ? 0.045 : 0.1)
    osc.type = 'sine'
    osc.frequency.value = hz
    gain.gain.setValueAtTime(0.001,begin)
    gain.gain.exponentialRampToValueAtTime(0.065,begin + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.001,begin + 0.26)
    osc.connect(gain).connect(audio.destination)
    osc.start(begin)
    osc.stop(begin + 0.27)
  })
}
export async function copy(value, notify) {
  try {
    if (navigator.clipboard) await navigator.clipboard.writeText(value)
    else {
      const field = document.createElement('textarea')
      document.body.append(field)
      field.value = value
      field.select()
      const success = document.execCommand('copy')
      field.remove()
      if (!success) throw Error()
    }
    notify(value.length === 6 ? 'Code copié' : 'Lien copié')
  } catch {
    window.prompt('Copie avec ⌘ C ou Ctrl C',value)
  }
}
