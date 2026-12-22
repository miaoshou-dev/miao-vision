import { test, expect } from '@playwright/test'
import { spawn } from 'node:child_process'
import { McpProcessClient } from '../../packages/miao-vision-pi/extensions/mcp-client.mjs'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

test('creates a report from the real template catalogue and opens its Viewer run', async ({ page, request }) => {
  test.setTimeout(60000)
  const root = mkdtempSync(join(tmpdir(), 'miao-home-e2e-'))
  const child = spawn(process.execPath, [resolve('packages/miao-viz-cli/dist/cli.cjs'), 'review', 'serve', '--port', '0', '--artifact-root', root], { stdio: ['ignore', 'pipe', 'pipe'] })
  try {
    const url = await new Promise<string>((resolveUrl, reject) => {
      let output = ''
      child.stdout.on('data', chunk => { output += chunk; const match = output.match(/http:\/\/127\.0\.0\.1:\d+\//); if (match) resolveUrl(match[0]) })
      child.on('error', reject)
      child.on('exit', code => reject(new Error(`Viewer exited: ${code}`)))
    })
    const blocked = await request.post(`${url}api/create`, { headers: { Origin: 'http://example.com' }, data: {} })
    expect(blocked.status()).toBe(403)
    await page.goto(url)
    await expect(page.getByRole('heading', { name: '你的作品，触手可及。' })).toBeVisible()
    await expect(page.locator('.template-card').first()).toBeVisible()
    await page.locator('[data-create="deck"]').click()
    await page.getByRole('button', { name: '保存草稿' }).click()
    await expect(page.getByRole('button', { name: /演示文稿 · 草稿/ })).toBeVisible()
    await page.reload()
    await page.getByRole('button', { name: /演示文稿 · 草稿/ }).click()
    await expect(page.getByRole('heading', { name: '创建演示文稿' })).toBeVisible()
    await page.getByRole('button', { name: '取消' }).click()
    await page.locator('[data-create="report"]').click()
    await page.locator('[name="input"]').fill(resolve('test_data/report_workflow_sales.csv'))
    await page.locator('[name="intent"]').fill('sales comparison')
    await page.locator('[name="template"]').selectOption('composition-review')
    await page.getByRole('button', { name: '生成作品' }).click()
    await expect(page.locator('#home')).toBeHidden({ timeout: 45000 })
    await expect(page.locator('#artifactSelect option')).toHaveCount(1)
    await expect(page.locator('#leftReport iframe')).toBeVisible()
    await page.locator('[data-screen="edit"]').click()
    await expect(page.locator('#targets .target').first()).toBeVisible()
    await page.locator('#targets .target').first().click()
    await request.post(`${url}api/conversation/host`, { headers: { Origin: new URL(url).origin }, data: { session: 'test-pi-session' } })
    await expect(page.getByRole('button', { name: '绑定当前 Pi 会话' })).toBeVisible({ timeout: 5000 })
    await page.getByRole('button', { name: '绑定当前 Pi 会话' }).click()
    await expect(page.locator('#conversationHostStatus')).toHaveText('Pi 已连接')
    await page.locator('#conversationInput').fill('Explain the selected module')
    await page.locator('#conversationSend').click()
    await expect(page.locator('#conversationMessages')).toContainText('等待 Agent 读取')
    const mcpChild = spawn(process.execPath, [resolve('packages/miao-viz-cli/dist/cli.cjs'), 'review', 'mcp', '--review-url', url], { stdio: ['pipe', 'pipe', 'pipe'] })
    const client = new McpProcessClient(mcpChild)
    try {
      await client.initialize()
      const taken = await client.callTool('take_miao_vision_message', {})
      const message = JSON.parse(taken.content[0].text)
      expect(message).toMatchObject({ text: 'Explain the selected module', status: 'taken', targets: [expect.objectContaining({ path: expect.any(String) })] })
      await expect(page.locator('#conversationMessages')).toContainText('Agent 已接收', { timeout: 5000 })
      page.once('dialog', dialog => dialog.accept())
      await page.getByRole('button', { name: '重新排队' }).click()
      await expect(page.locator('#conversationMessages')).toContainText('等待 Agent 读取')
      const retaken = JSON.parse((await client.callTool('take_miao_vision_message', {})).content[0].text)
      expect(retaken.id).toBe(message.id)
      await client.callTool('reply_miao_vision_message', { id: message.id, reply: 'This is the selected module.' })
      await expect(page.locator('#conversationMessages')).toContainText('This is the selected module.', { timeout: 5000 })
    } finally { await client.close() }
    await page.getByRole('button', { name: '← 返回作品库' }).click()
    await expect(page.locator('.run-card').first()).toBeVisible()
  } finally { child.kill('SIGTERM'); rmSync(root, { recursive: true, force: true }) }
})
