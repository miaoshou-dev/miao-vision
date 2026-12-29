import { createHash } from 'node:crypto'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { describe, expect, it } from 'vitest'
import { reportSources } from './review-report-stage'
import type { ReviewRunSnapshot } from './review-events'

const hash = (value: string) => createHash('sha256').update(value).digest('hex')
describe('legacy report source recovery', () => {
  it('recovers adjacent sources only when recorded hashes match and rejects changed or unverifiable files', () => {
    const dir = mkdtempSync(join(tmpdir(), 'report-recovery-'))
    try {
      const spec = 'title: Sales\ncharts: []\n', input = 'name,value\nA,1\n', context = '{"evidence":[]}'
      writeFileSync(join(dir, 'spec.yaml'), spec); writeFileSync(join(dir, 'input.csv'), input); writeFileSync(join(dir, 'context.json'), context)
      const run = { runId: 'parent', kind: 'report', artifact: { primaryPath: join(dir, 'report.html'), fingerprints: { specHash: hash(spec), dataFingerprint: hash(input) }, composition: { sourceContextHash: hash(context), sourceOptions: {}, charts: [], insights: [], evidence: [] } } } as ReviewRunSnapshot
      const recovered = reportSources(run)
      expect(recovered.composition.sourceInputPath).toBe(join(dir, 'input.csv'))
      expect(recovered.composition.sourceSpecPath).toBe(join(dir, 'spec.yaml'))
      writeFileSync(join(dir, 'viewer-snapshot.json'), JSON.stringify({ tasks: [] }))
      expect(() => reportSources(run)).toThrow(/项目版本缺少可核对的配置或周期/)
      rmSync(join(dir, 'viewer-snapshot.json'))
      writeFileSync(join(dir, 'input.csv'), 'changed')
      expect(() => reportSources(run)).toThrow(/缺少版本来源文件/)
      run.artifact!.composition!.sourceContextHash = undefined
      expect(() => reportSources(run)).toThrow(/无法核对/)
    } finally { rmSync(dir, { recursive: true, force: true }) }
  })
})
