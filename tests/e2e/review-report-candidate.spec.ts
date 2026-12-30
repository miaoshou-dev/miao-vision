import { test, expect } from '@playwright/test'
import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

test('report and project title candidates publish validated child versions', async ({ page }) => {
  test.setTimeout(120000)
  const root = mkdtempSync(join(tmpdir(), 'report-candidate-'))
  const child = spawn(process.execPath, [resolve('packages/miao-viz-cli/dist/cli.cjs'), 'review', 'serve', '--port', '0', '--artifact-root', root], { stdio: ['ignore', 'pipe', 'pipe'] })
  try {
    const url = await new Promise<string>((done, reject) => { let output = ''; child.stdout.on('data', chunk => { output += chunk; const match = output.match(/http:\/\/127\.0\.0\.1:\d+\//); if (match) done(match[0]) }); child.on('error', reject); child.on('exit', code => reject(Error('Viewer exited: ' + code))) })
    await page.goto(url)
    for (const kind of ['report', 'project']) {
      if (kind === 'project') await page.locator('#reportReviewHome').click()
      await page.locator('#backHome').click()
      await page.locator(`[data-create="${kind}"]`).click()
      await page.locator('[name=input]').fill(resolve(kind === 'project' ? 'test_data/project_reports/normal-1.csv' : 'test_data/report_workflow_sales.csv'))
      await page.locator('[name=intent]').fill(kind === 'project' ? '项目进展' : '销售分析')
      if (kind === 'project') { await page.locator('[name=projectConfig]').fill(resolve('test_data/project_reports/config.json')); await page.locator('[name=periodStart]').fill('2026-10-01'); await page.locator('[name=periodEnd]').fill('2026-10-07') }
      await page.locator('#submitCreate').click()
      await expect(page.locator('#home')).toBeHidden({ timeout: 45000 })
      const run = await page.evaluate(async () => (await (await fetch('/api/runs')).json()).value[0])
      const map = await page.evaluate(async id => (await (await fetch('/api/runs/' + id + '/spec-map')).json()).value, run.runId)
      const target = map.items.find((x: { kind: string }) => x.kind === 'title')
      expect(target).toBeTruthy()
      const original = readFileSync(run.artifact.primaryPath, 'utf8')
      const titleTarget = page.locator('#targets .target').filter({ has: page.locator('[data-advanced-path="title"]') }).first()
      await expect(titleTarget).toBeVisible()
      if (await titleTarget.getAttribute('aria-pressed') !== 'true') await titleTarget.click()
      await page.locator('#reportAskAgent').click()
      await page.locator('#conversationInput').fill('修改标题')
      await page.locator('#conversationSend').click()
      await expect(page.locator('#conversationMessages')).toContainText('等待文字候选')
      const messageId = await page.evaluate(async ({ runId, target }) => {
        const post = async (path: string, body: unknown) => { const r = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); const b = await r.json(); if (!r.ok) throw Error(b.message); return b.value }
        const messages = (await (await fetch('/api/conversation?runId=' + encodeURIComponent(runId))).json()).value
        const message = messages.find((item: { text: string }) => item.text === '修改标题')
        if (!message?.textRevision || message.targets[0].path !== target.path) throw Error('未创建标题候选请求')
        await post('/api/conversation/take', { id: message.id })
        await post('/api/conversation/propose-text', { id: message.id, value: '清晰的新标题', explanation: '改善标题' })
        return message.id
      }, { runId: run.runId, target })
      await expect(page.locator('#conversationMessages')).toContainText('候选：清晰的新标题')
      expect(readFileSync(run.artifact.primaryPath, 'utf8')).toBe(original)
      await page.getByRole('button', { name: '确认候选并生成版本' }).click()
      await expect.poll(async () => page.evaluate(async ({ runId, messageId }) => (await (await fetch('/api/conversation?runId=' + encodeURIComponent(runId))).json()).value.find((item: { id: string }) => item.id === messageId)?.textRevision?.state, { runId: run.runId, messageId }), { timeout: 30000 }).toBe('completed')
      const version = await page.evaluate(async ({ runId, messageId }) => { const msg = (await (await fetch('/api/conversation?runId=' + encodeURIComponent(runId))).json()).value.find((item: { id: string }) => item.id === messageId); return (await (await fetch('/api/runs/' + msg.textRevision.childRunId)).json()).value }, { runId: run.runId, messageId })
      expect(version.parentRunId).toBe(run.runId)
      expect(readFileSync(version.artifact.primaryPath, 'utf8')).toContain('清晰的新标题')
      await page.locator('#reportComposerClose').click()
      await page.locator('#reportPanelClose').click()
      await page.locator('#reportOpenProperties').click()
      const newTitle = page.locator('#targets .target').filter({ has: page.locator('[data-advanced-path="title"]') }).first()
      if (await newTitle.getAttribute('aria-pressed') !== 'true') await newTitle.click()
      await expect(page.locator('#directTitle')).toBeVisible()
      await page.locator('#directTitle').fill('直接保存的标题')
      await page.locator('#saveTitle').click()
      await expect.poll(async () => page.evaluate(async id => (await (await fetch('/api/runs')).json()).value.find((item: { parentRunId?: string }) => item.parentRunId === id)?.runId, version.runId), { timeout: 30000 }).toBeTruthy()
      const direct = await page.evaluate(async id => (await (await fetch('/api/runs')).json()).value.find((item: { parentRunId?: string }) => item.parentRunId === id), version.runId)
      expect(readFileSync(direct.artifact.primaryPath, 'utf8')).toContain('直接保存的标题')
    }
  } finally { child.kill('SIGTERM'); rmSync(root, { recursive: true, force: true }) }
})
