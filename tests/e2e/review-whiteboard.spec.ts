import { test, expect } from '@playwright/test'
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

// @lat: [[tests#Viewer Whiteboard#Creates and edits a native Whiteboard]]
test('creates, edits, imports, and scales a native Whiteboard', async ({ page }) => {
  test.setTimeout(60000)
  const root = mkdtempSync(join(tmpdir(), 'miao-whiteboard-e2e-'))
  const child = spawn(process.execPath, [resolve('packages/miao-viz-cli/dist/cli.cjs'), 'review', 'serve', '--port', '0', '--artifact-root', root], { stdio: ['ignore', 'pipe', 'pipe'] })
  try {
    const url = await new Promise<string>((resolveUrl, reject) => {
      let output = ''
      child.stdout.on('data', chunk => { output += chunk; const match = output.match(/http:\/\/127\.0\.0\.1:\d+\//); if (match) resolveUrl(match[0]) })
      child.on('error', reject)
      child.on('exit', code => reject(new Error(`Viewer exited: ${code}`)))
    })
    await page.goto(url)
    await page.locator('#openLibrary').click()
    await page.locator('[data-whiteboard-create]').click()
    await page.getByLabel('白板名称').fill('手测白板')
    await page.locator('#whiteboardTemplate').selectOption('mindmap')
    await page.getByRole('button', { name: '创建白板' }).click()
    await expect(page.locator('.board-title')).toHaveValue('手测白板')
    await expect(page.locator('.node.note')).toHaveCount(4)
    await expect(page.locator('html')).toHaveAttribute('data-whiteboard-geometry', 'ready')
    await expect(page.locator('.edge-layer path[marker-end]')).toHaveCount(3)
    await page.locator('#fit').click()
    const toolbarBox = await page.locator('#toolbar').boundingBox()
    expect(toolbarBox).not.toBeNull()
    expect(toolbarBox!.width).toBeLessThanOrEqual((await page.locator('#editor').boundingBox())!.width - 20)
    await expect(page.locator('#toolbar button[data-tool="note"]')).toHaveAttribute('title', '便签 N')
    const firstNode = await page.locator('.node.note').nth(0).boundingBox()
    const secondNode = await page.locator('.node.note').nth(1).boundingBox()
    const firstNodeId = await page.locator('.node.note').nth(0).getAttribute('data-id')
    const secondNodeId = await page.locator('.node.note').nth(1).getAttribute('data-id')
    if (!firstNode || !secondNode || !firstNodeId || !secondNodeId) throw Error('Mindmap nodes are not positioned for a connection test.')
    await page.locator('#connect').click()
    await expect(page.locator('#toolHint')).toContainText('拖动')
    await page.mouse.move(firstNode.x + firstNode.width / 2, firstNode.y + firstNode.height / 2)
    await page.mouse.down()
    await page.mouse.move(secondNode.x + secondNode.width / 2, secondNode.y + secondNode.height / 2, { steps: 5 })
    await expect(page.locator('#connectionPreview')).toBeVisible()
    await expect(page.locator('#connectionPreview > path')).toHaveAttribute('d', /^M /)
    await expect(page.locator('.node[data-id="' + secondNodeId + '"]')).toHaveClass(/connect-target/)
    await page.mouse.up()
    await expect(page.locator('.edge-layer path[marker-end]')).toHaveCount(4)
    await expect.poll(async () => page.evaluate(async () => {
      const id = location.pathname.split('/').at(-1)!
      const record = await (await fetch('/api/whiteboards/' + encodeURIComponent(id))).json()
      const connections = record.value.document.connections
      return { count: connections.length, edge: connections.at(-1) }
    })).toEqual({ count: 4, edge: expect.objectContaining({ from: firstNodeId, to: secondNodeId }) })
    const editorBox = await page.locator('#editor').boundingBox()
    if (!editorBox) throw Error('Whiteboard editor is not positioned for a shape test.')
    await page.locator('#shapeMenuToggle').click()
    await page.locator('[data-shape-kind="diamond"]').click()
    const shapeStart = { x: editorBox.x + 70, y: editorBox.y + 130 }
    await page.mouse.click(shapeStart.x, shapeStart.y)
    await expect(page.locator('.node.shape')).toHaveCount(0)
    await page.mouse.move(shapeStart.x, shapeStart.y)
    await page.mouse.down()
    await page.mouse.move(shapeStart.x + 120, shapeStart.y + 90, { steps: 4 })
    await page.mouse.up()
    await expect(page.locator('.node.shape.diamond')).toHaveCount(1)
    const drawnShape = await page.locator('.node.shape.diamond').boundingBox()
    expect(drawnShape?.width).toBeGreaterThan(115)
    expect(drawnShape?.width).toBeLessThan(125)
    await page.locator('[data-tool="note"]').click()
    const repeatPoint = { x: editorBox.x + 140, y: editorBox.y + 180 }
    await page.mouse.click(repeatPoint.x, repeatPoint.y)
    await page.mouse.click(repeatPoint.x, repeatPoint.y)
    await expect(page.locator('.node.note')).toHaveCount(6)
    const repeatedNotes = await page.evaluate(async () => {
      const id = location.pathname.split('/').at(-1)!
      const record = await (await fetch('/api/whiteboards/' + encodeURIComponent(id))).json()
      return record.value.document.nodes.slice(-2).map((node: { x: number; y: number; width: number; height: number }) => ({ x: node.x, y: node.y, width: node.width, height: node.height }))
    })
    const overlapWidth = Math.max(0, Math.min(repeatedNotes[0].x + repeatedNotes[0].width, repeatedNotes[1].x + repeatedNotes[1].width) - Math.max(repeatedNotes[0].x, repeatedNotes[1].x))
    const overlapHeight = Math.max(0, Math.min(repeatedNotes[0].y + repeatedNotes[0].height, repeatedNotes[1].y + repeatedNotes[1].height) - Math.max(repeatedNotes[0].y, repeatedNotes[1].y))
    expect(overlapWidth * overlapHeight / (repeatedNotes[0].width * repeatedNotes[0].height)).toBeLessThanOrEqual(0.7)
    await page.locator('[data-tool="select"]').click()
    await page.locator('.node.note').first().click({ position: { x: 50, y: 50 } })
    await expect(page.locator('.selection-frame')).toBeVisible()
    await expect(page.locator('.handle')).toHaveCount(9)
    const selectionFrame = await page.locator('.selection-frame').boundingBox()
    const selectionTools = await page.locator('.selection-tools').boundingBox()
    expect(selectionFrame).not.toBeNull()
    expect(selectionTools).not.toBeNull()
    expect(selectionTools!.y + selectionTools!.height <= selectionFrame!.y || selectionTools!.y >= selectionFrame!.y + selectionFrame!.height).toBeTruthy()
    const sideHandle = page.locator('.connect-handle[data-connect-side="right"]')
    await expect(sideHandle).toBeVisible()
    const sideBox = await sideHandle.boundingBox()
    const targetNode = await page.locator('.node.note').nth(2).boundingBox()
    if (!sideBox || !targetNode) throw Error('Node connector affordance is not positioned.')
    await page.mouse.move(sideBox.x + sideBox.width / 2, sideBox.y + sideBox.height / 2)
    await page.mouse.down()
    await page.mouse.move(targetNode.x + targetNode.width / 2, targetNode.y + targetNode.height / 2, { steps: 4 })
    await page.mouse.up()
    await expect(page.locator('.edge-layer path[marker-end]')).toHaveCount(5)
    await page.locator('.node[data-id="' + firstNodeId + '"]').click()
    const noteHandle = page.locator('.connect-handle[data-connect-side="bottom"]')
    const noteHandleBox = await noteHandle.boundingBox()
    if (!noteHandleBox) throw Error('Node sticker affordance is not positioned.')
    await page.mouse.move(noteHandleBox.x + noteHandleBox.width / 2, noteHandleBox.y + noteHandleBox.height / 2)
    await expect(page.locator('.sticker-preview')).toBeVisible()
    await expect(page.locator('.sticker-hint')).toContainText('点击添加便签')
    const notesBeforeSticker = await page.locator('.node.note').count()
    await page.mouse.click(noteHandleBox.x + noteHandleBox.width / 2, noteHandleBox.y + noteHandleBox.height / 2)
    await expect(page.locator('.node.note')).toHaveCount(notesBeforeSticker + 1)
    await expect(page.locator('.sticker-preview')).toHaveCount(0)
    await page.keyboard.press('Backspace')
    await expect(page.locator('.node.note')).toHaveCount(notesBeforeSticker)
    await page.setViewportSize({ width: 720, height: 600 })
    for (const side of ['top', 'left', 'right']) {
      await page.locator('.node[data-id="' + firstNodeId + '"]').click()
      const directionalHandle = page.locator('.connect-handle[data-connect-side="' + side + '"]')
      const directionalBox = await directionalHandle.boundingBox()
      if (!directionalBox) throw Error('Directional sticker affordance is not positioned.')
      if (side === 'top') await directionalHandle.focus()
      else await page.mouse.move(directionalBox.x + directionalBox.width / 2, directionalBox.y + directionalBox.height / 2)
      await expect(page.locator('.sticker-preview')).toBeVisible()
      const previewBox = await page.locator('.sticker-preview').boundingBox()
      const sourceBox = await page.locator('.node[data-id="' + firstNodeId + '"]').boundingBox()
      if (!previewBox || !sourceBox) throw Error('Sticker preview is not sized with the canvas zoom.')
      expect(Math.abs(previewBox.width - sourceBox.width)).toBeLessThan(2)
      const hintBox = await page.locator('.sticker-hint').boundingBox()
      const editorBounds = await page.locator('#editor').boundingBox()
      if (!hintBox || !editorBounds) throw Error('Sticker hint is not visible in the canvas.')
      expect(hintBox.x).toBeGreaterThanOrEqual(editorBounds.x)
      expect(hintBox.y).toBeGreaterThanOrEqual(editorBounds.y)
      expect(hintBox.x + hintBox.width).toBeLessThanOrEqual(editorBounds.x + editorBounds.width)
      expect(hintBox.y + hintBox.height).toBeLessThanOrEqual(editorBounds.y + editorBounds.height)
      if (side === 'top') await page.keyboard.press('Enter')
      else await page.mouse.click(directionalBox.x + directionalBox.width / 2, directionalBox.y + directionalBox.height / 2)
      await expect(page.locator('.node.note')).toHaveCount(notesBeforeSticker + 1)
      await page.keyboard.press('Backspace')
      await expect(page.locator('.node.note')).toHaveCount(notesBeforeSticker)
    }
    await page.setViewportSize({ width: 1280, height: 720 })
    await expect(page.locator('html')).toHaveAttribute('data-whiteboard-hit-tests', /[1-9]/)
    const editorForMarquee = await page.locator('#editor').boundingBox()
    if (!editorForMarquee) throw Error('Whiteboard editor is not positioned for a marquee test.')
    const marqueeStart = { x: editorForMarquee.x + 32, y: editorForMarquee.y + 100 }
    const marqueeEnd = { x: editorForMarquee.x + 250, y: editorForMarquee.y + 320 }
    await page.mouse.move(marqueeStart.x, marqueeStart.y)
    await page.mouse.down()
    await page.mouse.move(marqueeEnd.x, marqueeEnd.y, { steps: 4 })
    await page.mouse.up()
    await expect(page.locator('html')).toHaveAttribute('data-whiteboard-marquee', 'wasm')
    await expect(page.locator('.selection-frame')).toBeVisible()
    await page.keyboard.press('Escape')
    await page.locator('.node[data-id="' + firstNodeId + '"]').click()
    await page.locator('.node[data-id="' + secondNodeId + '"]').click({ modifiers: ['Shift'] })
    await expect(page.locator('[data-action="align-menu"]')).toBeVisible()
    await page.locator('[data-action="align-menu"]').click()
    await page.locator('#selectionAlignMenu [data-menu-action="align-left"]').click()
    await expect.poll(async () => page.evaluate(async ids => { const id=location.pathname.split('/').at(-1)!, record=await (await fetch('/api/whiteboards/'+encodeURIComponent(id))).json(); const positions=ids.map(target=>record.value.document.nodes.find((node:{id:string})=>node.id===target)?.x); return positions[0]===positions[1] }, [firstNodeId,secondNodeId])).toBe(true)
    await page.locator('[data-action="lock"]').click()
    await expect.poll(async () => page.evaluate(async ids => { const id=location.pathname.split('/').at(-1)!, record=await (await fetch('/api/whiteboards/'+encodeURIComponent(id))).json(); return ids.map(target=>record.value.document.nodes.find((node:{id:string})=>node.id===target)?.locked) }, [firstNodeId,secondNodeId])).toEqual([true,true])
    await expect(page.locator('[data-action="lock"]')).toHaveAttribute('aria-label','解锁')
    await page.locator('[data-action="lock"]').click()
    await expect.poll(async () => page.evaluate(async ids => { const id=location.pathname.split('/').at(-1)!, record=await (await fetch('/api/whiteboards/'+encodeURIComponent(id))).json(); return ids.map(target=>record.value.document.nodes.find((node:{id:string})=>node.id===target)?.locked) }, [firstNodeId,secondNodeId])).toEqual([false,false])
    await page.locator('[data-action="more-menu"]').click()
    await expect(page.locator('#selectionMoreMenu [data-menu-action="duplicate"]')).toBeVisible()
    const beforeDuplicate = await page.evaluate(async () => { const id=location.pathname.split('/').at(-1)!, record=await (await fetch('/api/whiteboards/'+encodeURIComponent(id))).json(); return { nodes: record.value.document.nodes.length, connections: record.value.document.connections.length } })
    await page.locator('#selectionMoreMenu [data-menu-action="duplicate"]').click()
    await expect.poll(async () => page.evaluate(async () => { const id=location.pathname.split('/').at(-1)!, record=await (await fetch('/api/whiteboards/'+encodeURIComponent(id))).json(); return { nodes: record.value.document.nodes.length, connections: record.value.document.connections.length } })).toEqual({ nodes: beforeDuplicate.nodes + 2, connections: beforeDuplicate.connections + 2 })
    const duplicateId = await page.evaluate(async () => { const id=location.pathname.split('/').at(-1)!, record=await (await fetch('/api/whiteboards/'+encodeURIComponent(id))).json(); return record.value.document.nodes.at(-2).id })
    const text = page.locator('.node[data-id="' + duplicateId + '"] .node-text')
    await text.dblclick({ position: { x: 10, y: 10 } })
    await expect(text).toHaveAttribute('contenteditable', 'true')
    await text.fill('核心主题已编辑')
    await page.locator('#editor').click({ position: { x: 10, y: 10 } })
    await expect(text).toHaveText('核心主题已编辑')
    await page.locator('#pageButton').click()
    await page.locator('#addPage').click()
    await expect(page.locator('#pageButton')).toContainText('Page 2')
    await page.locator('#pageButton').click()
    await page.getByRole('button', { name: /Page 1/ }).click()
    await expect(text).toHaveText('核心主题已编辑')
    await expect.poll(async () => page.evaluate(async nodeId => {
      const id = location.pathname.split('/').at(-1)
      const result = await (await fetch('/api/whiteboards/' + encodeURIComponent(id!))).json()
      return result.value.document.nodes.find((node: { id: string }) => node.id === nodeId)?.text
    }, duplicateId)).toBe('核心主题已编辑')
    await page.reload()
    await expect(page.locator('.board-title')).toHaveValue('手测白板')
    await expect(page.locator('.node.note')).toHaveCount(8)
    await expect(text).toHaveText('核心主题已编辑')
    const versions = await page.evaluate(async () => (await (await fetch(location.pathname.replace('/whiteboard/', '/api/whiteboards/') + '/versions')).json()).value.length)
    expect(versions).toBeGreaterThan(1)
    await page.locator('#exportToggle').click()
    const downloadPromise = page.waitForEvent('download')
    await page.locator('#exportJson').click()
    const download = await downloadPromise
    await page.locator('#exportToggle').click()
    await page.locator('#importJson').click()
    const beforeImportUrl = page.url()
    await page.locator('#boardFile').setInputFiles(await download.path())
    await expect.poll(() => page.url()).not.toBe(beforeImportUrl)
    await expect(page.locator('.node.note')).toHaveCount(8)
    await expect(text).toHaveText('核心主题已编辑')
    await page.evaluate(async () => {
      const id = location.pathname.split('/').at(-1)!, url = '/api/whiteboards/' + encodeURIComponent(id)
      const response = await fetch(url), current = await response.json(), doc = current.value.document
      const pageId = doc.activePageId
      while (doc.nodes.length < 500) {
        const index = doc.nodes.length
        doc.nodes.push({ id: 'perf-node-' + index, type: 'note', pageId, x: (index % 25) * 260, y: Math.floor(index / 25) * 120, rotation: 0, width: 220, height: 90, z: index, locked: false, text: 'Performance note ' + index, author: 'You', style: { fill: '#91d98e', stroke: '#75c878', color: '#162d1a', fontSize: 16, bold: false, italic: false, underline: false, align: 'left' }, payload: { kind: 'plain' } })
      }
      doc.connections = Array.from({ length: 500 }, (_, index) => ({ id: 'perf-edge-' + index, pageId, from: doc.nodes[index].id, to: doc.nodes[(index + 1) % 500].id, fromSide: 'right', toSide: 'left', route: 'elbow', label: '', locked: false }))
      const saved = await fetch(url, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ expectedRevision: current.value.revision, document: doc, note: '500-node and 500-connection browser performance fixture' }) })
      if (!saved.ok) throw Error((await saved.json()).message)
      const verified = await (await fetch(url)).json()
      if (verified.value.document.nodes.length !== 500) throw Error('Saved node count: ' + verified.value.document.nodes.length + ', connection count: ' + verified.value.document.connections.length)
    })
    const renderStarted = Date.now()
    await page.reload()
    await expect(page.locator('.node.note')).toHaveCount(499, { timeout: 15000 })
    await expect(page.locator('.node.shape')).toHaveCount(1)
    console.log('Whiteboard 500-node/500-connection reload and first render: ' + (Date.now() - renderStarted) + ' ms')
    await page.setViewportSize({ width: 390, height: 844 })
    await expect(page.locator('#editor')).toBeVisible()
    await expect(page.locator('#toolbar')).toBeVisible()
    await expect(page.locator('#geometryStatus')).toBeHidden()
    await expect(page.locator('#geometryRetry')).toBeHidden()
  } finally {
    child.kill('SIGTERM')
    rmSync(root, { recursive: true, force: true })
  }
})


