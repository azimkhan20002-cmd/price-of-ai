export const blend = (input, output) => (3 * input + output) / 4

// Expand each change point once. Preserve source order for equal top scores.
export function market(data, includePro = false) {
  const listings = data.months.map(() => [])
  for (const model of data.models) {
    if (model.pro && !includePro) continue
    model.s.forEach(([start, input, output], j) => {
      if (input == null || output == null) return
      const item = {...model, input, output, price: blend(input, output)}
      const end = model.s[j + 1]?.[0] ?? listings.length
      for (let i = start; i < end; i++) listings[i].push(item)
    })
  }
  const top = listings.map(row => row.reduce((a, b) => b.e > a.e ? b : a))
  for (const row of listings) row.sort((a,b) => a.price - b.price || (a.n < b.n ? -1 : a.n > b.n ? 1 : 0))
  const cheapest = (level, month) => listings[month].find(model => model.e >= level)
  return {months: data.months, listings, top, cheapest}
}

export function records({months, top, cheapest}, extra = 0) {
  const rows = []
  let high = -Infinity
  top.forEach((model, i) => {
    if (model.e <= high) return
    high = model.e
    let match = null, wait = null
    for (let j = i; j < months.length; j++) {
      const offer = cheapest(high + extra, j)
      if (offer && offer.price <= model.price * 0.1 * (1 + 1e-9)) {
        match = offer
        wait = j - i
        break
      }
    }
    rows.push({model, i, wait, match, age: months.length - 1 - i})
  })
  return rows
}

// Kaplan-Meier: models still waiting are at risk through their last snapshot.
export function median(rows) {
  const times = new Set(rows.filter(r => r.match).map(r => r.wait))
  let survival = 1
  for (const t of [...times].sort((a,b) => a-b)) {
    const atRisk = rows.filter(r => (r.wait ?? r.age) >= t).length
    survival *= 1 - rows.filter(r => r.wait === t).length / atRisk
    if (survival <= 0.5) return t
  }
  return null
}

export function backtest({top, cheapest}, lag) {
  let totalA = 0, totalB = 0, gap = 0
  const items = []
  for (let i = 12; i < top.length; i++) {
    const a = top[i], b = cheapest(top[i-lag].e, i)
    totalA += a.price
    totalB += b.price
    gap += a.e - b.e
    items.push({i, a, b, totalA, totalB})
  }
  return {items, totalA, totalB, gap: gap / items.length}
}

export function bestBuys(listings) {
  const line = []
  for (const x of [...listings].sort((a,b) => a.price - b.price || b.e - a.e)) {
    if (!line.length || x.e > line.at(-1).e) line.push(x)
  }
  return line
}
