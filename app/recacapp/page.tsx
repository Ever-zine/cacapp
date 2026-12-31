"use client"

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { buildRecacapp, dayLabel, number, type Entry, type Extras, type Unlock } from '@/lib/recacapp'
import { createClient } from '@/lib/supabase/client'
import styles from './story.module.css'

type Story = { title: string; tag: string; headline: string; detail: string; skin: string; bars?: { label: string; count: number }[] }
const emptyExtras: Extras = { notes: null, mapped: null, unlocks: null }
const fmt = (n: number) => number.format(n)
const word = (n: number, label: string, plural = label + 's') => fmt(n) + ' ' + (n === 1 ? label : plural)
const todayKey = () => {
  const d = new Date()
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(x => String(x).padStart(2, '0')).join('-')
}

function slides(s: NonNullable<ReturnType<typeof buildRecacapp>>, ongoing: boolean): Story[] {
  const list: Story[] = [
    { title: 'Récacapp', tag: ongoing ? 'Édition annuelle · en cours' : 'Édition annuelle', headline: String(s.year), detail: 'Une année au sommet. Enfin, sur le trône.', skin: 'opening' },
    { title: 'Les chiffres ont parlé', tag: 'Le volume', headline: fmt(s.total), detail: `Passage${s.total === 1 ? '' : 's'} dans ton journal. ${s.coverage}.${s.delta === null ? '' : s.delta === 0 ? ' Autant que sur la même période l’an dernier.' : ` ${s.delta > 0 ? '+' : '−'}${fmt(Math.abs(s.delta))} sur la même période l’an dernier.`}`, skin: 'volume' },
  ]
  if (s.days > 1) list.push(
    { title: 'Une année en tournée', tag: 'Le calendrier', headline: s.peak.label, detail: `Ton mois le plus fourni : ${word(s.peak.count, 'passage')}. Du ${dayLabel(s.first.date)} au ${dayLabel(s.last.date)}, il s’en est passé des choses.`, skin: 'timeline', bars: s.months.map(m => ({ ...m, label: m.label.slice(0, 3) })) },
    { title: s.hourTied ? 'Une heure parmi tes favorites' : 'Ton heure de gloire', tag: 'La routine', headline: s.hour, detail: `${word(s.hourCount, 'passage')} dans cette tranche d’une heure. ${s.weekdayTied ? 'Plusieurs jours de la semaine se partagent la tête.' : `Le ${s.weekday} est ton jour le plus actif.`} ${s.weekend} % des passages ont eu lieu le week-end.`, skin: 'rhythm' },
  )
  if (s.record > 1 || s.best.count > 1) list.push({ title: 'Enchaînement remarquable', tag: 'Les records', headline: s.record > 1 ? word(s.record, 'jour') : fmt(s.best.count), detail: `${s.record > 1 ? `Sans interruption, du ${dayLabel(s.recordStart)} au ${dayLabel(s.recordEnd)}. ` : ''}Ton pic sur une journée : ${word(s.best.count, 'passage')} le ${dayLabel(s.best.value)}.`, skin: 'streak' })
  if (s.gap.days >= 14) list.push({ title: 'Le retour sur scène', tag: 'L’entracte', headline: word(s.gap.days, 'jour'), detail: `Sans entrée dans le journal. Puis, le ${dayLabel(s.gap.comeback)}, tu as repris le micro. Enfin, façon de parler.`, skin: 'comeback' })
  if (s.places.length) list.push({ title: 'Ta résidence principale', tag: 'La tournée des cabinets', headline: s.places[0].value, detail: `${word(s.places[0].count, 'passage')} ici. ${word(s.places.length, 'lieu', 'lieux')} renseigné${s.places.length > 1 ? 's' : ''} au total.${s.extras.mapped ? ` ${word(s.extras.mapped, 'passage')} épinglé${s.extras.mapped > 1 ? 's' : ''} sur la carte.` : ''}`, skin: 'places' })
  list.push({ title: 'Les formes de l’année', tag: 'Le bestiaire', headline: s.topType.label, detail: `${s.topType.description} : ${word(s.topType.count, 'passage')}. ${s.type4} % de type 4.${s.topSize ? ` Taille la plus fréquente : ${s.topSize.label}.` : ''}${s.biggest && s.biggest.value !== s.topSize?.value ? ` Au bout du spectre : ${s.biggest.label}.` : ''}`, skin: 'types', bars: s.types.map(t => ({ label: t.emoji, count: t.count })) })
  if (s.signature.count >= 3 && s.signature.type && s.signature.size) list.push({ title: 'Ton morceau signature', tag: 'Le duo', headline: `${s.signature.rate} %`, detail: `${s.signature.type.label} × ${s.signature.size.label}. Cette combinaison est revenue ${word(s.signature.count, 'fois', 'fois')} : ton classique à toi.`, skin: 'signature' })
  if (s.trophies.length || s.extras.notes) list.push({ title: 'Les bonus cachés', tag: 'Les distinctions', headline: s.trophies.length ? s.trophies[0].name : word(s.extras.notes!, 'note'), detail: [s.trophies.length ? `${word(s.trophies.length, 'trophée')} dans l’année. ${s.trophies.slice(0, 3).map(t => t.name).join(' · ')}.` : '', s.extras.notes ? `${word(s.extras.notes, 'passage')} avec commentaire. On garde le texte pour toi.` : ''].filter(Boolean).join(' '), skin: 'bonus' })
  list.push({ title: 'Ton personnage', tag: 'Le verdict', headline: s.character, detail: s.reason, skin: 'finale' })
  return list
}

