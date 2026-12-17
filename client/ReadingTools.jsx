import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { PanelLeft, PanelRight, Minus, Plus, Maximize } from 'lucide-react'

const clamp = (value,min,max) => Math.max(min,Math.min(value,max))
const defaults = { left:0, right:0, hideLeft:false, hideRight:false }
const storageKey = 'pedetix.layout'
const labels = { left:'l’historique', right:'le classement' }

function storedLayout() {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(storageKey)) }
  } catch {
    return defaults
  }
}

export function usePanels() {
  const [prefs,setPrefs] = useState(storedLayout)
  const [width,setWidth] = useState(window.innerWidth * .94)
  const grid = useRef()
  useEffect(() => {
    localStorage.setItem(storageKey,JSON.stringify(prefs))
  },[prefs])
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(grid.current)
    return () => observer.disconnect()
  },[])
  const limit = Math.floor(Math.min(400, width * .35, (width - 412) / 2))
  const left = prefs.hideLeft ? 0 : clamp(prefs.left || Math.round(width * .18),180,limit)
  const right = prefs.hideRight ? 0 : clamp(prefs.right || Math.round(width * .18),196,limit)
  const resize = (side,px) => setPrefs(old => ({ ...old, [side]: px }))
  const toggle = key => setPrefs(old => ({ ...old, [key]: !old[key] }))
  const style = { gridTemplateColumns: `${left}px minmax(0, 1fr) ${right}px` }
  return { grid, style, left, right, limit, resize, toggle }
}

export function PanelButtons({ layout }) {
  return <div className="panelButtons">
    <button aria-pressed={!!layout.left} title={(layout.left ? 'Masquer ' : 'Afficher ') + labels.left}
      onClick={() => layout.toggle('hideLeft')}><PanelLeft/></button>
    <button aria-pressed={!!layout.right} title={(layout.right ? 'Masquer ' : 'Afficher ') + labels.right}
      onClick={() => layout.toggle('hideRight')}><PanelRight/></button>
  </div>
}

export function Divider({ side, layout }) {
  const drag = useRef()
  const sign = side === 'left' ? 1 : -1
  const min = side === 'left' ? 180 : 196
  const set = value => layout.resize(side,clamp(Math.round(value),min,layout.limit))
  function down(e) {
    if (e.button !== 0) return
    drag.current = { x: e.clientX, size: layout[side] }
    e.currentTarget.setPointerCapture(e.pointerId)
    e.currentTarget.dataset.dragging = 'true'
  }
  function move(e) {
    if (!drag.current) return
    set(drag.current.size + sign * (e.clientX - drag.current.x))
  }
  function end(e) {
    drag.current = null
    delete e.currentTarget.dataset.dragging
  }
  function key(e) {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      set(layout[side] + (e.key === 'ArrowLeft' ? -1 : 1) * sign * (e.shiftKey ? 30 : 10))
    } else if (e.key === 'Home') set(min)
    else if (e.key === 'End') set(layout.limit)
    else if (e.key === 'Enter') layout.resize(side,0)
    else return
    e.preventDefault()
  }
  return <div className={'resize ' + side} role="separator" aria-orientation="vertical" tabIndex={0}
    aria-label={'Largeur de ' + (side === 'left' ? 'l’historique' : 'la colonne de classement')}
    aria-valuemin={min} aria-valuemax={layout.limit} aria-valuenow={layout[side]}
    title="Faire glisser pour redimensionner · Double-clic pour réinitialiser"
    onDoubleClick={() => layout.resize(side,0)} onKeyDown={key} onPointerDown={down}
    onPointerMove={move} onLostPointerCapture={end} onPointerCancel={end}/>
}

export function useZoomControl(article, layoutKey) {
  const [manual,setManual] = useState(null)
  const [zoom,setZoom] = useState(100)
  useLayoutEffect(() => {
    const el = article.current
    let alive = true
    let frame
    const apply = percent => el.style.setProperty('--reading-size', (18*percent/100) + 'px')
    function measure() {
      if (!alive || !el.clientHeight) return
      if (manual != null) {
        apply(manual)
        setZoom(manual)
        return
      }
      // Choisir la plus grande taille qui tient vraiment dans la colonne après
      // le retour à la ligne, y compris les espaces de paragraphes et le titre.
      let low = 15, high = 100
      while (low < high) {
        const mid = Math.ceil((low + high) / 2)
        apply(mid)
        if (el.scrollHeight <= el.clientHeight && el.scrollWidth <= el.clientWidth) low = mid
        else high = mid - 1
      }
      apply(low)
      setZoom(low)
    }
    function schedule() {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(measure)
    }
    measure()
    const observer = new ResizeObserver(schedule)
    observer.observe(el)
    // Certaines polices de remplacement prennent plus de place une fois le mot révélé.
    for (const child of el.children) observer.observe(child)
    document.fonts.ready.then(() => { if (alive) schedule() })
    return () => { alive = false; observer.disconnect(); cancelAnimationFrame(frame) }
  },[manual,article,layoutKey])
  const change = by => setManual(clamp(zoom + by,15,200))
  return <div className="zoom">
    <button type="button" aria-label="Dézoomer" title="Dézoomer" disabled={zoom <= 15} onClick={() => change(-10)}><Minus/></button>
    <button type="button" aria-label="Ajuster à la page" aria-pressed={manual == null}
      title="Ajuster à la page" onClick={() => setManual(null)}><Maximize/>{zoom} %</button>
    <button type="button" aria-label="Zoomer" title="Zoomer" disabled={zoom >= 200} onClick={() => change(10)}><Plus/></button>
  </div>
}
