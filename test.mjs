import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {market, records, median, backtest, bestBuys} from './src/engine.js'

const read = name => JSON.parse(readFileSync(new URL('./data/' + name + '.json', import.meta.url)))
const data = read('data'), golden = read('golden')
// Python's round uses ties to even. Inspect the exact binary value at a tie.
function round(value, places = 4) {
  const exact = value.toFixed(60)
  const [whole, fraction] = exact.split('.')
  const units = Number(whole + fraction.slice(0, places))
  const tail = fraction.slice(places)
  const half = '5'.padEnd(tail.length, '0')
  return (units + Number(tail > half || (tail === half && units % 2))) / 10 ** places
}
const actual = {sensitivity:{}}
for (const pro of [false,true]) {
  const key = pro ? 'with_pro' : 'default_no_pro'
  const m = market(data,pro), rows = records(m)
  const result = actual[key] = {
    median_months: median(rows),
    records: rows.map(({model, i, match, wait}) => ({
      month:m.months[i], name:model.n, eci:model.e, price:round(model.price,3),
      months_to_90off:wait, by:match?.n ?? null, by_price:match ? round(match.price) : null
    })),
    backtest:{}, cheapest_by_level:{}
  }
  for (let lag=0;lag<=12;lag++) {
    const {totalA,totalB,items} = backtest(m,lag)
    assert.equal(items.length,28)
    result.backtest[lag] = {lag_cost_per_1M_tokens_a_month:round(totalB),chaser:round(totalA)}
  }
  for (const level of Object.keys(golden[key].cheapest_by_level)) {
    result.cheapest_by_level[level] = m.months.map((_,i) => {
      const x = m.cheapest(+level,i)
      return x ? round(x.price) : null
    })
  }
  actual.sensitivity[pro ? 'plus2_with_pro' : 'plus2_no_pro'] = median(records(m,2))
  const shelf = m.listings.at(-1)
  for (const x of shelf) {
    assert.equal(bestBuys(shelf).find(b => b.e >= x.e).price, m.cheapest(x.e,39).price)
  }
}
assert.deepEqual(actual,golden)
console.log('PASS: both markets, all records, medians, sensitivity, 26 backtests and 640 level prices')