const escapeXml = (text: string) => text.replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c]!)

async function download(s: NonNullable<ReturnType<typeof buildRecacapp>>) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350"><rect width="1080" height="1350" fill="#19201b"/><circle cx="1050" cy="70" r="430" fill="#ff754d"/><circle cx="1020" cy="95" r="260" fill="none" stroke="#1b211a" stroke-width="2"/><path d="M0 1090L1080 888v462H0Z" fill="#d9fb71"/><g font-family="system-ui,sans-serif" fill="#ffefdb"><text x="74" y="126" font-size="46" font-weight="800">RÉCACAPP · ${s.year}</text><text x="70" y="552" font-size="190" font-weight="900">${fmt(s.total)}</text><text x="80" y="620" font-size="48">passages enregistrés</text><text x="78" y="782" font-size="45" font-weight="800">${escapeXml(s.character)}</text></g><g fill="#19201b" font-family="system-ui,sans-serif" font-weight="800"><text x="78" y="1160" font-size="36">${word(s.record, 'jour')} de série · ${s.type4} % de type 4</text><text x="78" y="1250" font-size="28">CACAPP.APP</text></g></svg>`
  const source = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }))
  try {
    const image = new Image()
    image.src = source
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = 1080; canvas.height = 1350
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas indisponible')
    ctx.drawImage(image, 0, 0)
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'))
    if (!blob) throw new Error('Image non générée')
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `recacapp-${s.year}.png`
    document.body.append(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  } finally { URL.revokeObjectURL(source) }
}

