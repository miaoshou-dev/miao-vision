import { describe, expect, it } from 'vitest'
import { deckTextTargets } from './review-deck-text'
import type { DeckSpec } from '../deck-types'

describe('direct deck text targets', () => {
  it('maps rendered ordinary fields and excludes verified or evidence-linked slides', () => {
    const spec: DeckSpec = { slides: [
      { layout: 'text-points', title: 'Plan', bullets: ['First', 'Second'], annotation: 'not rendered' },
      { layout: 'text-chart', title: 'Details', bullets: ['Third'], annotation: 'Note' },
      { layout: 'text-points', title: 'Verified', claimStatus: 'verified-claim', bullets: ['Protected'] },
      { layout: 'text-points', title: 'Evidence', evidence: ['e1'], bullets: ['Protected'] }
    ] }
    expect(deckTextTargets(spec).map(item => item.path)).toEqual([
      'slides[0].title', 'slides[0].bullets[0]', 'slides[0].bullets[1]',
      'slides[1].title', 'slides[1].bullets[0]', 'slides[1].annotation'
    ])
  })
})
