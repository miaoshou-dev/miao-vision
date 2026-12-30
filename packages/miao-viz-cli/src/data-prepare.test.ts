import { describe, expect, it } from 'vitest'
import { prepareRows } from './data-prepare'
const policy = { statusField: '状态', excludeStatuses: ['退款'], orderIdField: '订单编号' }
describe('confirmed order preparation', () => {
  it('excludes refunds and removes exact repeated orders with counts', () => {
    const row = {订单编号:'1',状态:'完成',金额:10}
    expect(prepareRows([row,{...row},{订单编号:'2',状态:'退款',金额:100}], policy))
      .toEqual({rows:[row],inputRows:3,excludedRows:1,duplicateRows:1,outputRows:1})
  })
  it('rejects ambiguous order lines and missing fields', () => {
    expect(() => prepareRows([{订单编号:'1',状态:'完成',金额:10},{订单编号:'1',状态:'完成',金额:20}],policy)).toThrow('Conflicting')
    expect(() => prepareRows([{状态:'完成'}],policy)).toThrow('missing')
  })
})
