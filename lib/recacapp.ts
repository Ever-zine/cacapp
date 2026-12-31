import { POOP_SIZES, POOP_TYPES, TROPHIES, TROPHY_RARITIES } from './types'
import type { PoopLog, TrophyId } from './types'

export type Entry = Pick<PoopLog, 'id' | 'date' | 'time' | 'location' | 'poop_type' | 'size'>
export type Unlock = { trophy_id: TrophyId; unlocked_at: string }
export type Extras = { notes: number | null; mapped: number | null; unlocks: Unlock[] | null }

const days = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi']
const windows = ['00h–05h', '05h–10h', '10h–14h', '14h–19h', '19h–00h']
const characters = ['Le Fantôme du trône', 'L’Horloge du matin', 'La Pause sacrée', 'Le Baron de l’après-midi', 'La Sentinelle du soir']
export const number = new Intl.NumberFormat('fr-FR')
const dayFormat = new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', day: 'numeric', month: 'long' })
const monthFormat = new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', month: 'long' })
export const dayLabel = (key: string) => dayFormat.format(new Date(key + 'T00:00:00Z'))
const stamp = (key: string) => Date.parse(key + 'T00:00:00Z') / 86_400_000
const hour = (time: string) => Number(time.split(':')[0])
const percentage = (n: number, total: number) => Math.round(n / total * 100)
const plural = (n: number, singular: string, multiple = singular + 's') => n === 1 ? singular : multiple

function rank<T>(values: T[]) {
  const counts = new Map<T, number>()
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1)
  return [...counts].map(([value, count]) => ({ value, count })).sort((a, b) => b.count - a.count)
}

export function buildRecacapp(entries: Entry[], year: number, extras: Extras, today: string) {
  const logs = entries.filter(row => row.date.startsWith(year + '-'))
    .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time) || a.id.localeCompare(b.id))
  const total = logs.length
  if (!total) return null
  const byDay = rank(logs.map(row => row.date))
  const unique = [...byDay].sort((a, b) => a.value.localeCompare(b.value))
  let record = 0, current = 0, start = '', recordStart = '', recordEnd = ''
  let gap = { days: 0, comeback: '' }
  for (const [i, row] of unique.entries()) {
    const sinceLast = i ? stamp(row.value) - stamp(unique[i - 1].value) : 0
    if (sinceLast - 1 > gap.days) gap = { days: sinceLast - 1, comeback: row.value }
    if (sinceLast === 1) current++
    else { start = row.value; current = 1 }
    if (current > record) { record = current; recordStart = start; recordEnd = row.value }
  }
  const lastMonth = year === Number(today.slice(0, 4)) ? Number(today.slice(5, 7)) : 12
  const months = Array.from({ length: lastMonth }, (_, i) => ({
    label: monthFormat.format(Date.UTC(year, i, 1)),
    count: logs.filter(row => Number(row.date.slice(5, 7)) === i + 1).length,
  }))
  const peak = months.reduce((a, b) => b.count > a.count ? b : a)
  const hourRanks = rank(logs.map(row => hour(row.time)))
  const slotRanks = rank(logs.map(row => {
    const h = hour(row.time)
    return h < 5 ? 0 : h < 10 ? 1 : h < 14 ? 2 : h < 19 ? 3 : 4
  }))
  const weekdayRanks = rank(logs.map(row => new Date(row.date + 'T00:00:00Z').getUTCDay()))
  const weekend = weekdayRanks.filter(row => row.value === 0 || row.value === 6).reduce((sum, row) => sum + row.count, 0)
  const places = rank(logs.map(row => row.location.trim()).filter(Boolean))
  const types = POOP_TYPES.map(type => ({ ...type, count: logs.filter(row => row.poop_type === type.value).length }))
  const topType = [...types].sort((a, b) => b.count - a.count)[0]
  const sizeRank = rank(logs.map(row => row.size))
  const topSize = POOP_SIZES.find(size => size.value === sizeRank[0]?.value)
  const combo = rank(logs.map(row => row.poop_type + ':' + row.size))[0]
  const [comboType, comboSize] = combo.value.split(':')
  const signature = { count: combo.count, rate: percentage(combo.count, total), type: POOP_TYPES.find(type => type.value === comboType), size: POOP_SIZES.find(size => size.value === comboSize) }
  const biggest = [...POOP_SIZES].reverse().find(size => sizeRank.some(row => row.value === size.value))
  const trophies = extras.unlocks?.map(row => TROPHIES.find(t => t.id === row.trophy_id))
    .filter((t): t is typeof TROPHIES[number] => Boolean(t))
    .sort((a, b) => TROPHY_RARITIES.findIndex(r => r.value === b.rarity) - TROPHY_RARITIES.findIndex(r => r.value === a.rarity)) ?? []
  const previous = entries.filter(row => row.date.startsWith(year - 1 + '-') && (lastMonth === 12 && year !== Number(today.slice(0, 4)) || row.date.slice(5) <= today.slice(5))).length
  const best = byDay[0], favorite = hourRanks[0], slot = slotRanks[0]
  const tied = slotRanks[1]?.count === slot.count
  const character = total < 5 ? 'La Relève du trône' : record >= 10 ? 'Le Pilier du trône' : places.length >= 5 && places[0].count * 2 < total ? 'L’Explorateur des cabinets' : tied || slot.count / total < .4 ? 'L’Électron libre' : characters[slot.value]
  const reason = total < 5 ? 'Les premiers passages sont dans la boîte.' : record >= 10 ? `Une série de ${record} jours d’affilée : ça, c’est de la régularité.` : character === 'L’Explorateur des cabinets' ? `${places.length} lieux renseignés, et aucun ne représente la moitié de tes passages.` : character === 'L’Électron libre' ? 'Aucune tranche horaire ne domine assez pour te mettre dans une case.' : `${percentage(slot.count, total)} % de tes passages dans le créneau ${windows[slot.value]}.`
  return {
    year, total, months, peak, gap, signature, days: unique.length, record, recordStart, recordEnd, best, places, types, topType, topSize, biggest, trophies, extras,
    hour: String(favorite.value).padStart(2, '0') + 'h',
    hourCount: favorite.count, hourTied: hourRanks[1]?.count === favorite.count, weekdayTied: weekdayRanks[1]?.count === weekdayRanks[0].count,
    weekday: days[weekdayRanks[0].value], weekend: percentage(weekend, total),
    type4: percentage(types[3].count, total),
    character, reason, previous, delta: previous ? total - previous : null,
    first: logs[0], last: logs[logs.length - 1],
    coverage: `${number.format(unique.length)} ${plural(unique.length, 'jour')} avec au moins un passage noté`,
  }
}
