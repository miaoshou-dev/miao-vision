import { agentError } from './errors'
import { fail, numberFlag, printJson, stringFlag } from './cli-utils'
import type { CliArgs } from './cli-utils'
import { DEFAULT_REVIEW_PORT, startReviewServer } from './review/review-server'
import { runReviewMcp, runWorkflow, applyRevision } from './review/review-mcp'
import type { ChildProcess } from 'node:child_process'
import { join } from 'node:path'
import type { ReviewServer } from './review/review-server'
import { ReviewWorkflowStore } from './review/review-workflows'
import { reviewStoragePaths } from './review/review-paths'

export async function runReviewCommand(args: CliArgs): Promise<void> {
  if (args.subcommand === 'mcp') {
    await runReviewMcp({
      port: numberFlag(args, 'port') ?? DEFAULT_REVIEW_PORT,
      artifactRoot: stringFlag(args, 'artifact-root'),
      viewerUrl: stringFlag(args, 'review-url')
    })
    return
  }
  if (args.subcommand !== 'serve') {
    printJson(fail(agentError('UNKNOWN_SUBCOMMAND', `Unknown review subcommand: ${args.subcommand ?? '(none)'}. Available: serve, mcp`, {
      subcommand: args.subcommand, available: ['serve', 'mcp']
    })))
    return
  }
  let workflows: ReviewWorkflowStore
  const children = new Set<ChildProcess>()
  let server: ReviewServer
  server = await startReviewServer({
    port: numberFlag(args, 'port') ?? DEFAULT_REVIEW_PORT,
    artifactRoot: stringFlag(args, 'artifact-root'),
    initializeStorage: directory => { workflows = new ReviewWorkflowStore(join(directory, 'workflows.json')) },
    recordWorkflow: (runId, workflow) => { workflows.set(runId, workflow) },
    retryRun: async runId => {
      const previous = workflows.get(runId)
      if (!previous) throw new Error('Retry metadata is unavailable for this run.')
      return runWorkflow({ ...previous, parentRunId: runId }, server, workflows, children)
    },
    applyRevision: revision => applyRevision(revision, server, workflows, children)
  })
  printJson({ ok: true, value: { url: server.url, port: server.port, artifactRoot: stringFlag(args, 'artifact-root') ?? process.cwd(), storagePath: reviewStoragePaths(stringFlag(args, 'artifact-root') ?? process.cwd()).durable } })
  await new Promise<void>(resolve => {
    const close = () => { for (const child of children) child.kill('SIGTERM'); void server.close().finally(resolve) }
    process.once('SIGINT', close)
    process.once('SIGTERM', close)
  })
}
