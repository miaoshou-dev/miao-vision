import { describe, expect, it } from 'vitest'
import { parseCreateRequest, viewerTemplates } from './review-create'

describe('Viewer creation requests', () => {
  it('uses the registered template catalogue and rejects mismatched types', () => {
    expect(viewerTemplates().poster.some(item => item.id === 'data-poster-ranking')).toBe(true)
    expect(viewerTemplates().project.some(item => item.id === 'project-periodic')).toBe(true)
    expect(() => parseCreateRequest({ kind: 'deck', input: '/tmp/data.csv', intent: 'review', template: 'data-poster-ranking' })).toThrow('Template')
  })
  it('requires absolute local inputs and project mappings and dates', () => {
    expect(() => parseCreateRequest({ kind: 'report', input: 'data.csv', intent: 'review', template: 'composition-review' })).toThrow('absolute')
    expect(() => parseCreateRequest({ kind: 'project', input: '/tmp/data.csv', intent: 'review', template: 'project-periodic' })).toThrow('configuration')
    expect(parseCreateRequest({ kind: 'project', input: '/tmp/data.csv', intent: 'review', template: 'project-periodic', projectConfig: '/tmp/config.json', periodStart: '2026-01-01', periodEnd: '2026-01-31' }).kind).toBe('project')
  })
})
