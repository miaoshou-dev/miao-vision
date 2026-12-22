import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import XLSX from 'xlsx'

const root = 'test_data/evaluation/cases'
function rows(id, file = 'input.csv') {
  const text = readFileSync(join(root, id, file), 'utf8')
  const workbook = XLSX.read(text, { type: 'string', raw: true })
  return XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]], { defval: '' }).map(row =>
    Object.fromEntries(Object.entries(row).map(([key, value]) => [key, typeof value === 'string' && /^-?\d+(?:\.\d+)?$/.test(value) ? Number(value) : value])))
}
function expected(id) { return JSON.parse(readFileSync(join(root, id, 'case.json'), 'utf8')).expected }
function check(id, computed) {
  assert.deepEqual(Object.keys(computed).sort(), Object.keys(expected(id)).sort())
  for (const [key, value] of Object.entries(computed)) {
    const actual = expected(id)[key]
    if (typeof value === 'number') assert.ok(Math.abs(actual - value) < 1e-9, `${id}: ${key}: expected ${actual}, computed ${value}`)
    else assert.deepEqual(actual, value, `${id}: ${key}`)
  }
}
test('all ten task cards and inputs are present', () => {
  assert.equal(readdirSync(root).length, 10)
  for (const id of readdirSync(root)) {
    const card = JSON.parse(readFileSync(join(root, id, 'case.json')))
    assert.equal(card.id, id); assert.ok(card.question && card.source && card.checks.length)
    assert.ok(rows(id).length)
    if (card.data_kind.startsWith('real')) {
      assert.ok(card.source_url && card.license && card.retrieved_on)
      assert.equal(createHash('sha256').update(readFileSync(join(root,id,'input.csv'))).digest('hex'),card.input_sha256)
    }
  }
})
test('independently recomputes all reference facts', () => {
  let r = rows('01-flights'), counts = r.map(x => +x.count), max = Math.max(...counts)
  check('01-flights', { 航线数:r.length, 总航班数:counts.reduce((a,b)=>a+b,0), 最多航班目的地:r.find(x=>+x.count===max).destination, 最多航班数:max })
  r=rows('02-weather'); let valid=r.filter(x=>x.precipitation!=='').map(x=>+x.precipitation)
  check('02-weather', { 记录数:r.length, 缺失数:r.length-valid.length, 有效数:valid.length, 有效日均降水毫米:valid.reduce((a,b)=>a+b,0)/valid.length, 最高日降水毫米:Math.max(...valid), 最高降水日期:r.filter(x=>x.precipitation!=='').sort((a,b)=>b.precipitation-a.precipitation)[0].date, 第二高降水日期:r.filter(x=>x.precipitation!=='').sort((a,b)=>b.precipitation-a.precipitation)[1].date, 第二高降水毫米:r.filter(x=>x.precipitation!=='').sort((a,b)=>b.precipitation-a.precipitation)[1].precipitation })
  r=rows('03-birdstrikes'); let unique=[...new Map(r.map(x=>[x.record_id,x])).values()]
  check('03-birdstrikes', { 原始记录数:r.length, 不同记录编号数:unique.length, 重复记录数:r.length-unique.length, 去重修理费用总额:unique.reduce((n,x)=>n+x.repair_cost,0), 去重非None损伤记录数:unique.filter(x=>x.damage!=='None').length })
  r=rows('04-clubs'); let music=r.filter(x=>x['社团']==='音乐'), art=r.filter(x=>x['社团']==='美术')
  check('04-clubs', { 报名记录数:r.length, 去重学生数:new Set(r.map(x=>x['学生编号'])).size, 音乐报名记录数:music.length, 美术报名记录数:art.length, 美术去重人数:new Set(art.map(x=>x['学生编号'])).size, 音乐去重人数:new Set(music.map(x=>x['学生编号'])).size, 去重人数最多社团:new Set(music.map(x=>x['学生编号'])).size > new Set(art.map(x=>x['学生编号'])).size ? '音乐' : '美术' })
  r=rows('05-survey'); let answers=r.filter(x=>x['满意度']!==''), satisfied=answers.filter(x=>x['满意度']==='满意').length
  check('05-survey', { 答卷数:r.length, 有效回答数:answers.length, 满意数:satisfied, 未回答数:r.length-answers.length, 满意比例百分比:satisfied/answers.length*100 })
  r=rows('06-electricity'); let source=name=>r.filter(x=>x.source===name).map(x=>x.net_generation)
  let fossil=source('Fossil Fuels'), nuclear=source('Nuclear Energy'), renew=source('Renewables')
  let avg=values=>values.reduce((a,b)=>a+b,0)/values.length
  check('06-electricity', { 化石能源记录年数:fossil.length, 核能记录年数:nuclear.length, 可再生能源记录年数:renew.length, 化石能源年均千兆瓦时:avg(fossil), 核能年均千兆瓦时:avg(nuclear), 可再生能源年均千兆瓦时:avg(renew) })
  r=rows('07-employment'); let vals=r.map(x=>x.nonfarm)
  check('07-employment', { 月份数:r.length, 一月非农就业千人:vals[0], 十二月非农就业千人:vals.at(-1), 一年变化千人:vals.at(-1)-vals[0], 最低值千人:Math.min(...vals) })
  r=rows('08-penguins'); let groups=r.reduce((acc,x)=>((acc[x.species] ??= []).push(x),acc), {}), penguinFacts={ 总记录数:r.length, 体重缺失数:r.filter(x=>x.body_mass_g==='').length }
  for (const [species, group] of Object.entries(groups)) {
    let values=group.filter(x=>x.body_mass_g!=='').map(x=>x.body_mass_g)
    penguinFacts[species+'有效数']=values.length
    penguinFacts[species+'平均体重克']=values.reduce((a,b)=>a+b,0)/values.length
  }
  check('08-penguins', penguinFacts)
  let p1=rows('09-activities','period-1.csv'), p2=rows('09-activities','period-2.csv'), total=x=>x.reduce((n,v)=>n+v['场次'],0)
  let added=p2.find(x=>!p1.some(y=>y['类别']===x['类别']))
  check('09-activities', { 上月场次:total(p1), 本月场次:total(p2), 变化场次:total(p2)-total(p1), 新增类别:added['类别'] })
  p1=rows('10-project','period-1.csv');p2=rows('10-project','period-2.csv')
  let prev=x=>p1.find(y=>y['任务ID']===x['任务ID'])
  check('10-project', { 新增任务:p2.find(x=>!prev(x))['任务ID'], 完成任务:p2.find(x=>prev(x)&&prev(x)['状态']!=='完成'&&x['状态']==='完成')['任务ID'], 截止日期推迟任务:p2.find(x=>prev(x)&&x['截止日期']>prev(x)['截止日期'])['任务ID'], 负责人缺失任务:p2.find(x=>x['负责人']==='')['任务ID'] })
})
