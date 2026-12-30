/**
 * Composes the browser editor from feature-owned source modules. The modules
 * share one IIFE scope for now so the existing local API and load behavior
 * stay stable while editor state moves behind explicit module boundaries.
 */
import { runtimeState } from './whiteboard-runtime/runtime-state'
import { runtimeRendering } from './whiteboard-runtime/runtime-rendering'
import { runtimePersistence } from './whiteboard-runtime/runtime-persistence'
import { runtimeElements } from './whiteboard-runtime/runtime-elements'
import { runtimePointer } from './whiteboard-runtime/runtime-pointer'
import { runtimeHistory } from './whiteboard-runtime/runtime-history'
import { runtimeMindmap } from './whiteboard-runtime/runtime-mindmap'
import { runtimeLayout } from './whiteboard-runtime/runtime-layout'
import { runtimeText } from './whiteboard-runtime/runtime-text'
import { runtimeNavigation } from './whiteboard-runtime/runtime-navigation'
import { runtimeExports } from './whiteboard-runtime/runtime-exports'
import { runtimeControls } from './whiteboard-runtime/runtime-controls'
import { whiteboardCollaborationRuntime } from './review-whiteboard-collaboration-ui'
import { MAX_WHITEBOARD_IMAGE_BYTES } from './review-whiteboard-model'

export function whiteboardPageRuntime(boardId: string): string {
  const sections = [runtimeState, runtimeRendering, runtimePersistence, runtimeElements, runtimePointer, runtimeHistory, runtimeMindmap, runtimeLayout, runtimeText, runtimeNavigation, runtimeExports, runtimeControls].map(section => section.replace('__WHITEBOARD_ID_JSON__', JSON.stringify(boardId)).replaceAll('__MAX_WHITEBOARD_IMAGE_BYTES__', String(MAX_WHITEBOARD_IMAGE_BYTES)))
  return `(()=>{\n${sections.join('\n')}\n${whiteboardCollaborationRuntime}\nload().then(()=>refreshComments()).catch(error=>say(error.message,true));\n})()`
}
