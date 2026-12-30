import { test, expect } from '@playwright/test'
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

test('mind map edits, drags, arranges and exports its semantic tree', async ({ page }) => {
  const root = mkdtempSync(join(tmpdir(), 'miao-mindmap-'))
  const child = spawn(process.execPath, [resolve('packages/miao-viz-cli/dist/cli.cjs'), 'review', 'serve', '--port', '0', '--artifact-root', root], { env: { ...process.env, MIAO_VISION_HOME: join(root, 'home') }, stdio: ['ignore', 'pipe', 'pipe'] })
  try {
    const url = await new Promise<string>((done, fail) => { let output = ''; child.stdout.on('data', chunk => { output += chunk; const match = output.match(/http:\/\/127\.0\.0\.1:\d+\//); if (match) done(match[0]) }); child.on('error', fail); child.on('exit', code => fail(new Error(`Viewer exited: ${code}`))) })
    await page.goto(url)
    const id = await page.evaluate(async () => (await (await fetch('/api/whiteboards', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: 'Mind map', template: 'mindmap' }) })).json()).value.document.id)
    await page.goto(url + 'whiteboard/' + id)
    await expect(page.locator('[data-mindmap="root"]')).toHaveCount(1)
    await expect(page.locator('[data-mindmap="branch"]')).toHaveCount(3)
    await expect(page.locator('.node .author')).toHaveCount(0)
    await expect(page.locator('.edge-layer [data-connection-id]').first()).toHaveAttribute('d', / C /)
    await expect(page.locator('.edge-layer [marker-end]')).toHaveCount(0)
    const branch = page.locator('[data-mindmap="branch"]').first()
    const branchId = await branch.getAttribute('data-id')
    const original = await branch.boundingBox(); if (!original) throw Error('Missing branch')
    await page.mouse.move(original.x + original.width / 2, original.y + original.height / 2)
    await page.mouse.down(); await page.mouse.move(original.x + original.width / 2 + 60, original.y + original.height / 2 + 35, { steps: 5 }); await page.mouse.up()
    const moved = await branch.boundingBox(); expect(moved!.x).toBeGreaterThan(original.x + 20)
    await page.getByRole('button', { name: '添加子主题' }).click()
    const leaf = page.locator('[data-mindmap="leaf"] [data-text]')
    await expect(leaf).toBeFocused(); await page.keyboard.press('ControlOrMeta+A'); await page.keyboard.type('测试 child'); await page.keyboard.press('Enter'); await page.keyboard.type('second line'); await page.locator('#title').click()
    await expect.poll(async () => page.evaluate(async id => (await (await fetch('/api/whiteboards/' + id)).json()).value.document.nodes.find((n: { parentId?: string; text: string }) => n.parentId && n.text.includes('second line'))?.text, id)).toBe('测试 child\nsecond line')
    await page.getByRole('button', { name: '自动整理思维导图' }).click()
    const layout = await page.evaluate(async id => (await (await fetch('/api/whiteboards/' + id)).json()).value.document, id)
    await expect.poll(async () => page.evaluate(async ({ id, branchId }) => { const d = (await (await fetch('/api/whiteboards/' + id)).json()).value.document; const a = d.nodes.find((n: {id:string}) => n.id === branchId), b = d.nodes.find((n: {parentId:string}) => n.parentId === branchId); return !!b && b.x >= a.x + a.width + 100 }, { id, branchId })).toBe(true)
    expect(layout.nodes.length).toBeGreaterThanOrEqual(4)
    await page.reload(); await expect(page.locator('[data-mindmap="leaf"] [data-text]')).toContainText('second line')
    await page.locator('#exportToggle').click(); const download = page.waitForEvent('download'); await page.locator('#exportSvg').click(); const svg = readFileSync((await (await download).path())!, 'utf8'); expect(svg).toContain(' C '); expect(svg).not.toContain('marker-end='); expect(svg).toContain('second line')
    const beforeLegacy = await page.evaluate(async id => {
      const record = (await (await fetch('/api/whiteboards/' + id)).json()).value
      const doc = record.document
      doc.nodes.filter((n: { payload: { kind: string } }) => n.payload.kind === 'mindmap').forEach((n: { width: number; height: number }, index: number) => { n.width = 180; n.height = 88; if (index === 1) (n as { x?: number }).x = 600 })
      doc.connections.forEach((edge: { route: string; toHead?: string }) => { edge.route = 'elbow'; delete edge.toHead })
      const response = await fetch('/api/whiteboards/' + id, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ expectedRevision: record.revision, document: doc }) })
      if (!response.ok) throw Error(await response.text())
      return doc.nodes.map((n: { id: string; x: number; y: number }) => [n.id, n.x, n.y])
    }, id)
    await page.reload()
    const afterLegacy = await page.evaluate(async id => (await (await fetch('/api/whiteboards/' + id)).json()).value.document.nodes.map((n: { id: string; x: number; y: number }) => [n.id, n.x, n.y]), id)
    expect(afterLegacy).toEqual(beforeLegacy)
    await expect(page.locator('.edge-layer [data-connection-id]').first()).toHaveAttribute('d', / C /)
    await expect(page.locator('.edge-layer [marker-end]')).toHaveCount(0)
    await page.getByRole('button', { name: '自动整理思维导图' }).click()
    await expect.poll(async () => page.evaluate(async ({ id, branchId }) => { const d = (await (await fetch('/api/whiteboards/' + id)).json()).value.document; return d.nodes.find((n: { id: string }) => n.id === branchId).x }, { id, branchId })).not.toBe(600)
    const cyclePositions = await page.evaluate(async ({ id, branchId }) => {
      const record = (await (await fetch('/api/whiteboards/' + id)).json()).value
      record.document.nodes.find((n: { payload: { relation?: string } }) => n.payload.relation === 'root').parentId = branchId
      const response = await fetch('/api/whiteboards/' + id, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ expectedRevision: record.revision, document: record.document }) })
      if (!response.ok) throw Error(await response.text())
      return record.document.nodes.map((n: { x: number; y: number }) => [n.x, n.y])
    }, { id, branchId })
    await page.reload()
    await page.getByRole('button', { name: '自动整理思维导图' }).click()
    await expect(page.locator('#error')).toContainText('循环')
    const cycleAfter = await page.evaluate(async id => (await (await fetch('/api/whiteboards/' + id)).json()).value.document.nodes.map((n: { x: number; y: number }) => [n.x, n.y]), id)
    expect(cycleAfter).toEqual(cyclePositions)
  } finally { child.kill(); rmSync(root, { recursive: true, force: true }) }
})