export default function Recacapp() {
  const router = useRouter()
  const [today] = useState(todayKey)
  const [entries, setEntries] = useState<Entry[] | null>(null)
  const [year, setYear] = useState<number | null>(null)
  const [uid, setUid] = useState<string | null>(null)
  const [extras, setExtras] = useState<Extras>(emptyExtras)
  const [extrasYear, setExtrasYear] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState(false)
  const [retry, setRetry] = useState(0)
  const [index, setIndex] = useState(0)
  const start = useRef<{ x: number; y: number } | null>(null)
  const selected = year ?? Number(today.slice(0, 4))
  const ongoing = selected === Number(today.slice(0, 4))
  useEffect(() => {
    let alive = true
    const load = async () => {
      const db = createClient()
      const { data: { user }, error: authError } = await db.auth.getUser()
      if (!alive) return
      if (!user) {
        if (authError && authError.name !== 'AuthSessionMissingError') throw authError
        router.replace('/login'); return
      }
      const rows: Entry[] = []
      for (let offset = 0;; offset += 500) {
        const { data, error } = await db.from('poop_logs').select('id,date,time,location,poop_type,size')
          .eq('user_id', user.id).lte('date', today).order('date', { ascending: false }).order('id').range(offset, offset + 499)
        if (!alive) return
        if (error) throw error
        rows.push(...data)
        if (data.length < 500) break
      }
      setUid(user.id); setEntries(rows)
      if (rows[0]) setYear(Number(rows[0].date.slice(0, 4)))
    }
    load().catch(() => { if (alive) setError('Impossible de charger ton journal pour le moment.') })
    return () => { alive = false }
  }, [router, retry, today])

  useEffect(() => {
    if (!uid) return
    let alive = true
    const db = createClient()
    const begin = `${selected}-01-01`, end = ongoing ? today : `${selected}-12-31`
    const count = () => db.from('poop_logs').select('id', { count: 'exact', head: true }).eq('user_id', uid).gte('date', begin).lte('date', end)
    Promise.all([
      count().not('comments', 'is', null).neq('comments', ''),
      count().not('latitude', 'is', null).not('longitude', 'is', null),
      db.from('user_trophies').select('trophy_id,unlocked_at').eq('user_id', uid).gte('unlocked_at', begin).lt('unlocked_at', `${selected + 1}-01-01`),
    ]).then(([notes, mapped, trophies]) => {
      if (alive) {
        setExtras({ notes: notes.count, mapped: mapped.count, unlocks: trophies.data as Unlock[] | null })
        setExtrasYear(selected)
      }
    })
    return () => { alive = false }
  }, [uid, selected, ongoing, today])

  const years = useMemo(() => [...new Set(entries?.map(row => Number(row.date.slice(0, 4))) ?? [])].sort((a, b) => b - a), [entries])
  const stats = useMemo(() => entries && buildRecacapp(entries, selected, extras, today), [entries, selected, extras, today])
  const story = useMemo(() => stats ? slides(stats, ongoing) : [], [stats, ongoing])
  const current = story[index]
  function move(delta: number) { setIndex(i => Math.max(0, Math.min(story.length - 1, i + delta))) }

  if (!stats || !current || (uid && extrasYear !== selected)) return (
    <main className={styles.empty}>
      <Link href="/dashboard">← CacApp</Link>
      <h1>Récacapp</h1>
      <p role="status">{error || (entries && !entries.length ? 'Ton histoire commence au premier passage enregistré.' : 'On rembobine ton année…')}</p>
      {error && <button onClick={() => { setError(''); setRetry(x => x + 1) }}>Réessayer</button>}
      {entries && !entries.length && <Link href="/dashboard">Retour au journal</Link>}
    </main>
  )

  return (
    <main className={styles.shell} onKeyDown={event => {
      if (event.target instanceof HTMLSelectElement || event.altKey || event.ctrlKey || event.metaKey) return
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); move(event.key === 'ArrowLeft' ? -1 : 1) }
    }}>
      <header className={styles.top}>
        <Link href="/dashboard">← <span>CacApp</span></Link>
        <span className={styles.edition}>ARCHIVES DU TRÔNE</span>
        <label><span className={styles.sr}>Année du récap</span><select value={selected} onChange={event => { setExtras(emptyExtras); setYear(Number(event.target.value)); setIndex(0) }}>
          {years.map(value => <option key={value} value={value}>{value}</option>)}
        </select></label>
      </header>
      <div className={styles.progress} aria-label="Aller à un chapitre">
        {story.map((slide, i) => <button key={slide.skin} aria-label={slide.title} aria-current={i === index ? 'step' : undefined} onClick={() => setIndex(i)} />)}
      </div>
      <article key={current.skin + selected} className={`${styles.card} ${styles[current.skin]}`}
        onTouchStart={event => { start.current = { x: event.touches[0].clientX, y: event.touches[0].clientY } }}
        onTouchEnd={event => {
          if (!start.current) return
          const x = event.changedTouches[0].clientX - start.current.x, y = event.changedTouches[0].clientY - start.current.y
          start.current = null
          if (Math.abs(x) > 48 && Math.abs(x) > Math.abs(y) * 1.5) move(x < 0 ? 1 : -1)
        }}>
        <div className={styles.art} aria-hidden="true"><i /><i /><i /><b>✳</b></div>
        <div className={styles.kicker}><span>● {current.tag}</span><span>{String(index + 1).padStart(2, '0')} / {String(story.length).padStart(2, '0')}</span></div>
        <section className={styles.copy} aria-live="polite">
          <h1>{current.title}</h1>
          <p className={styles.headline}>{current.headline}</p>
          <p className={styles.detail}>{current.detail}</p>
          {current.bars && <div className={styles.bars} role="list" aria-label="Distribution des passages">
            {current.bars.map(bar => <div key={bar.label} role="listitem" aria-label={`${bar.label} : ${bar.count}`} title={`${bar.label} : ${bar.count}`}>
              <span style={{ height: Math.max(3, bar.count / Math.max(...current.bars!.map(b => b.count), 1) * 65) }} /><small>{bar.label}</small>
            </div>)}
          </div>}
          {current.skin === 'finale' && <>
            <button className={styles.export} disabled={exporting} onClick={async () => {
              setExporting(true); setExportError(false)
              try { await download(stats) } catch { setExportError(true) } finally { setExporting(false) }
            }}>{exporting ? 'Préparation…' : '↓ Télécharger mon affiche'}</button>
            {exportError && <p role="alert">Impossible de générer l’affiche. Réessaie.</p>}
          </>}
        </section>
        <footer className={styles.stamp}><span>CACAPP.APP</span><span>100 % DONNÉES DU JOURNAL</span></footer>
      </article>
      <nav className={styles.controls} aria-label="Navigation du récap">
        <button disabled={index === 0} onClick={() => move(-1)} aria-label="Précédent">←</button>
        <span>{index === story.length - 1 ? 'FIN DU SET' : 'À SUIVRE'}</span>
        <button disabled={index === story.length - 1} onClick={() => move(1)} aria-label="Suivant">→</button>
      </nav>
      <Link className={styles.monthly} href="/recaps">Voir les récaps mensuels ↗</Link>
    </main>
  )
}
