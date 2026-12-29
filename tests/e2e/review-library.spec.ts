import { test, expect } from '@playwright/test'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { spawn } from 'node:child_process'

test('opens an existing unregistered Viewer artifact from the home library', async ({ page }) => {
  const root = mkdtempSync(join(tmpdir(), 'miao-library-e2e-'))
  const directory = join(root, '.miao-viewer', 'saved-artifact')
  mkdirSync(directory, { recursive: true })
  writeFileSync(join(directory, 'artifact.html'), '<!doctype html><html><head><title>Saved viewer artifact</title></head><body>Existing artifact</body></html>')
  const child = spawn(process.execPath, [resolve('packages/miao-viz-cli/dist/cli.cjs'), 'review', 'serve', '--port', '0', '--artifact-root', root], { stdio: ['ignore', 'pipe', 'pipe'] })
  try {
    const url = await new Promise<string>((resolveUrl, reject) => {
      let output = ''
      child.stdout.on('data', chunk => { output += chunk; const match = output.match(/http:\/\/127\.0\.0\.1:\d+\//); if (match) resolveUrl(match[0]) })
      child.on('error', reject)
      child.on('exit', code => reject(new Error(`Viewer exited: ${code}`)))
    })
    await page.goto(url)
    if (!(await page.locator('#home').isVisible())) await page.locator('#backHome').click()
    await expect(page.locator('#home')).toBeVisible()
    await expect(page.locator('.template-card').first()).toContainText('静态对比与排名')
    await expect(page.getByRole('button', { name: /Saved viewer artifact/ })).toBeVisible()
    const embeddedHasReturnLink = await page.evaluate(() => new Promise<boolean>(resolveEmbedded => {
      const frame = document.createElement('iframe')
      frame.src = '/artifacts/.miao-viewer/saved-artifact/artifact.html'
      frame.onload = () => resolveEmbedded(!frame.contentDocument?.querySelector('[aria-label="返回作品库"]'))
      document.body.append(frame)
    }))
    expect(embeddedHasReturnLink).toBe(true)
    const [artifactPage] = await Promise.all([
      page.context().waitForEvent('page'),
      page.getByRole('button', { name: /Saved viewer artifact/ }).click()
    ])
    expect(artifactPage.url()).toContain('returnTo=%2F%3Fview%3Dlibrary')
    await expect(artifactPage.getByText('Existing artifact')).toBeVisible()
    await artifactPage.getByRole('link', { name: '返回作品库' }).click()
    await expect(artifactPage.getByRole('heading', { name: '工作台' })).toBeVisible()
    await artifactPage.close()
    await page.route('**/api/runs', async route => {
      if (route.request().method() !== 'GET') return route.continue()
      await route.fulfill({ json: { ok: true, value: [
        { runId: 'poster', kind: 'report', title: 'report artifact', status: 'ready', artifact: { composition: { title: { title: 'Poster metadata' }, poster: [{ kind: 'posterTitle', title: '咖啡销量海报' }] } } },
        { runId: 'report', kind: 'report', title: 'report artifact', status: 'ready', artifact: { composition: { title: { title: '季度销售报告' } } } },
        { runId: 'deck', kind: 'deck', title: 'deck artifact', status: 'ready', artifact: { composition: { title: { title: '项目演示' } } } },
        { runId: 'project', kind: 'report', title: 'report artifact', status: 'ready', artifact: { composition: { title: { title: '项目进度' }, sourceProjectConfigPath: '/tmp/config.json' } } }
      ] } })
    })
    await page.reload()
    if (!(await page.locator('#home').isVisible())) await page.locator('#backHome').click()
    await expect(page.locator('.run-card').filter({ hasText: '咖啡销量海报' })).toBeVisible()
    await expect(page.locator('.run-card').filter({ hasText: '季度销售报告' })).toBeVisible()
    await expect(page.locator('.run-card').filter({ hasText: '项目演示' })).toBeVisible()
    await page.locator('#homeRunSearch').fill('咖啡销量')
    await expect(page.locator('.run-card:visible')).toHaveCount(1)
    await page.locator('#homeRunSearch').fill('')
    await page.locator('.home-filter[data-filter="poster"]').click()
    await expect(page.locator('.run-card:visible')).toHaveCount(1)
    await expect(page.locator('.run-card:visible')).toContainText('咖啡销量海报')
    await page.locator('.home-filter[data-filter="project"]').click()
    await expect(page.locator('.run-card:visible')).toContainText('项目进度')
  } finally {
    child.kill('SIGTERM')
    rmSync(root, { recursive: true, force: true })
  }
})