// @lat: [[tests#Viewer Whiteboard#Keeps the board available when WASM fails]]
test('keeps a saved board editable when the WASM geometry module fails to load', async ({ page }) => {
  const root = mkdtempSync(join(tmpdir(), 'miao-whiteboard-wasm-fallback-'))
  const child = spawn(process.execPath, [resolve('packages/miao-viz-cli/dist/cli.cjs'), 'review', 'serve', '--port', '0', '--artifact-root', root], { stdio: ['ignore', 'pipe', 'pipe'] })
  try {
    const url = await new Promise<string>((resolveUrl, reject) => {
      let output = ''
      child.stdout.on('data', chunk => { output += chunk; const match = output.match(/http:\/\/127\.0\.0\.1:\d+\//); if (match) resolveUrl(match[0]) })
      child.on('error', reject)
      child.on('exit', code => reject(new Error(`Viewer exited: ${code}`)))
    })
    await page.goto(url)
    const board = await page.evaluate(async () => (await (await fetch('/api/whiteboards', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: 'Fallback', template: 'blank' }) })).json()).value.document)
    await page.route('**/whiteboard-geometry.wasm', route => route.abort())
    await page.goto(url + 'whiteboard/' + encodeURIComponent(board.id))
    await expect(page.locator('#geometryStatus')).toContainText('高级几何不可用')
    await expect(page.locator('#geometryRetry')).toBeVisible()
    await expect(page.locator('.board-title')).toHaveValue('Fallback')
  } finally {
    child.kill('SIGTERM')
    rmSync(root, { recursive: true, force: true })
  }
})


