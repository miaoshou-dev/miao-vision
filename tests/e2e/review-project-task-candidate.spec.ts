import { test, expect } from '@playwright/test'
import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

test('project task candidate is scoped and publishes regenerated evidence only after confirmation', async ({ page }) => {
  test.setTimeout(120000)
  const root = mkdtempSync(join(tmpdir(), 'project-task-candidate-'))
  const child = spawn(process.execPath, [resolve('packages/miao-viz-cli/dist/cli.cjs'), 'review', 'serve', '--port', '0', '--artifact-root', root], { stdio: ['ignore', 'pipe', 'pipe'] })
  try {
    const url = await new Promise<string>((done, reject) => { let out = ''; child.stdout.on('data', chunk => { out += chunk; const found = out.match(/http:\/\/127\.0\.0\.1:\d+\//); if (found) done(found[0]) }); child.on('error', reject); child.on('exit', code => reject(Error('Viewer exited: ' + code))) })
    await page.goto(url)
    await page.locator('#backHome').click()
    await page.locator('[data-create="project"]').click()
    await page.locator('[name=input]').fill(resolve('test_data/project_reports/normal-1.csv'))
    await page.locator('[name=intent]').fill('项目进展')
    await page.locator('[name=projectConfig]').fill(resolve('test_data/project_reports/config.json'))
    await page.locator('[name=periodStart]').fill('2026-10-01'); await page.locator('[name=periodEnd]').fill('2026-10-07')
    await page.locator('#submitCreate').click(); await expect(page.locator('#home')).toBeHidden({ timeout: 45000 })
    const run = await page.evaluate(async () => (await (await fetch('/api/runs')).json()).value[0])
    const before = readFileSync(run.artifact.primaryPath, 'utf8')
    await page.locator('[data-view="canvas"]').click()
    await page.getByRole('button', { name: '选择任务 视觉设计' }).click()
    await expect(page.locator('#conversationScope')).toContainText('T2')
    await page.locator('#conversationInput').fill('将负责人改为王')
    await page.locator('#conversationSend').click()
    await expect(page.locator('#conversationMessages')).toContainText('等待任务候选')
    const proposal = await page.evaluate(async runId => {
      const messages = (await (await fetch('/api/conversation?runId=' + runId)).json()).value
      const message = messages.find((item: { taskRevision?: unknown }) => item.taskRevision)
      const post = async (path: string, body: unknown) => { const r = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); return { status: r.status, body: await r.json() } }
      await post('/api/conversation/take', { id: message.id })
      const result = await post('/api/conversation/propose-task', { id: message.id, changes: { owner: '王', status: 'blocked' }, explanation: '更新负责人和状态' })
      return { message, result }
    }, run.runId)
    expect(proposal.message.targets[0]).toMatchObject({ kind: 'projectTask', id: 'T2' })
    expect(proposal.result.status).toBe(200)
    await expect(page.locator('#conversationMessages')).toContainText('owner：陈 → 王')
    expect(readFileSync(run.artifact.primaryPath, 'utf8')).toBe(before)
    const sourceInput = run.artifact.composition.sourceInputPath, originalInput = readFileSync(sourceInput, 'utf8')
    writeFileSync(sourceInput, originalInput.replace('视觉设计', '来源已改变'))
    await page.getByRole('button', { name: '确认任务候选并生成版本' }).click()
    await expect(page.locator('#conversationError')).toContainText('来源已变化')
    expect(await page.evaluate(async () => (await (await fetch('/api/runs')).json()).value)).toHaveLength(1)
    writeFileSync(sourceInput, originalInput)
    await page.getByRole('button', { name: '确认任务候选并生成版本' }).click()
    await expect.poll(async () => page.evaluate(async id => (await (await fetch('/api/conversation')).json()).value.find((x: { id: string }) => x.id === id)?.taskRevision?.state, proposal.message.id), { timeout: 45000 }).toBe('completed')
    const version = await page.evaluate(async id => { const msg = (await (await fetch('/api/conversation')).json()).value.find((x: { id: string }) => x.id === id); return (await (await fetch('/api/runs/' + msg.taskRevision.childRunId)).json()).value }, proposal.message.id)
    expect(version.parentRunId).toBe(run.runId)
    expect(readFileSync(version.artifact.primaryPath, 'utf8')).toContain('王')
    const snapshot = await page.evaluate(async id => (await (await fetch('/api/runs/' + id + '/snapshot')).json()).value, version.runId)
    expect(snapshot.tasks.find((x: { task_id: string }) => x.task_id === 'T2').owner).toBe('王')
    expect(snapshot.tasks.find((x: { task_id: string }) => x.task_id === 'T2').status).toBe('blocked')
    const context = JSON.parse(readFileSync(version.artifact.composition.sourceContextPath, 'utf8'))
    const states = context.value.evidence.find((item: { id: string }) => item.id === 'project_states').rows
    expect(states.find((item: { status: string }) => item.status === 'blocked').count).toBe(1)
  } finally { child.kill('SIGTERM'); rmSync(root, { recursive: true, force: true }) }
})
