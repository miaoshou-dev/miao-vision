import { describe, expect, it } from 'vitest'
import { parseCreateRequest, viewerTemplates } from './review-create'

describe('Viewer creation requests', () => {
  it('uses the registered template catalogue and rejects mismatched types', () => {
    expect(viewerTemplates().poster.some(item => item.id === 'data-poster-ranking')).toBe(true)
    expect(viewerTemplates().project.some(item => item.id === 'project-periodic')).toBe(true)
    expect(() => parseCreateRequest({ kind: 'deck', input: '/tmp/data.csv', intent: 'review', template: 'data-poster-ranking' })).toThrow('Template')
  })
  it('exposes readable Chinese names while preserving internal template ids', () => {
    const snapshot = viewerTemplates().report.find(item => item.id === 'snapshot-overview')
    expect(snapshot).toMatchObject({ name: '静态对比与排名', description: expect.stringContaining('没有日期字段') })
    expect(viewerTemplates().deck[0]).toMatchObject({ id: 'executive-brief', name: '高管简报' })
  })
  it('requires absolute local inputs and project mappings and dates', () => {
    expect(() => parseCreateRequest({ kind: 'report', input: 'data.csv', intent: 'review', template: 'composition-review' })).toThrow('absolute')
    expect(() => parseCreateRequest({ kind: 'project', input: '/tmp/data.csv', intent: 'review', template: 'project-periodic' })).toThrow('configuration')
    expect(parseCreateRequest({ kind: 'project', input: '/tmp/data.csv', intent: 'review', template: 'project-periodic', projectConfig: '/tmp/config.json', periodStart: '2026-01-01', periodEnd: '2026-01-31' }).kind).toBe('project')
  })
})
