import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import type { ReviewRunSnapshot } from './review-events'

const hash = (path: string) => createHash('sha256').update(readFileSync(path)).digest('hex')
const same = (path: string, expected: string) => { try { return statSync(path).isFile() && hash(path) === expected } catch { return false } }

/** Recover missing source paths only from files matching a recorded cryptographic fingerprint. */
export function recoverReportSources(run: ReviewRunSnapshot) {
  const source = run.artifact?.composition
  if (!source) throw new Error('缺少版本来源信息，请重新生成报告。')
  const specHash = source.sourceSpecHash ?? run.artifact?.fingerprints?.specHash
  const inputHash = source.sourceInputHash ?? run.artifact?.fingerprints?.dataFingerprint
  const contextHash = source.sourceContextHash
  if (!specHash || !inputHash || !contextHash || !source.sourceOptions) throw new Error('旧版本缺少来源校验值或渲染配置，无法核对原始数据，请重新生成报告。')
  const anchor = run.artifact?.primaryPath || source.sourceSpecPath || source.sourceInputPath
  if (!anchor) throw new Error('缺少版本来源文件，请重新生成报告。')
  const dir = dirname(resolve(anchor)), inputDirectory = join(dirname(dir), 'inputs')
  const names = (path: string) => { try { return readdirSync(path) } catch { return [] } }
  const select = (recorded: string | undefined, expected: string, candidates: string[]) => {
    if (recorded && existsSync(recorded)) return recorded // A changed source must fail verification instead of falling back.
    return candidates.find(path => same(path, expected)) ?? recorded
  }
  const sourceSpecPath = select(source.sourceSpecPath, specHash, ['spec.yaml', 'spec.yml', 'spec.json'].map(name => join(dir, name)))
  const inputs = [...names(dir).filter(name => /^input\.(csv|tsv|json|xlsx|xls)$/i.test(name)).map(name => join(dir, name)), ...names(inputDirectory).filter(name => /\.(csv|tsv|json|xlsx|xls)$/i.test(name)).map(name => join(inputDirectory, name))]
  const sourceInputPath = select(source.sourceInputPath, inputHash, inputs)
  const sourceContextPath = select(source.sourceContextPath, contextHash, [join(dir, 'context.json')])
  const sourceProjectConfigPath = source.sourceProjectConfigHash ? select(source.sourceProjectConfigPath, source.sourceProjectConfigHash, [join(dir, 'project-config.json')]) : source.sourceProjectConfigPath
  let projectSnapshot = false
  try { projectSnapshot = Array.isArray(JSON.parse(readFileSync(join(dir, 'viewer-snapshot.json'), 'utf8')).tasks) } catch { /* A missing snapshot cannot establish project provenance. */ }
  if ((projectSnapshot || source.sourceProjectPeriod || source.sourceProjectConfigPath || source.sourceProjectConfigHash) && (!source.sourceProjectConfigHash || !sourceProjectConfigPath || !source.sourceProjectPeriod)) throw new Error('项目版本缺少可核对的配置或周期，请重新生成项目报告。')
  return { ...source, sourceSpecPath, sourceSpecHash: specHash, sourceInputPath, sourceInputHash: inputHash, sourceContextPath, sourceContextHash: contextHash, sourceProjectConfigPath }
}
