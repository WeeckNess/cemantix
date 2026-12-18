import React, { useEffect, useState, useRef } from 'react'
import { UserRound, Dices, Plus, Hash, ArrowRight, Link2, Copy, Crown, Play, UsersRound, ExternalLink, Trophy, Clock, Target, CheckCheck, LoaderCircle } from 'lucide-react'
import { Detective } from './Art'
import { getCode, call, copy, time, place, url, route } from './utils'

export function Home({ initialName, act, connected, notify }) {
  const [name,setName] = useState(initialName)
  const [code,setCode] = useState(getCode)
  const [invite,setInvite] = useState(!!getCode())
  const [busy,setBusy] = useState(false)
  const pseudo = useRef()
  const key = useRef()
  const roll = () => {
    const animals = ['Panda','Chat','Koala','Lynx','Capybara','Gecko','Poulpe','Renard','Hibou','Toucan','Castor']
    setName(animals[Math.floor(Math.random() * animals.length)] + Math.floor(100 + Math.random()*900))
    pseudo.current.focus()
  }
  async function enter(join) {
    if (!name.trim()) { notify('Choisis un pseudo pour jouer.'); return pseudo.current.focus() }
    if (join && code.length !== 6) { notify('Entre les 6 caractères du salon.'); return key.current.focus() }
    setBusy(true)
    await act('enter', { name, code: join ? code : '' })
    setBusy(false)
  }
  function submit(e) {
    e.preventDefault()
    const active = document.activeElement
    const join = active === key.current || (active === pseudo.current ? !!code : e.nativeEvent.submitter?.value === 'join')
    enter(invite || join)
  }
  return <main className="center home">
    <div className="homeContent">
      <Detective/>
      <h1>{invite ? <>Rejoins le <em>salon</em></> : <>Trouve le titre <em>caché</em></>}<span className="cursor"/></h1>
      <p className="subtitle">Dévoile l’article Wikipédia mot par mot, avant tes amis.</p>
      <form className="joinForm" onSubmit={submit}>
        <label className="textbox">
          <UserRound/>
          <input ref={pseudo} aria-label="Ton pseudo" value={name} onChange={e => setName(e.target.value)}
            maxLength={18} placeholder="Ton pseudo" autoComplete="off" spellCheck={false}/>
          <button className="icon" type="button" onClick={roll} title="Pseudo aléatoire"><Dices/></button>
        </label>
        {!invite && <>
          <button type="submit" value="create" className="primary create" disabled={busy || !connected}><Plus/>Créer un salon</button>
          <div className="or">ou</div>
        </>}
        <div className="joinRow">
          <label className="textbox"><Hash/>
            <input ref={key} aria-label="Code du salon" placeholder="Code du salon" value={code}
              maxLength={6} onChange={e => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,''))}
              spellCheck={false} autoComplete="off"/>
          </label>
          <button type="submit" value="join" className={invite ? 'primary' : 'secondary'} disabled={busy || !connected}>Rejoindre<ArrowRight/></button>
        </div>
        {invite && <button type="button" className="quiet" onClick={() => { setInvite(false); setCode(''); route('') }}>Retour à l’accueil</button>}
      </form>
    </div>
  </main>
}

export function StartButton({ room, act, isHost, connected }) {
  if (!isHost) return <p className="waiting">{room.loading ? 'Tirage de l’article…' : 'En attente du lancement par l’hôte…'}</p>
  return <button className="primary start" onClick={() => act('start')} disabled={room.loading || !connected}>
    {room.loading ? <><LoaderCircle className="spin"/>Tirage de l’article…</> : <><Play fill="currentColor"/>{room.number ? 'Manche suivante' : 'Lancer la partie'}</>}
  </button>
}

