import { randomUUID } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import type { IncomingMessage } from 'node:http'
import { extname, join, resolve } from 'node:path'

const MAX_INPUT_BYTES = 50 * 1024 * 1024
const extensions = new Set(['.csv', '.tsv', '.xlsx', '.xls', '.json'])

/** Copy a browser-selected local file into the Viewer workspace for CLI use. */
export async function saveViewerInput(request: IncomingMessage, root: string, name: string): Promise<string> {
  const extension = extname(name).toLowerCase()
  if (!extensions.has(extension)) throw new Error('请选择 CSV、TSV、XLSX、XLS 或 JSON 文件。')
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of request) {
    const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    size += bytes.length
    if (size > MAX_INPUT_BYTES) throw new Error('文件超过 50 MB 上限。')
    chunks.push(bytes)
  }
  if (!size) throw new Error('不能选择空文件。')
  const directory = join(resolve(root), '.miao-viewer', 'inputs')
  await mkdir(directory, { recursive: true })
  const path = join(directory, randomUUID() + extension)
  await writeFile(path, Buffer.concat(chunks), { flag: 'wx' })
  return path
}
