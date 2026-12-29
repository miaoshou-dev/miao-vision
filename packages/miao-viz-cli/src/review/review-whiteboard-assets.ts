import { createHash, randomUUID } from 'node:crypto'
import { closeSync, existsSync, fsyncSync, linkSync, mkdirSync, openSync, readFileSync, statSync, unlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { MAX_WHITEBOARD_IMAGE_BYTES, type WhiteboardDocument } from './review-whiteboard-model'

const types: Record<string, string> = { png: 'image/png', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' }
const assetPattern = /^(png|jpeg|gif|webp)-([a-f0-9]{64})$/

export class WhiteboardAssets {
  constructor(private readonly directory: string) {}

  put(bytes: Buffer, mime: string): string {
    const type = Object.keys(types).find(key => types[key] === mime)
    if (!type || bytes.length === 0 || bytes.length > MAX_WHITEBOARD_IMAGE_BYTES) throw new Error('Image must be PNG, JPEG, GIF or WebP and at most 10 MiB.')
    const id = `${type}-${createHash('sha256').update(bytes).digest('hex')}`
    mkdirSync(this.directory, { recursive: true, mode: 0o700 })
    const path = join(this.directory, id)
    const temp = join(this.directory, `.upload-${randomUUID()}`)
    try {
      writeFileSync(temp, bytes, { flag: 'wx', mode: 0o600 })
      const fd = openSync(temp, 'r')
      try { fsyncSync(fd) } finally { closeSync(fd) }
      try { linkSync(temp, path) } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
        if (!readFileSync(path).equals(bytes)) throw new Error('Stored image does not match its content hash.')
      }
      try { const directory = openSync(this.directory, 'r'); try { fsyncSync(directory) } finally { closeSync(directory) } } catch { /* Directory fsync is not available on all platforms. */ }
    } finally { try { unlinkSync(temp) } catch { /* no temporary file remains */ } }

    return id
  }

  read(id: string): { bytes: Buffer; mime: string } {
    const match = assetPattern.exec(id)
    if (!match) throw new Error('Invalid image asset ID.')
    const path = join(this.directory, id)
    if (!existsSync(path)) throw new Error(`Whiteboard image asset is missing: ${id}`)
    const bytes = readFileSync(path)
    if (bytes.length > MAX_WHITEBOARD_IMAGE_BYTES || createHash('sha256').update(bytes).digest('hex') !== match[2]) throw new Error(`Whiteboard image asset is damaged: ${id}`)
    return { bytes, mime: types[match[1]] }
  }

  externalize(document: WhiteboardDocument): WhiteboardDocument {
    return { ...document, nodes: document.nodes.map(node => {
      if (node.payload.kind !== 'image') return node
      if (node.payload.assetId) {
        const id = node.payload.assetId
        if (!assetPattern.test(id) || !existsSync(join(this.directory, id))) throw new Error(`Whiteboard image asset is missing: ${id}`)
        const stat = statSync(join(this.directory, id))
        if (!stat.isFile() || stat.size === 0 || stat.size > MAX_WHITEBOARD_IMAGE_BYTES) throw new Error(`Whiteboard image asset is damaged: ${id}`)
        return node
      }
      const match = /^data:(image\/(?:png|jpeg|gif|webp));base64,([A-Za-z0-9+/]*={0,2})$/.exec(node.payload.dataUrl ?? '')
      if (!match || match[2].length % 4 !== 0) throw new Error('Invalid image data.')
      const bytes = Buffer.from(match[2], 'base64')
      if (bytes.toString('base64') !== match[2]) throw new Error('Invalid image data.')
      return { ...node, payload: { kind: 'image' as const, assetId: this.put(bytes, match[1]), alt: node.payload.alt } }
    }) }
  }
}
