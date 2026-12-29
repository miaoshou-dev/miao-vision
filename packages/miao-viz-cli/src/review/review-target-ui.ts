export const targetRuntime = String.raw`
function reportTarget(doc, item, run) {
  if (run.kind === 'deck') {
    const slideIndex = item.kind === 'title' ? 0 : item.slideIndex;
    const slides = [...doc.querySelectorAll('.slide')], slide = slides[slideIndex];
    if (!slide) return null;
    const active = slides.findIndex(node => node.classList.contains('active'));
    const direction = slideIndex >= active ? '#btn-next' : '#btn-prev';
    for (let i = 0; i < Math.abs(slideIndex - active); i++) doc.querySelector(direction)?.click();
    if (item.kind === 'chart') return [...slide.querySelectorAll('[data-miao-chart]')].find(node => node.getAttribute('data-miao-chart') === item.id) || slide.querySelector('[data-chart-index="' + item.chartIndex + '"]') || slide;
    if (item.kind === 'slideTitle' || item.kind === 'title') return slide.querySelector('h1,.slide-title') || slide;
    if (item.kind === 'slideClaim') return slide.querySelector('.slide-claim,.sub') || slide;
    if (item.kind === 'slideSubtitle') return slide.querySelector('.slide-cover .sub') || slide;
    if (item.kind === 'slideByline') return slide.querySelector('.slide-cover .meta') || slide;
    if (item.kind === 'slideBullet') return slide.querySelectorAll('.slide-pts li')[Number(/bullets\[(\d+)\]/.exec(item.path)?.[1])];
    if (item.kind === 'slideAnnotation') return slide.querySelector('.slide-annotation');
    return slide;
  }
  if (item.kind === 'posterTitle') return doc.querySelector('.poster-hero h1');
  if (item.kind === 'posterSubtitle') return doc.querySelector('.poster-subtitle');
  if (item.kind === 'posterFooter') return doc.querySelector('.poster-footer span');
  if (item.kind === 'posterCopy') {
    const index = Number(/callouts\[(\d+)\]/.exec(item.path)?.[1]);
    const callout = doc.querySelectorAll('.poster-callout,.poster-note')[index];
    return item.path.endsWith('.title') ? callout?.querySelector('strong') : item.path.endsWith('.body') ? callout?.querySelector('span') : callout;
  }
  if (item.kind === 'posterChart') return doc.querySelector('.poster-chart');
  if (item.kind === 'title') return doc.querySelector('h1');
  if (item.kind === 'chart' || item.kind === 'kpi' || item.kind === 'table') {
    const charts = [...doc.querySelectorAll('[data-miao-chart]')];
    if (run.artifact?.composition?.sourceProjectConfigPath && item.kind === 'chart') {
      if (item.id === 'project-schedule') return doc.querySelector('.project-gantt-scroll');
      if (item.id === 'project-state') return doc.querySelector('.project-distribution');
    }
    return charts.find(node => node.getAttribute('data-miao-chart') === item.id) || charts[Number(/charts\[(\d+)\]/.exec(item.path)?.[1])];
  }
  if (item.kind === 'insight') return doc.querySelectorAll('.insights-list li')[Number(/insights\[(\d+)\]/.exec(item.path)?.[1])];
  return null;
}
`
