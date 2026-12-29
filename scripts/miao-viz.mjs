#!/usr/bin/env node

import { cpSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'

const outdir = mkdtempSync(join(tmpdir(), 'miao-viz-'))
const outfile = join(outdir, 'cli.cjs')
const whiteboardGeometry = join(outdir, 'whiteboard-geom')

await build({
  entryPoints: ['packages/miao-viz-cli/src/cli.ts'],
  outfile,
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node20',
  logLevel: 'silent',
  external: []
})

cpSync('packages/miao-viz-cli/src/review/whiteboard-geom', whiteboardGeometry, { recursive: true })
await import(pathToFileURL(outfile).href)
