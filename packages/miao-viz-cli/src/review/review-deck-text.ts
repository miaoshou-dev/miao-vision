import type { DeckSpec, SlideSpec } from '../deck-types'

/** Fields rendered as plain text and not associated with a verified conclusion. */
export function deckTextTargets(spec: DeckSpec) {
  return (spec.slides ?? []).flatMap((slide: SlideSpec, slideIndex: number) => {
    const protectedText = slide.claimStatus === 'verified-claim' || Boolean(slide.evidence?.length || slide.derivedFrom?.length || slide.check || slide.sourceRefs?.some(ref => ref.kind === 'verified-claim'))
    if (protectedText) return []
    const base = `slides[${slideIndex}]`
    const result: Array<{ path: string; kind: string; title: string; slideIndex: number; id: string; directEdit: boolean }> = []
    const add = (field: string, kind: string, title: string) => result.push({ path: `${base}.${field}`, kind, title, slideIndex, id: `slide-${slideIndex}-${field}`, directEdit: true })
    if (typeof slide.title === 'string' && !['quote-focus', 'ending'].includes(slide.layout)) add('title', 'slideTitle', slide.title)
    if (slide.layout === 'cover') {
      add('claim', 'slideSubtitle', slide.claim ?? spec.description ?? '')
      add('eyebrow', 'slideByline', slide.eyebrow ?? '')
    }
    if (['text-points', 'text-chart'].includes(slide.layout)) slide.bullets?.forEach((text, index) => add(`bullets[${index}]`, 'slideBullet', text))
    if (slide.layout === 'text-chart' && slide.annotation) add('annotation', 'slideAnnotation', slide.annotation)
    return result
  })
}
