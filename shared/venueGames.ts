import type { Inside, Setting } from './venues'

export function puzzleFor(setting: Setting, { variant, picks }: Inside) {
  if (![0, 1, 2].includes(variant) || !Array.isArray(picks)) return
  // Só o café aceita doses repetidas. Uma xícara de 135 ml comporta nove doses de espuma.
  if (picks.length > (setting === 'coffee' ? 9 : 8)) return
  if (setting !== 'coffee' && new Set(picks).size !== picks.length) return
  const range = (n: number) => Array.from({ length: n }, (_, i) => i)
  const fits = (n: number) => picks.every((i) => Number.isInteger(i) && i >= 0 && i < n)
  const free = (i: number) => !picks.includes(i)
  if (setting === 'coffee') {
    const sizes = [30, 30, 15]
    if (!fits(sizes.length)) return
    const [coffee, milk, foam] = [
      [30, 60, 30],
      [60, 30, 15],
      [60, 60, 15],
    ][variant]
    const volume = coffee + milk + foam
    const used = sizes.map((n, i) => n * picks.filter((p) => p === i).length)
    const current = used.reduce((a, b) => a + b, 0)
    if (current > volume) return
    const ordered = picks.every((p, i) => !i || p >= picks[i - 1])
    const done = ordered && used[0] === coffee && used[1] === milk && used[2] === foam
    return {
      kind: 'pour' as const,
      sizes,
      volume,
      used,
      current,
      foam,
      ratio: [
        'o dobro de leite em relação ao café',
        'o dobro de café em relação ao leite',
        'partes iguais de café e leite',
      ][variant],
      available: range(3).filter((i) => current + sizes[i] <= volume),
      done,
    }
  }
  if (setting === 'station' || setting === 'harbor') {
    const [start, finish, a, b] = [
      [0, 8, 2, 6],
      [6, 2, 0, 8],
      [8, 0, 2, 6],
    ][variant]
    const path = [start, ...picks]
    const near = (from: number, to: number) =>
      Math.abs((from % 3) - (to % 3)) + Math.abs(Math.floor(from / 3) - Math.floor(to / 3)) === 1
    if (!fits(9) || picks.includes(start) || picks.some((p, i) => !near(path[i], p) || path[i] === finish))
      return
    const at = path.at(-1)!
    const available = at === finish ? [] : range(9).filter((i) => i !== start && free(i) && near(at, i))
    const done = at === finish && !free(a) && !free(b)
    return { kind: 'route' as const, path, finish, bags: [a, b], available, done }
  }
  if (setting === 'agency' || setting === 'gallery') {
    if (!fits(3)) return
    const rooms = [
      { name: 'Loja', area: 36, rent: 150 },
      { name: 'Sala 405', area: 42, rent: 165 },
      { name: 'Sala 207', area: 29, rent: 120 },
    ]
    const walls = [
      { width: 3, light: true },
      { width: 4, light: false },
      { width: 2, light: true },
    ]
    const spaces =
      setting === 'agency'
        ? rooms.map(({ name, area, rent }) => name + ' · ' + area + ' m² · R$ ' + rent)
        : walls.map(({ width, light }) => 'Vão de ' + width + ' m ' + (light ? 'com luz' : 'sem luz'))
    const client = (name: string, min: number, max: number) => ({
      text: name + ' · ' + (min ? min + ' m² ou mais, ' : '') + 'até R$ ' + max,
      accepts: (i: number) => rooms[i].area >= min && rooms[i].rent <= max,
    })
    const exhibit = (name: string, min: number, light: boolean) => ({
      text: name + ' · ' + min + ' m, ' + (light ? 'com luz' : 'sem luz'),
      accepts: (i: number) => walls[i].width >= min && walls[i].light === light,
    })
    const requests =
      setting === 'agency'
        ? [client('Nara', 0, 150), client('Davi', 40, 180), client('Tom', 35, 150)]
        : [exhibit('Retrato', 2, true), exhibit('Paisagem', 4, false), exhibit('Abstrato', 3, true)]
    const order = range(3).map((i) => requests[(i + variant) % 3])
    const done = picks.length === 3 && picks.every((p, i) => order[i].accepts(p))
    return {
      kind: 'match' as const,
      spaces,
      requests: order.map((item) => item.text),
      available: range(3).filter(free),
      done,
    }
  }
  if (setting === 'market') {
    if (!fits(5) || picks.length > 3) return
    const crates = [
      { name: 'Açaí', kg: 2, price: 14 },
      { name: 'Manga', kg: 5, price: 34 },
      { name: 'Cacau', kg: 3, price: 25 },
      { name: 'Caju', kg: 6, price: 31 },
      { name: 'Goiaba', kg: 4, price: 18 },
    ]
    const [weight, limit] = [
      [12, 65],
      [10, 74],
      [13, 75],
    ][variant]
    const kg = picks.reduce((n, i) => n + crates[i].kg, 0)
    const price = picks.reduce((n, i) => n + crates[i].price, 0)
    const done = picks.length === 3 && weight === kg && price <= limit
    return {
      kind: 'pack' as const,
      crates,
      weight,
      limit,
      kg,
      price,
      available: picks.length === 3 ? [] : range(5).filter(free),
      done,
    }
  }
  if (!fits(6)) return
  // Os interruptores afetam as lâmpadas vizinhas. Cada arranjo parte de um palco aceso.
  const switches = [
    [1, 2, 3, 4],
    [1, 3, 5],
    [0, 3, 4],
  ][variant]
  const lit = range(6).map(
    (i) => [...switches, ...picks].filter((j) => Math.abs(j - i) <= 1).length % 2 === 0,
  )
  return { kind: 'lights' as const, lit, available: range(6), done: lit.every(Boolean) }
}
