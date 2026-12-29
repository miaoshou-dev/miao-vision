import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { ReviewStore } from './review-store'
import type { ReviewRunSnapshot } from './review-events'

/** Capture the CLI's review events privately until the artifact has passed all checks. */
export async function captureDeckPublication(runId: string, parent: ReviewRunSnapshot, render: (url: string) => Promise<void>): Promise<ReviewRunSnapshot> {
  const store = new ReviewStore()
  let failure: Error | undefined
  const server = createServer(async (request, response) => {
    try {
      if (request.method === 'GET') { response.writeHead(404).end(); return }
      const chunks: Buffer[] = []
      for await (const chunk of request) chunks.push(Buffer.from(chunk))
      const body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
      if (request.method !== 'POST') throw new Error('Invalid publication request')
      if (request.url === '/api/runs') {
        if (body.runId !== runId || body.parentRunId !== parent.runId || body.kind !== parent.kind) throw new Error('Invalid publication identity')
        store.create(body)
      } else if (request.url === `/api/runs/${encodeURIComponent(runId)}/events`) {
        if (body.runId !== runId) throw new Error('Invalid publication event')
        store.publish(body)
      } else throw new Error('Invalid publication endpoint')
      response.writeHead(200, { 'content-type': 'application/json' }).end('{"ok":true}')
    } catch (error) { failure = error instanceof Error ? error : new Error(String(error)); response.writeHead(400).end() }
  })
  await new Promise<void>((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve) })
  try {
    await render(`http://127.0.0.1:${(server.address() as AddressInfo).port}/`)
    const child = store.get(runId)
    if (failure) throw failure
    if (!child?.artifact || !['ready', 'warning'].includes(child.status)) throw new Error('新版本未能完成发布，草稿仍保留。')
    return child
  } finally { await new Promise<void>(resolve => server.close(() => resolve())) }
}
