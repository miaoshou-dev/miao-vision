import { test, expect } from '@playwright/test'
import { execFile, spawn } from 'node:child_process'
import { promisify } from 'node:util'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import * as YAML from 'yaml'

test('report chart candidates preview and publish the exact field mapping', async ({ page }) => {
  test.setTimeout(90000)
  const root = mkdtempSync(join(tmpdir(), 'report-chart-')), cli = resolve('packages/miao-viz-cli/dist/cli.cjs')
  const input = join(root, 'data.csv'), spec = join(root, 'spec.json'), context = join(root, 'context.json'), output = join(root, 'report.html')
  writeFileSync(input, 'category,amount,profit\nA,4,2\nB,8,1\nC,6,3\n')
  writeFileSync(spec, JSON.stringify({ title: 'Sales', charts: [{ id: 'sales', type: 'bar', title: 'Sales', data: { transform: [{ type: 'sort', field: 'amount', order: 'desc' }] }, encoding: { x: { field: 'category' }, y: { field: 'amount' } } }] }))
  const command = (args: string[]) => promisify(execFile)(process.execPath, [cli, ...args])
  const child = spawn(process.execPath, [cli, 'review', 'serve', '--port', '0', '--artifact-root', root], { stdio: ['ignore', 'pipe', 'pipe'] })
  try {
    const url = await new Promise<string>((done, reject) => { let out = ''; child.stdout.on('data', chunk => { out += chunk; const found = out.match(/http:\/\/127\.0\.0\.1:\d+\//); if (found) done(found[0]) }); child.on('error', reject); child.on('exit', code => reject(Error('Viewer exited: ' + code))) })
    await command(['data', 'analyze', input, '--intent', 'compare sales', '--output', context])
    await command(['render', 'report', '--input', input, '--spec', spec, '--context', context, '--output', output, '--review-url', url, '--review-run-id', 'parent'])
    await page.goto(url); await page.locator('.tab[data-screen=edit]').click()
    await page.locator('#targets .target').filter({ has: page.locator('[data-advanced-path="charts[0]"]') }).click()
    await page.locator('#deckAgentRouteButton').click()
    await page.locator('#conversationInput').fill('将数值字段改为利润'); await page.locator('#conversationSend').click()
    await expect(page.locator('#conversationMessages')).toContainText('等待图表候选')
    const candidate = await page.evaluate(async () => {
      const msg = (await (await fetch('/api/conversation?runId=parent')).json()).value.find((item: { chartRevision?: unknown }) => item.chartRevision)
      const post = async (path: string, body: unknown) => { const response = await fetch('/api/conversation/' + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); return { status: response.status, body: await response.json() } }
      await post('take', { id: msg.id })
      const first = await post('propose-chart', { id: msg.id, operation: { type: 'sort', field: 'amount', order: 'asc' }, explanation: '升序' })
      const digest = first.body.value.chartRevision.candidate.digest
      const cancelled = await post('cancel-candidate', { id: msg.id, digest })
      const refused = await post('confirm-chart', { id: msg.id, digest })
      const next = await fetch('/api/conversation', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ runId: 'parent', text: '改用利润', targets: msg.targets, chartRevision: true, requestId: crypto.randomUUID() }) })
      const nextBody = await next.json(), id = nextBody.value.id
      await post('take', { id }); return { id, cancelled: cancelled.status, refused: refused.status, result: await post('propose-chart', { id, operation: { type: 'encoding', channel: 'y', field: 'profit' }, explanation: '使用利润字段' }) }
    })
    expect(candidate.cancelled).toBe(200); expect(candidate.refused).toBe(400)
    expect(candidate.result.status, JSON.stringify(candidate.result.body)).toBe(200)
    await expect(page.getByAltText('图表候选预览').last()).toBeVisible()
    expect(readFileSync(spec, 'utf8')).toContain('amount')
    await page.locator('.region-agent-toggle').click()
    await page.locator('#exportToggle').click()
    await page.locator('#exportMenu button').first().click()
    await expect(page.locator('#exportMenu')).toContainText('有尚未发布的候选')
    await page.locator('#exportToggle').click()
    await page.locator('.region-agent-toggle').click()
    await page.getByRole('button', { name: '确认图表候选并生成版本' }).click()
    await expect.poll(async () => page.evaluate(async id => (await (await fetch('/api/conversation')).json()).value.find((item: { id: string }) => item.id === id)?.chartRevision?.state, candidate.id), { timeout: 30000 }).toBe('completed')
    const version = await page.evaluate(async id => { const msg = (await (await fetch('/api/conversation')).json()).value.find((item: { id: string }) => item.id === id); return (await (await fetch('/api/runs/' + msg.chartRevision.childRunId)).json()).value }, candidate.id)
    expect(version.parentRunId).toBe('parent')
    expect(YAML.parse(readFileSync(version.artifact.composition.sourceSpecPath, 'utf8')).charts[0].encoding.y.field).toBe('profit')
  } finally { child.kill('SIGTERM'); rmSync(root, { recursive: true, force: true }) }
})
