export const runtimeControls = `
window.addEventListener('whiteboard-geometry-ready',event=>{geometry=event.detail;document.documentElement.dataset.whiteboardGeometry='ready';draw()});
`
