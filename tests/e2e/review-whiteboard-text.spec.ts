import { test, expect } from '@playwright/test'
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

test('edits and saves multiline text in new and existing notes and shapes', async ({ page }) => {
  const root = mkdtempSync(join(tmpdir(), 'miao-whiteboard-text-'))
  const child = spawn(process.execPath, [resolve('packages/miao-viz-cli/dist/cli.cjs'), 'review', 'serve', '--port', '0', '--artifact-root', root], { env: { ...process.env, MIAO_VISION_HOME: join(root, 'home') }, stdio: ['ignore', 'pipe', 'pipe'] })
  try {
    const url = await new Promise<string>((done, fail) => {
      let output = ''
      child.stdout.on('data', chunk => { output += chunk; const match = output.match(/http:\/\/127\.0\.0\.1:\d+\//); if (match) done(match[0]) })
      child.on('error', fail)
      child.on('exit', code => fail(new Error(`Viewer exited: ${code}`)))
    })
    await page.goto(url)
    const id = await page.evaluate(async () => {
      const response = await fetch('/api/whiteboards', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: 'Text test', template: 'blank' }) })
      return (await response.json()).value.document.id
    })
    await page.goto(url + 'whiteboard/' + id)
    await expect(page.locator('html')).toHaveAttribute('data-whiteboard-geometry', 'ready')
    const box = (await page.locator('#editor').boundingBox())!
    await page.locator('[data-tool="note"]').click()
    await page.mouse.click(box.x + 300, box.y + 220)
    const note = page.locator('.node.note')
    const noteText = note.locator('[data-text]')
    await expect(noteText).toBeFocused()
    await page.keyboard.type('hello world')
    await page.keyboard.press('Enter')
    await page.keyboard.type('second line')
    await page.locator('#title').click()
    await expect.poll(async () => page.evaluate(async id => (await (await fetch('/api/whiteboards/' + id)).json()).value.document.nodes.find((n: { type: string }) => n.type === 'note')?.text, id)).toBe('hello world\nsecond line')
    await page.locator('#shapeMenuToggle').click()
    await page.locator('[data-shape-kind="rect"]').click()
    await page.mouse.move(box.x + 540, box.y + 180)
    await page.mouse.down()
    await page.mouse.move(box.x + 720, box.y + 310, { steps: 4 })
    await page.mouse.up()
    const shape = page.locator('.node.shape')
    const shapeText = shape.locator('[data-text]')
    await expect(shapeText).toBeFocused()
    await page.keyboard.type('shape text')
    await page.keyboard.press('Enter')
    await page.keyboard.type('another line')
    await page.locator('#title').click()
    await expect.poll(async () => page.evaluate(async id => (await (await fetch('/api/whiteboards/' + id)).json()).value.document.nodes.find((n: { type: string }) => n.type === 'shape')?.text, id)).toBe('shape text\nanother line')
    await page.reload()
    await expect(noteText).toHaveText('hello world\nsecond line')
    await expect(shapeText).toHaveText('shape text\nanother line')
    for (const node of [note, shape]) {
      const bounds = (await node.boundingBox())!
      await page.mouse.dblclick(bounds.x + 8, bounds.y + 8, { delay: 80 })
      await expect(node.locator('[data-text]')).toBeFocused()
      await page.locator('#title').click()
    }
  } finally {
    child.kill()
    rmSync(root, { recursive: true, force: true })
  }
})
