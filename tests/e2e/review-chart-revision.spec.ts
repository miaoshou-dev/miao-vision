import { test, expect } from '@playwright/test'
import { spawn, execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import * as YAML from 'yaml'

test('previews and publishes scoped chart sort and encoding candidates', async ({ page }) => {
  test.setTimeout(90000)
  const root = mkdtempSync(join(tmpdir(), 'miao-chart-revision-'))
  const source = join(root, 'spec.json'), input = join(root, 'sales.csv'), output = join(root, 'deck.html')
  const data = 'category,amount,profit\nA,4,2\nB,8,1\nC,6,3\n'
  writeFileSync(input, data)
  writeFileSync(source, JSON.stringify({ title: 'Charts', slides: [{ layout: 'chart-full', title: 'Sales', charts: [{ id: 'sales', type: 'bar', title: 'Sales', data: { transform: [{ type: 'sort', field: 'amount', order: 'desc' }] }, encoding: { x: { field: 'category' }, y: { field: 'amount' } } }] }] }))
  const cli = resolve('packages/miao-viz-cli/dist/cli.cjs')
  const child = spawn(process.execPath, [cli, 'review', 'serve', '--port', '0', '--artifact-root', root], { stdio: ['ignore', 'pipe', 'pipe'] })
  try {
    const url = await new Promise<string>((done, reject) => { let out = ''; child.stdout.on('data', chunk => { out += chunk; const found = out.match(/http:\/\/127\.0\.0\.1:\d+\//); if (found) done(found[0]) }); child.on('error', reject); child.on('exit', code => reject(new Error(`Viewer exited: ${code}`))) })
    await promisify(execFile)(process.execPath, [cli, 'render', 'deck', '--input', input, '--spec', source, '--limit', '2', '--theme', 'magazine', '--output', output, '--review-url', url, '--review-run-id', 'chart-parent'])
    await page.goto(url); await expect(page.locator('#versions')).toBeVisible(); await page.locator('#openDeckEditor').click()
    const chart = page.frameLocator('#editReport iframe').locator('[data-chart-index="0"]').first()
    await expect(chart).toHaveAttribute('data-miao-review-target', /chart/)
    await chart.click(); await page.getByRole('button', { name: '问 Agent' }).click()
    await page.locator('#conversationInput').fill('按金额升序排序'); await page.getByRole('button', { name: '发送', exact: true }).click()
    await expect(page.locator('#conversationMessages')).toContainText('等待图表候选')
    const first = await page.evaluate(async () => (await (await fetch('/api/conversation?runId=chart-parent')).json()).value.find((item: { chartRevision?: unknown }) => item.chartRevision))
    expect(first.chartRevision.sortFields).toContain('amount')
    const propose = async (id: string, operation: object) => page.evaluate(async ({ id, operation }) => {
      const post = (path: string, body: unknown) => fetch('/api/conversation/' + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
      await post('take', { id }); const response = await post('propose-chart', { id, operation, explanation: '按要求调整图表' }); return { status: response.status, body: await response.json() }
    }, { id, operation })
    const prior = await propose(first.id, { type: 'sort', field: 'profit', order: 'asc' })
    expect(prior.status).toBe(200)
    const candidate = await propose(first.id, { type: 'sort', field: 'amount', order: 'asc' })
    expect(candidate.status).toBe(200)
    const oldDigest = prior.body.value.chartRevision.candidate.digest
    const stale = await page.evaluate(async ({ id, digest }) => { const image = await fetch('/api/conversation/chart-preview?id=' + id + '&digest=' + digest); const response = await fetch('/api/conversation/confirm-chart', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id, digest }) }); return { image: image.status, confirmation: response.status } }, { id: first.id, digest: oldDigest })
    expect(stale).toEqual({ image: 404, confirmation: 400 })
    await expect(page.locator('#conversationMessages')).toContainText('排序：amount desc → amount asc', { timeout: 30000 })
    const preview = page.getByAltText('图表候选预览'); await expect(preview).toBeVisible(); await expect.poll(() => preview.evaluate((node: HTMLImageElement) => node.naturalWidth)).toBeGreaterThan(0)
    writeFileSync(input, data.replace('A,4,2', 'A,40,2'))
    await page.getByRole('button', { name: '确认图表候选并生成版本' }).click()
    await expect(page.locator('#conversationError')).toContainText('数据', { timeout: 30000 })
    expect(await page.evaluate(async () => (await (await fetch('/api/runs')).json()).value)).toHaveLength(1)
    writeFileSync(input, data)
    await page.getByRole('button', { name: '确认图表候选并生成版本' }).click()
    await expect(page.locator('#conversationMessages')).toContainText('已完成', { timeout: 30000 })
    const published = await page.evaluate(async (id: string) => (await (await fetch('/api/conversation')).json()).value.find((item: { id: string }) => item.id === id).chartRevision.childRunId, first.id)
    const version = await page.evaluate(async (id: string) => (await (await fetch('/api/runs/' + id)).json()).value, published)
    expect(version.parentRunId).toBe('chart-parent')
    expect(version.artifact.composition.sourceOptions).toMatchObject({ limit: 2, theme: 'magazine' })
    expect(YAML.parse(readFileSync(version.artifact.composition.sourceSpecPath, 'utf8')).slides[0].charts[0].data.transform[0].order).toBe('asc')
    expect(readFileSync(source, 'utf8')).toContain('desc')
    await page.locator('#deckAskAgent').click(); await page.frameLocator('#editReport iframe').locator('[data-chart-index="0"]').first().click(); await page.getByRole('button', { name: '问 Agent' }).click()
    await page.locator('#conversationInput').fill('将数值字段改为利润'); await page.getByRole('button', { name: '发送', exact: true }).click()
    await expect(page.locator('#conversationMessages')).toContainText('等待图表候选')
    const second = await page.evaluate(async (runId: string) => (await (await fetch('/api/conversation?runId=' + runId)).json()).value.find((item: { runId: string; chartRevision?: unknown }) => item.runId === runId && item.chartRevision), published)
    const mapped = await propose(second.id, { type: 'encoding', channel: 'y', field: 'profit' })
    expect(mapped.status).toBe(200)
    await expect(page.locator('#conversationMessages')).toContainText('字段映射 y：amount → profit', { timeout: 30000 })
    await page.getByRole('button', { name: '确认图表候选并生成版本' }).click()
    await expect.poll(async () => page.evaluate(async (id: string) => (await (await fetch('/api/conversation')).json()).value.find((item: { id: string }) => item.id === id).chartRevision.state, second.id), { timeout: 30000 }).toBe('completed')
    const lastId = await page.evaluate(async (id: string) => (await (await fetch('/api/conversation')).json()).value.find((item: { id: string }) => item.id === id).chartRevision.childRunId, second.id)
    const last = await page.evaluate(async (id: string) => (await (await fetch('/api/runs/' + id)).json()).value, lastId)
    expect(last.parentRunId).toBe(published)
    expect(YAML.parse(readFileSync(last.artifact.composition.sourceSpecPath, 'utf8')).slides[0].charts[0].encoding.y.field).toBe('profit')
    expect(readFileSync(last.artifact.primaryPath, 'utf8')).toContain('profit')
  } finally { child.kill('SIGTERM'); rmSync(root, { recursive: true, force: true }) }
})
