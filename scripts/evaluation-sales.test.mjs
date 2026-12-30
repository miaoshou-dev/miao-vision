import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'

for (const [period, expected] of [['1',670], ['2',1340], ['3',2010], ['3-fen',2010]]) {
  test('sales gold ' + period, () => {
    const input = readFileSync(new URL('../test_data/evaluation/sales/' + period + '.csv', import.meta.url), 'utf8')
    const [, ...rows] = input.trim().split(/\r?\n/)
    assert.equal(rows.length, 13)
    const regions = new Map()
    const orders = new Map()
    for (const row of rows) {
      const [id, region, status, amount, unit] = row.split(',')
      if (status === '退款') continue
      assert.equal(status, '已完成')
      assert.equal(unit, period === '3-fen' ? '分' : '元')
      if (orders.has(id)) {
        assert.equal(row, orders.get(id))
        continue
      }
      orders.set(id, row)
      regions.set(region, (regions.get(region) ?? 0) + Number(amount) / (unit === '元' ? 1 : 100))
    }
    assert.equal(orders.size, 11)
    assert.equal([...regions.values()].reduce((a,b) => a+b), expected)
    const ranking = [...regions].sort(([a,x],[b,y]) => y-x || a.localeCompare(b))
    assert.equal(ranking[9][1], ranking[10][1])
    assert.equal(ranking.slice(0,10).map(([name]) => name).join(''), 'ABCDEFGHIJ')
  })
}
