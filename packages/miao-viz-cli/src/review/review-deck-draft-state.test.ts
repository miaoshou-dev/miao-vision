import { runInNewContext } from 'node:vm'
import { describe, expect, it } from 'vitest'
import { deckTextDraftRuntime } from './review-deck-text-drafts'

function runtime(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial))
  let fail = false
  const storage = { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => { if (fail) throw Error('quota'); data.set(key, value) }, removeItem: (key: string) => data.delete(key) }
  const api = runInNewContext(`${deckTextDraftRuntime}; ({deckTextDraft, setDeckTextDraft, discardDeckTextDraft, readDeckTextDrafts, carryDeckTextDrafts})`, { localStorage: storage, ui: { coverSpecHash: 'hash' }, setDeckSaveState() {}, Date, Map, Set, Object, JSON })
  return { ...api, data, fail: () => { fail = true } }
}

describe('deck text draft state', () => {
  const run = { runId: 'parent', artifact: { fingerprints: { specHash: 'hash' } } }
  const title = { path: 'slides[1].title', title: 'Original' }, other = { path: 'slides[2].title', title: 'Other' }
  it('preserves multiple baselines and retains edits made while saving', () => {
    const state = runtime()
    state.setDeckTextDraft(run, title, 'Submitted'); state.setDeckTextDraft(run, other, 'Other draft')
    state.setDeckTextDraft(run, title, 'Typed while saving')
    state.carryDeckTextDrafts(run, 'child', 'newhash', [{ path: title.path, value: 'Submitted' }])
    expect(state.readDeckTextDrafts({ runId: 'child' })).toMatchObject({
      [title.path]: { original: 'Submitted', value: 'Typed while saving', specHash: 'newhash' },
      [other.path]: { original: 'Other', value: 'Other draft', specHash: 'newhash' }
    })
    state.discardDeckTextDraft(run, title)
    expect(state.readDeckTextDrafts(run)[other.path].value).toBe('Other draft')
  })
  it('preserves malformed stored drafts rather than replacing them', () => {
    const key = 'miao-viewer-deck-text-v2:parent', state = runtime({ [key]: '{invalid' })
    expect(state.setDeckTextDraft(run, title, 'New input')).toBe(false)
    expect(state.data.get(key)).toBe('{invalid')
    expect(state.deckTextDraft(run, title).value).toBe('New input')
  })
  it('retains legacy keys and keeps unsaved input in memory on storage failure', () => {
    const key = `miao-viewer-deck-draft:parent:${title.path}`, state = runtime({ [key]: 'Legacy' })
    expect(state.deckTextDraft(run, title)).toMatchObject({ original: 'Original', value: 'Legacy', specHash: 'hash' })
    expect(state.data.get(key)).toBe('Legacy')
    state.fail()
    expect(state.setDeckTextDraft(run, title, 'Unsaved input')).toBe(false)
    expect(state.deckTextDraft(run, title).value).toBe('Unsaved input')
  })
})
