import { pathToFileURL } from 'node:url'
import { launchExportBrowser } from '../../../../skills/miao-vision/scripts/export-runtime.mjs'

/** Inspect text on changed slides at the deck's native 1280 × 720 layout. */
export async function checkDeckTextOverflow(path: string, slideIndexes: number[]): Promise<void> {
  const browser = await launchExportBrowser()
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
    await page.goto(pathToFileURL(path).href, { waitUntil: 'networkidle', timeout: 30000 })
    await page.evaluate(() => document.fonts.ready)
    const overflow = await page.evaluate((indexes: number[]) => {
      const slides = [...document.querySelectorAll<HTMLElement>('.slide')]
      return indexes.filter(index => {
        const slide = slides[index]
        if (!slide) return true
        const bounds = slide.getBoundingClientRect()
        const nodes = slide.querySelectorAll<HTMLElement>('.slide-title, .slide-cover h1, .slide-cover .sub, .slide-cover .meta, .slide-claim, .slide-pts li, .slide-annotation, .slide-metrics, [data-miao-chart]')
        return [...nodes].some(node => {
          const rect = node.getBoundingClientRect()
          if (rect.left < bounds.left - 1 || rect.right > bounds.right + 1 || rect.top < bounds.top - 1 || rect.bottom > bounds.bottom - 38) return true
          for (let ancestor = node.parentElement; ancestor && ancestor !== slide; ancestor = ancestor.parentElement) {
            const style = getComputedStyle(ancestor), clip = ancestor.getBoundingClientRect()
            if (/(hidden|clip)/.test(style.overflow + style.overflowX + style.overflowY) && (rect.left < clip.left - 1 || rect.right > clip.right + 1 || rect.top < clip.top - 1 || rect.bottom > clip.bottom + 1)) return true
          }
          return false
        })
      })
    }, [...new Set(slideIndexes)])
    if (overflow.length) throw new Error(`第 ${overflow.map(index => index + 1).join('、')} 页文字超出页面或被裁切，请缩短后重试；草稿仍保留。`)
  } finally { await browser.close() }
}