export function Lobby(props) {
  const { room, notify } = props
  return <main className="center lobby">
    <div>
      <div className="eyebrow"><UsersRound size={17}/>Salon privé</div>
      <h1>En piste<em> !</em></h1>
      <p className="subtitle">Partage le code ou le lien du salon avec tes amis.</p>
      <div className="inviteRow">
        <button className="code" onClick={() => copy(room.code,notify)}>{room.code}<Copy/></button>
        <button className="secondary" onClick={() => copy(room.invite || location.href,notify)}><Link2/> Copier le lien</button>
      </div>
      <div className="roster">
        <div className="rowLabel">Joueurs<span>{room.players.length} / 12</span></div>
        {room.players.map(p => <div className="rosterItem" key={p.id}>
          <i className={p.online ? 'online' : ''}/><strong>{p.name}</strong>
          {room.me === p.id && <small>(toi)</small>}
          {room.host === p.id && <Crown size={18}/>}
        </div>)}
      </div>
      <StartButton {...props}/>
    </div>
  </main>
}
export function Rules() {
  return <div className="rules">
    <h3>Découvre tous les mots du titre</h3>
    <p>Vous jouez sur la même introduction de Wikipédia, tirée au hasard. Les découvertes sont privées. Le premier à compléter le titre gagne la manche.</p>
    <h3>Un mot à la fois</h3>
    <p>Les accents et les majuscules ne comptent pas. Les accords et conjugaisons sont acceptés. Essaie aussi les noms propres et les nombres. Pour « États-Unis », propose « États » puis « Unis ».</p>
    <p>Les indices et exposants sont des mots séparés. Pour « XX<sup>e</sup> », propose « XX » puis « e ». Pour « CO<sub>2</sub> », propose « CO » puis « 2 ».</p>
    <p>Un mot refusé ne coûte aucun essai. Utilise ↑ pour le corriger ou parcourir tes saisies, puis ↓ pour retrouver ton brouillon.</p>
    <h3>Lis les indices</h3>
    <p>Clique sur un masque pour connaître sa longueur. Une proposition proche s’y affiche en gras. Plus elle est épaisse, plus elle est proche. Survole-la pour voir son score. Seul le meilleur indice reste.</p>
    <p>Une découverte s’allume en <b>vert</b>. Clique sur une proposition dans l’historique pour la revoir. Toutes les occurrences révélées comptent.</p>
    <p>🟩 compte les correspondances dans le texte et le titre, variantes comprises. 🟨 compte les indices ajoutés ou améliorés par cet essai. Ces chiffres restent dans ton historique.</p>
    <h3>Vote avec le salon</h3>
    <p>Après 20 minutes, chacun peut lancer un vote pour obtenir un indice ou passer l’article. Il dure 30 secondes et demande la majorité absolue des joueurs connectés qui cherchent encore. Ne pas voter revient à voter non. Après un refus, le même vote est bloqué 2 minutes.</p>
    <p>L’indice donne une catégorie et la description courte de la page, une seule fois par manche. Passer l’article révèle son titre et lance la manche suivante. Les points déjà gagnés sont conservés.</p>
    <h3>Ajuste la lecture</h3>
    <p>Utilise − et + pour modifier le zoom. Clique sur le pourcentage pour voir tout l’article. Fais glisser les séparateurs pour changer la largeur des colonnes. Un double-clic rétablit leur largeur initiale.</p>
    <h3>Classement</h3>
    <p>Le chrono est commun, même si tu arrives plus tard. Il n’y a pas de limite de temps. L’hôte peut arrêter la manche pour tout le monde. Le premier marque 12 points, le deuxième 11 et ainsi de suite. Aucun point sans le titre complet.</p>
  </div>
}
export function Stats() {
  const [stats,set] = useState()
  useEffect(() => { call('stats').then(set).catch(e => set({ error: e.message })) }, [])
  if (!stats || stats.error) return <p>{stats?.error || 'Chargement…'}</p>
  return <>
    <div className="stats">
      <span><Trophy/>Victoires<strong>{stats.wins}</strong></span>
      <span><CheckCheck/>Résolues<strong>{stats.solved}/{stats.rounds}</strong></span>
      <span><Target/>Record<strong>{time(stats.best)}</strong></span>
      <span><Clock/>Moyenne<strong>{time(stats.average)}</strong></span>
    </div>
    <h3>Dernières manches</h3>
    {!stats.recent.length && <p>Tes résultats apparaîtront ici après ta première manche.</p>}
    {stats.recent.map((r,i) => <a key={i} href={url(r.pageid)} target="_blank" rel="noreferrer" className="result">
      <span>{r.title}<ExternalLink size={13}/><small>{new Date(r.played).toLocaleDateString('fr-FR')} · {r.guesses} essai{r.guesses > 1 ? 's' : ''}</small></span>
      {r.rank ? place(r.rank) + ' · ' + time(r.elapsed) : 'Non résolu'}
    </a>)}
  </>
}
export function Credits() {
  return <>
    <p>Introductions de <a href="https://fr.wikipedia.org/" target="_blank" rel="noreferrer">Wikipédia en français</a> et de ses contributeurs, sous licence <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a>. Extraits nettoyés et masqués. Chaque article est accessible en fin de manche.</p>
    <p>Formes fléchies issues du lexique <a href="https://github.com/Poyoman39/node-lefff" target="_blank" rel="noreferrer">Lefff</a> de Benoît Sagot.</p>
    <p>Les mots absents de l’article, du Lefff et de la <a href="https://github.com/words/an-array-of-french-words" target="_blank" rel="noreferrer">liste de mots français</a> sont vérifiés sur le <a href="https://fr.wiktionary.org/" target="_blank" rel="noreferrer">Wiktionnaire</a>. Le serveur transmet uniquement le mot et ses variantes de casse.</p>
    <p>Similarité calculée sur ce serveur avec les vecteurs français <a href="https://fasttext.cc/docs/en/crawl-vectors.html" target="_blank" rel="noreferrer">fastText</a> de Grave et al. (2018), abrégés et quantifiés, sous licence <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noreferrer">CC BY-SA 3.0</a>.</p>
  </>
}