// @lat: [[tests#Viewer Whiteboard#Edits a migrated free endpoint in the browser]]
test('edits a free Project line endpoint after migration', async ({ page }) => {
  const root = mkdtempSync(join(tmpdir(), 'miao-whiteboard-project-migration-'))
  const child = spawn(process.execPath, [resolve('packages/miao-viz-cli/dist/cli.cjs'), 'review', 'serve', '--port', '0', '--artifact-root', root], { stdio: ['ignore', 'pipe', 'pipe'] })
  try {
    const url = await new Promise<string>((resolveUrl, reject) => {
      let output = ''
      child.stdout.on('data', chunk => { output += chunk; const match = output.match(/http:\/\/127\.0\.0\.1:\d+\//); if (match) resolveUrl(match[0]) })
      child.on('error', reject)
      child.on('exit', code => reject(new Error(`Viewer exited: ${code}`)))
    })
    await page.goto(url)
    const board = await page.evaluate(async () => (await (await fetch('/api/whiteboards/import-project', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ runId: 'project-source', draft: { objects: [{ id: 'legacy-note', kind: 'note', x: 100, y: 120, text: 'Preserved' }], lines: [{ id: 'legacy-line', x1: 30, y1: 40, x2: 220, y2: 180 }] } }) })).json()).value.document)
    await page.goto(url + 'whiteboard/' + encodeURIComponent(board.id))
    const edge = page.locator('.edge-layer path[marker-end]')
    await expect(edge).toHaveCount(1)
    const editorBox = await page.locator('#editor').boundingBox()
    if (!editorBox) throw Error('Whiteboard editor is not positioned.')
    await page.mouse.click(editorBox.x + editorBox.width / 2 + 125, editorBox.y + editorBox.height / 2 + 110)
    await expect(page.locator('[data-endpoint]')).toHaveCount(2)
    await expect(edge).toHaveClass(/is-selected/)
    const handle = page.locator('[data-endpoint="start"]'), box = await handle.boundingBox()
    if (!box) throw Error('Free endpoint handle is not positioned.')
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width / 2 + 30, box.y + box.height / 2 + 20)
    await page.mouse.up()
    await expect.poll(async () => page.evaluate(async () => {
      const id = location.pathname.split('/').at(-1)!, record = await (await fetch('/api/whiteboards/' + encodeURIComponent(id))).json()
      return record.value.document.connections[0].start?.x
    })).toBe(60)
    const reboundHandle = await page.locator('[data-endpoint="start"]').boundingBox()
    const noteTarget = await page.locator('.node.note').first().boundingBox()
    if (!reboundHandle || !noteTarget) throw Error('Migrated free endpoint or note target is not positioned for reattachment.')
    await page.mouse.move(reboundHandle.x + reboundHandle.width / 2, reboundHandle.y + reboundHandle.height / 2)
    await page.mouse.down()
    await page.mouse.move(noteTarget.x + noteTarget.width / 2, noteTarget.y + noteTarget.height / 2, { steps: 5 })
    await expect(page.locator('.node.note').first()).toHaveClass(/connect-target/)
    await page.mouse.up()
    await expect.poll(async () => page.evaluate(async () => { const id=location.pathname.split('/').at(-1)!, record=await (await fetch('/api/whiteboards/'+encodeURIComponent(id))).json(), connection=record.value.document.connections[0]; return { from: connection.from, start: connection.start, fromSide: connection.fromSide, nodeCount: record.value.document.nodes.length } })).toMatchObject({ start: undefined, fromSide: 'right', nodeCount: 1 })
    await page.locator('.connection-tools input[data-connection-label]').fill('关联说明')
    await page.locator('.connection-tools input[data-connection-label]').press('Tab')
    await expect(page.locator('.connection-tools input[data-connection-label]')).toHaveValue('关联说明')
    await page.locator('[data-connection-action="route"]').evaluate((element: HTMLButtonElement) => element.click())
    await expect.poll(async () => page.evaluate(async () => { const id=location.pathname.split('/').at(-1)!, record=await (await fetch('/api/whiteboards/'+encodeURIComponent(id))).json(), connection=record.value.document.connections[0]; return { label: connection.label, route: connection.route } })).toEqual({ label: '关联说明', route: 'curved' })
    await expect(page.locator('.edge-layer path[data-connection-id]')).toHaveAttribute('stroke-width', '7')
    await expect(page.locator('.edge-layer path[data-connection-id]')).toHaveAttribute('stroke', '#d7e3ff')
    await expect(page.locator('.edge-layer > path:not([data-connection-id])')).toHaveAttribute('stroke-width', '14')
    await expect(page.locator('.connection-endpoint-handle')).toHaveCount(2)
    await expect(page.locator('.connection-endpoint-handle').first()).toHaveCSS('width', '22px')
    await expect(page.locator('[data-bow]')).toHaveCSS('width', '22px')
    const curvePath = page.locator('.edge-layer path[data-connection-id]')
    const curveD = await curvePath.getAttribute('d')
    expect(curveD).toMatch(/^M -?[\d.]+ -?[\d.]+ Q -?[\d.]+ -?[\d.]+ -?[\d.]+ -?[\d.]+$/)
    expect(await curvePath.evaluate(path => (path as SVGPathElement).getTotalLength())).toBeGreaterThan(50)
    await page.locator('[data-connection-action="curve-more"]').click()
    await expect.poll(async () => page.evaluate(async () => { const id=location.pathname.split('/').at(-1)!, record=await (await fetch('/api/whiteboards/'+encodeURIComponent(id))).json(); return record.value.document.connections[0].curve })).toBeGreaterThan(.22)
    const oldCurve = await page.evaluate(async () => { const id=location.pathname.split('/').at(-1)!, record=await (await fetch('/api/whiteboards/'+encodeURIComponent(id))).json(); return record.value.document.connections[0].curve }), bowHandle = await page.locator('[data-bow]').boundingBox()
    if (!bowHandle) throw Error('Curved connection handle is not positioned.')
    await page.mouse.move(bowHandle.x + bowHandle.width / 2, bowHandle.y + bowHandle.height / 2)
    await page.mouse.down()
    await page.mouse.move(bowHandle.x + bowHandle.width / 2 + 24, bowHandle.y + bowHandle.height / 2 + 28, { steps: 5 })
    await page.mouse.up()
    await expect.poll(async () => page.evaluate(async () => { const id=location.pathname.split('/').at(-1)!, record=await (await fetch('/api/whiteboards/'+encodeURIComponent(id))).json(); return record.value.document.connections[0].curve })).not.toBe(oldCurve)
    await expect(page.locator('.edge-layer path[data-connection-id]')).toHaveAttribute('d', /Q/)
    await page.locator('[data-connection-action="to-head"]').click()
    await expect.poll(async () => page.evaluate(async () => { const id=location.pathname.split('/').at(-1)!, record=await (await fetch('/api/whiteboards/'+encodeURIComponent(id))).json(), connection=record.value.document.connections[0]; return connection.toHead })).toBe('circle')
    await page.locator('[data-connection-action="to-head"]').click()
    await expect.poll(async () => page.evaluate(async () => { const id=location.pathname.split('/').at(-1)!, record=await (await fetch('/api/whiteboards/'+encodeURIComponent(id))).json(), connection=record.value.document.connections[0]; return connection.toHead })).toBe('none')
    await expect(page.locator('.edge-layer path[marker-end]')).toHaveCount(0)
    await page.locator('[data-connection-action="route"]').evaluate((element: HTMLButtonElement) => element.click())
    await expect.poll(async () => page.evaluate(async () => { const id=location.pathname.split('/').at(-1)!, record=await (await fetch('/api/whiteboards/'+encodeURIComponent(id))).json(); return record.value.document.connections[0].route })).toBe('elbow')
    await page.locator('[data-connection-action="jog-more"]').evaluate((element: HTMLButtonElement) => element.click())
    await expect.poll(async () => page.evaluate(async () => { const id=location.pathname.split('/').at(-1)!, record=await (await fetch('/api/whiteboards/'+encodeURIComponent(id))).json(); return record.value.document.connections[0].jog })).toBe(16)
  } finally {
    child.kill('SIGTERM')
    rmSync(root, { recursive: true, force: true })
  }
})


