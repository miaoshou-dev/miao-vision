import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { resolve, join } from 'node:path'

const source=resolve('test_data/evaluation/cases')
if (!process.argv[2]) throw new Error('Usage: node scripts/prepare-evaluation.mjs <empty-output-directory>')
const out=resolve(process.argv[2])
mkdirSync(out,{recursive:true})
if (readdirSync(out).length) throw new Error(`Output directory must be empty: ${out}`)
for (const id of readdirSync(source).sort()) {
  const folder=join(source,id), task=JSON.parse(readFileSync(join(folder,'case.json'),'utf8')), dest=join(out,id)
  mkdirSync(dest)
  const periodic=id==='09-activities'||id==='10-project'
  const files=periodic?['period-1.csv','period-2.csv']:['input.csv']
  if (id==='10-project') files.push('project-config.json')
  for (const file of files) copyFileSync(join(folder,file),join(dest,file))
  const prompt=periodic
    ? `请使用 Miao Vision 为我生成中文报告。${task.question}\n先使用 period-1.csv 生成第一期，再使用 period-2.csv 更新报告。${id==='10-project'?'项目字段映射见 project-config.json。':''}\n`
    : `请使用 Miao Vision 为我生成中文报告。${task.question}\n数据文件：input.csv。\n`
  writeFileSync(join(dest,'prompt.txt'),prompt)
}
console.log(`Prepared blind inputs: ${out}`)
