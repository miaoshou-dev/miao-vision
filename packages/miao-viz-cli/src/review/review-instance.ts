import { reviewStoragePaths } from './review-paths'
import { createHash } from 'node:crypto'
import { createServer, type Server } from 'node:http'

/** A loopback discovery listener also prevents two servers from owning one root. */
export function reviewInstancePort(root: string): number {
  return 20000 + createHash('sha256').update(root).digest().readUInt32BE(0) % 40000
}

export async function claimReviewInstance(root: string, url: string): Promise<Server> {
  const server = createServer((_request, response) => {
    response.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
    response.end(JSON.stringify({ service: 'miao-vision-review', root, url, pid: process.pid, storage: reviewStoragePaths(root).durable }))
  })
  try {
    await new Promise<void>((resolve, reject) => {
      server.once('error', reject)
      server.listen(reviewInstancePort(root), '127.0.0.1', () => { server.removeListener('error', reject); resolve() })
    })
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EADDRINUSE') throw new Error('A Review Viewer for this project is already running, or its discovery port is in use.', { cause: error })
    throw error
  }
  return server
}
