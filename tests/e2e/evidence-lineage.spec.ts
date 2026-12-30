import { test, expect } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

function renderEvidenceReport(): string {
  const dir = mkdtempSync(join(tmpdir(), 'miao-evidence-e2e-'))
  const input = resolve('test_data/report_workflow_sales.csv')
  const context = join(dir, 'context.json')
  const spec = join(dir, 'report.yaml')
  const html = join(dir, 'report.html')
  const run = (args: string[]) => execFileSync(process.execPath, ['scripts/miao-viz.mjs', ...args], { encoding: 'utf8' })
  run(['data', 'analyze', input, '--intent', 'sales performance', '--output', context])
  run(['spec', 'block', 'instantiate', 'trend-ranking', '--context', context, '--output', spec])
  run(['render', 'report', '--input', input, '--spec', spec, '--context', context, '--output', html])
  return html
}

test('evidence drawer is accessible and print appendix remains visible', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(pathToFileURL(renderEvidenceReport()).href)

  const triggers = page.locator('.evidence-trigger')
  await expect(triggers.first()).toBeVisible()
  await triggers.first().click()
  const drawer = page.locator('#miao-evidence-drawer')
  await expect(drawer).toBeVisible()
  await expect(drawer).toContainText('How this result was calculated')
  await expect(drawer).toContainText('Verified: the displayed value matches the source calculation.')
  await expect(drawer.locator('details')).not.toHaveAttribute('open', '')
  await expect(drawer).toContainText('Current view')
  await expect(drawer).toContainText('Rows before → after filtering')
  await expect(drawer).toContainText('Business definition')
  await page.keyboard.press('Escape')
  await expect(drawer).toBeHidden()
  await expect(triggers.first()).toBeFocused()

  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('.evidence-appendix')).toBeVisible()
  await expect(drawer).toBeHidden()
  expect(errors).toEqual([])
})

test('sales evidence carries confirmed refund and duplicate preparation counts', async ({ page }) => {
  const dir = mkdtempSync(join(tmpdir(), 'miao-sales-evidence-'))
  const input = resolve('test_data/evaluation/sales/1.csv')
  const prepared = join(dir, 'prepared.json'), lineage = join(dir, 'prepared-lineage.json')
  const context = join(dir, 'context.json'), spec = join(dir, 'report.yaml'), html = join(dir, 'report.html')
  const policy = join(dir, 'policy.json')
  const run = (args: string[]) => execFileSync(process.execPath, ['scripts/miao-viz.mjs', ...args], { encoding: 'utf8' })
  writeFileSync(policy, JSON.stringify({ statusField: '状态', excludeStatuses: ['退款'], orderIdField: '订单编号' }))
  run(['data', 'prepare', input, '--policy', policy, '--output', prepared, '--lineage-output', lineage])
  run(['data', 'analyze', prepared, '--preparation-lineage', lineage, '--intent', '按地区实付金额排名', '--output', context])
  run(['spec', 'block', 'instantiate', 'snapshot-ranking', '--context', context, '--output', spec])
  run(['render', 'report', '--input', prepared, '--spec', spec, '--context', context, '--output', html])

  await page.goto(pathToFileURL(html).href)
  await expect(page.locator('body')).toContainText('670')
  await page.locator('.evidence-trigger').first().click()
  const drawer = page.locator('#miao-evidence-drawer')
  await expect(drawer).toContainText('13 → 11 prepared (1 excluded, 1 duplicates)')
  await expect(drawer).toContainText('11 → 11 after evidence filters')
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('.evidence-appendix')).toBeVisible()
})
