import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'

const compatibility = JSON.parse(readFileSync(new URL('../../skills/miao-vision/cli-compatibility.json', import.meta.url), 'utf8'))

test('landing page routes visitors into the first Report path', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'CSV / Excel → 业务报告' })).toBeVisible()
  await expect(page.getByRole('link', { name: '生成第一份报告' })).toHaveAttribute('href', '#first-report')
  await expect(page.getByRole('link', { name: '查看真实报告' })).toHaveAttribute('href', '#report-example')
  await expect(page.getByRole('link', { name: '打开示例报告' })).toHaveAttribute('href', '/examples/report.html')
  await expect(page.getByRole('link', { name: '下载样例数据' })).toHaveAttribute('href', '/examples/sales.csv')
})

test('install router exposes one clear path per host', async ({ page }) => {
  await page.goto('/#install')
  const tabs = page.getByRole('tab')
  await expect(tabs).toHaveCount(4)
  const options = [
    { label: 'Codex 插件', command: '下载 miao-vision-plugin.zip，并通过 Codex Plugin 面板安装' },
    { label: 'Claude Code 插件', command: 'claude plugin install miao-vision@miao-vision' },
    { label: 'OpenClaw 技能', command: '下载并安装 miao-vision-skill.zip' },
    { label: 'npx 技能', command: 'npx skills add miaoshou-dev/miao-vision -g -a codex -y' }
  ] as const
  for (const { label, command } of options) {
    const tab = page.getByRole('tab', { name: label, exact: true })
    await tab.click()
    await expect(tab).toHaveAttribute('aria-selected', 'true')
    const panel = page.getByRole('tabpanel', { name: label })
    await expect(panel).toContainText(command)
  }
  await expect(page.getByRole('link', { name: '查看稳定版本与校验和' })).toHaveAttribute('href', `https://github.com/miaoshou-dev/miao-vision/releases/download/${compatibility.releaseTag}`)
})

test('primary actions remain usable at a 390px viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await expect(page.getByRole('link', { name: '生成第一份报告' })).toBeVisible()
  await expect(page.getByRole('link', { name: '查看真实报告' })).toBeVisible()
  await expect(page.getByRole('heading', { name: '选择你的环境' })).not.toBeVisible()
  const dimensions = await page.evaluate(() => ({ body: document.body.scrollWidth, viewport: window.innerWidth }))
  expect(dimensions.body).toBeLessThanOrEqual(dimensions.viewport)
})
