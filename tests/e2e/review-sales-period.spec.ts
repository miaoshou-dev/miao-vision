import { expect, test } from '@playwright/test'
import { execFileSync, spawn } from 'node:child_process'
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { tmpdir } from 'node:os'

async function startReview(root: string) {
  const cli = resolve('packages/miao-viz-cli/dist/cli.cjs')
  const child = spawn(process.execPath, [cli,'review','serve','--port','0','--artifact-root',root])
  const url = await new Promise<string>((done,reject) => {
    let output = ''
    child.stdout.on('data', chunk => {
      output += chunk
      const match = output.match(/http:\/\/127\.0\.0\.1:\d+\//)
      if (match) done(match[0])
    })
    child.on('error',reject)
    child.on('exit',code => reject(Error(String(code))))
  })
  return { child, url }
}

test('keeps February Top 5 local and replays only orientation in March', async ({ page }) => {
  test.setTimeout(90000)
  const root = mkdtempSync(join(tmpdir(), 'sales-period-'))
  const cli = resolve('packages/miao-viz-cli/dist/cli.cjs')
  let server = await startReview(root)
  let url = server.url
  try {
    const policy = join(root, 'policy.json')
    writeFileSync(policy, JSON.stringify({statusField:'状态',excludeStatuses:['退款'],orderIdField:'订单编号'}))
    const sales = [1,2,3].map(month => {
      const input = join(root, month+'.json')
      const raw = resolve('test_data/evaluation/sales/'+month+'.csv')
      const result = JSON.parse(execFileSync(process.execPath,[cli,'data','prepare',raw,'--policy',policy,'--output',input],{encoding:'utf8'}))
      expect(result.ok).toBe(true)
      expect([result.value.excludedRows,result.value.duplicateRows,result.value.outputRows]).toEqual([1,1,11])
      return input
    })
    const context = join(root,'context.json'), spec = join(root,'spec.yaml'), profile = join(root,'profile.json')
    const run = (...args:string[]) => execFileSync(process.execPath,[cli,...args],{encoding:'utf8'})
    run('data','analyze',sales[0],'--intent','按地区实付金额排名','--output',context)
    writeFileSync(profile,run('data','profile',sales[0]))
    run('spec','block','instantiate','snapshot-ranking','--context',context,'--output',spec)
    const checked = JSON.parse(run('spec','validate','--spec',spec,'--context',context,'--profile',profile,'--verify'))
    expect(checked.questionCoverage[0]).toMatchObject({status:'covered',task:'ranking',fields:['地区','实付金额']})
    run('render','report','--input',sales[0],'--context',context,'--spec',spec,'--output',join(root,'report.html'),'--review-url',url,'--review-run-id','sales-initial')
    const post = async (path:string,data:object) => {
      const response = await page.request.post(url+'api/recurring'+path,{headers:{origin:new URL(url).origin},data})
      const result = await response.json()
      expect(result.ok,JSON.stringify(result)).toBe(true)
      return result.value
    }
    const project = await post('',{runId:'sales-initial',name:'Sales',frequency:'monthly',start:'2026-01-01',end:'2026-01-31'})
    const path = '/'+project.id
    const feb = await post(path+'/update',{input:sales[1],start:'2026-02-01',end:'2026-02-28'})
    expect(feb.controls?.charts[0]?.topN).toBe(10)
    await page.goto(url+'recurring'+path)
    const box=page.locator('#periodEdit')
    await box.locator('select').nth(1).selectOption('topN')
    await box.locator('input').fill('5')
    await box.locator('button').click()
    await expect(box.locator('output')).toContainText('Top 5')
    await box.locator('button').click()
    await expect(page.locator('.recurring-version')).toHaveCount(2)
    await box.locator('select').nth(1).selectOption('horizontal')
    await box.locator('select').last().selectOption('future')
    await box.locator('button').click()
    await expect(box.locator('output')).toContainText(/Top 5.*Top 10/)
    await box.locator('button').click()
    await expect(page.locator('.recurring-version')).toHaveCount(3)

    server.child.kill()
    server = await startReview(root)
    url = server.url
    await page.goto(url+'recurring'+path)
    await expect(page.locator('.recurring-version')).toHaveCount(3)

    const stale=await page.request.post(url+'api/recurring'+path+'/edit',{
      headers:{origin:new URL(url).origin}, data:{runId:feb.controls.runId, templateId:feb.controls.templateId,
        chartId:feb.controls.charts[0].id,scope:'future',operation:{type:'orientation',value:'vertical'}}
    })
    expect(stale.status()).toBe(400)
    const mismatch=await page.request.post(url+'api/recurring'+path+'/update',{
      headers:{origin:new URL(url).origin}, data:{input:resolve('test_data/evaluation/sales/3-fen.csv'),start:'2026-03-01',end:'2026-03-31'}
    })
    expect(mismatch.status()).toBe(400)
    const march=await post(path+'/update',{input:sales[2],start:'2026-03-01',end:'2026-03-31'})
    expect(march.controls.charts[0]).toMatchObject({orientation:'horizontal',topN:10})
    const folder=join(root,'.miao-viewer','recurring',project.id,'runs','2026-03-01')
    const html = join(folder,'report.html')
    const manifest = JSON.parse(readFileSync(join(folder,'manifest.json'),'utf8'))
    const pinnedTemplate = JSON.parse(readFileSync(join(folder,'template.json'),'utf8'))
    expect(manifest.templateId).toBe(march.controls.templateId)
    const pinnedChart = pinnedTemplate.charts.find((chart: {id?: string}) => chart.id === march.controls.charts[0].id)
    expect(pinnedChart.variant).toBe('horizontal')
    expect(pinnedChart.data.transform.at(-1)).toEqual({type:'limit',value:10})
    expect(readFileSync(html,'utf8')).toContain('Top 10')
    await page.context().setOffline(true)
    await page.goto(pathToFileURL(html).href)
    await expect(page.locator('body')).toContainText(/2,?010/)
    await page.emulateMedia({media:'print'})
    await expect(page.locator('svg').first()).toBeVisible()
    const january=join(root,'.miao-viewer','recurring',project.id,'runs','2026-01-01')
    expect(readFileSync(join(january,'report.html'),'utf8')).toContain('Top 10')
  } finally { server.child.kill(); rmSync(root,{recursive:true,force:true}) }
})