// @lat: [[tests#Viewer Whiteboard#Snaps moved nodes to nearby alignment guides]]
test('snaps moved nodes to nearby alignment guides', async ({ page }) => {
  const root = mkdtempSync(join(tmpdir(), 'miao-whiteboard-snap-'))
  const child = spawn(process.execPath, [resolve('packages/miao-viz-cli/dist/cli.cjs'), 'review', 'serve', '--port', '0', '--artifact-root', root], { stdio: ['ignore', 'pipe', 'pipe'] })
  try {
    const url = await new Promise<string>((resolveUrl, reject) => {
      let output = ''
      child.stdout.on('data', chunk => { output += chunk; const match = output.match(/http:\/\/127\.0\.0\.1:\d+\//); if (match) resolveUrl(match[0]) })
      child.on('error', reject)
      child.on('exit', code => reject(new Error(`Viewer exited: ${code}`)))
    })
    await page.goto(url)
    const board = await page.evaluate(async () => {
      const created = await (await fetch('/api/whiteboards', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: 'Alignment', template: 'blank' }) })).json()
      const document = created.value.document
      const style = { fill: '#91d98e', stroke: '#75c878', color: '#162d1a', fontSize: 16, bold: false, italic: false, underline: false, align: 'left' }
      document.nodes = [
        { id: 'anchor', type: 'note', pageId: document.activePageId, x: -200, y: -100, width: 180, height: 180, rotation: 0, z: 0, locked: false, text: 'Anchor', author: 'You', style, payload: { kind: 'plain' } },
        { id: 'moving', type: 'note', pageId: document.activePageId, x: 100, y: 100, width: 180, height: 180, rotation: 0, z: 1, locked: false, text: 'Moving', author: 'You', style, payload: { kind: 'plain' } },
      ]
      const saved = await fetch('/api/whiteboards/' + encodeURIComponent(document.id), { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ expectedRevision: created.value.revision, document, note: 'alignment fixture' }) })
      if (!saved.ok) throw Error((await saved.json()).message)
      return document.id
    })
    await page.goto(url + 'whiteboard/' + encodeURIComponent(board))
    await expect(page.locator('.node.note')).toHaveCount(2)
    const movingNode = await page.locator('.node[data-id="moving"]').boundingBox()
    const anchorNode = await page.locator('.node[data-id="anchor"]').boundingBox()
    if (!movingNode || !anchorNode) throw Error('Whiteboard nodes are not positioned for alignment snapping.')
    const start = { x: movingNode.x + movingNode.width / 2, y: movingNode.y + movingNode.height / 2 }
    const alignDelta = { x: anchorNode.x - movingNode.x, y: anchorNode.y - movingNode.y }
    await page.mouse.move(start.x, start.y)
    await page.mouse.down()
    await page.mouse.move(start.x + alignDelta.x, start.y + alignDelta.y, { steps: 8 })
    await expect(page.locator('#alignmentGuides line')).toHaveCount(2)
    await page.mouse.up()
    await expect.poll(async () => page.evaluate(async () => {
      const id = location.pathname.split('/').at(-1)!, saved = await (await fetch('/api/whiteboards/' + encodeURIComponent(id))).json()
      const node = saved.value.document.nodes.find((item: { id: string }) => item.id === 'moving')
      return { x: node.x, y: node.y }
    })).toEqual({ x: -200, y: -100 })
  } finally {
    child.kill('SIGTERM')
    rmSync(root, { recursive: true, force: true })
  }
})

