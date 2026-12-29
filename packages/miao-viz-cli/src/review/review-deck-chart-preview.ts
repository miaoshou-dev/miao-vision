import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { launchExportBrowser } from '../../../../skills/miao-vision/scripts/export-runtime.mjs'

/** Capture only the selected chart from a validated, unpublished candidate Deck. */
export async function renderChartPreview(html: string, image: string, slideIndex: number, chartIndex: number): Promise<string> {
  const browser = await launchExportBrowser()
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
    await page.goto(pathToFileURL(html).href, { waitUntil: 'networkidle', timeout: 30000 })
    await page.evaluate((index: number) => {
      document.querySelectorAll('.slide').forEach((slide, i) => slide.classList.toggle('active', i === index))
      const style = document.createElement('style'); style.textContent = '.slide{transition:none!important}'; document.head.appendChild(style)
    }, slideIndex)
    await page.evaluate(() => document.fonts.ready)
    const chart = page.locator('.slide').nth(slideIndex).locator(`[data-chart-index="${chartIndex}"]`).first()
    if (await chart.count() !== 1) throw new Error('无法定位候选预览中的图表。')
    await chart.screenshot({ path: image, timeout: 30000 })
    return createHash('sha256').update(readFileSync(image)).digest('hex')
  } finally { await browser.close() }
}