// @lat: [[tests#Viewer Whiteboard#Drags route legs and locks multi-selection]]
test('drags and saves manual elbow bends', async ({ page }) => {
  const root = mkdtempSync(join(tmpdir(), 'miao-whiteboard-bend-'))
  const child = spawn(process.execPath, [resolve('packages/miao-viz-cli/dist/cli.cjs'), 'review', 'serve', '--port', '0', '--artifact-root', root], { stdio: ['ignore', 'pipe', 'pipe'] })
  try {
    const url = await new Promise<string>((resolveUrl, reject) => {
      let output = ''
      child.stdout.on('data', chunk => { output += chunk; const match = output.match(/http:\/\/127\.0\.0\.1:\d+\//); if (match) resolveUrl(match[0]) })
      child.on('error', reject)
      child.on('exit', code => reject(new Error(`Viewer exited: ${code}`)))
    })
    await page.goto(url)
    const board = await page.evaluate(async () => {
      const created = await (await fetch('/api/whiteboards', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: 'Bend test', template: 'blank' }) })).json()
      if (!created.ok) throw Error(created.message || 'Whiteboard creation failed.')
      const record = created.value, document = record.document, pageId = document.activePageId
      const style = { fill: '#91d98e', stroke: '#75c878', color: '#162d1a', fontSize: 16, bold: false, italic: false, underline: false, align: 'left' }
      document.nodes = [{ id: 'node-a', type: 'note', pageId, x: -300, y: -220, rotation: 0, width: 120, height: 100, z: 0, locked: false, text: 'A', author: 'You', style, payload: { kind: 'plain' } }, { id: 'node-b', type: 'note', pageId, x: 180, y: 100, rotation: 0, width: 120, height: 100, z: 1, locked: false, text: 'B', author: 'You', style, payload: { kind: 'plain' } }]
      document.connections = [{ id: 'edge-a', pageId, from: 'node-a', to: 'node-b', fromSide: 'right', toSide: 'left', route: 'elbow', label: '', locked: false }]
      const saved = await (await fetch('/api/whiteboards/' + encodeURIComponent(record.document.id), { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ expectedRevision: record.revision, document }) })).json()
      if (!saved.ok) throw Error(saved.message || 'Whiteboard save failed.')
      return saved.value.document
    })
    await page.goto(url + 'whiteboard/' + encodeURIComponent(board.id))
    const editorBox = await page.locator('#editor').boundingBox()
    if (!editorBox) throw Error('Editor bounds are unavailable.')
    await page.mouse.click(editorBox.x + editorBox.width / 2 + 36, editorBox.y + editorBox.height / 2 - 120)
    await expect(page.locator('[data-leg]')).not.toHaveCount(0)
    const beforeD = await page.locator('.edge-layer path[data-connection-id]').getAttribute('d')
    const handle = await page.locator('[data-leg="0"]').boundingBox()
    if (!handle) throw Error('Manual elbow handle is not positioned.')
    await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2)
    await page.mouse.down()
    await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2 + 48, { steps: 5 })
    await page.mouse.up()
    await expect.poll(() => page.locator('#status').textContent()).toBe('已保存')
    await expect.poll(async () => page.evaluate(async () => { const id = location.pathname.split('/').at(-1)!, record = await (await fetch('/api/whiteboards/' + encodeURIComponent(id))).json(); return record.value.document.connections[0].bends?.at?.length })).toBeGreaterThan(0)
    await expect.poll(() => page.locator('.edge-layer path[data-connection-id]').getAttribute('d')).not.toBe(beforeD)
  } finally {
    child.kill('SIGTERM')
    rmSync(root, { recursive: true, force: true })
  }
})
