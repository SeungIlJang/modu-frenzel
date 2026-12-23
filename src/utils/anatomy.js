// Pure helpers for the anatomy figures: resolving a scene into a full state and deciding which drawing layers show.
// Kept free of DOM and Vue so tests can check every scene against the SVG files.

export const DEFAULT_STATE = Object.freeze({
  figure: 'section', glottis: 'open', palate: 'neutral', tongue: 'rest', root: 'rest', nose: 'open', lips: 'closed',
  larynx: 'rest', flow: 'none', trapped: 'none', pressure: 'off', ear: 'rest', inset: 'none', pose: 'none', depth: 'none', panel: 'none',
})

// Values each state key may take, per figure. Tests use this to prove every value has a drawing.
export const STATE_VALUES = {
  glottis: ['open', 'closed'], palate: ['up', 'neutral', 'down'], tongue: ['rest', 't', 'k', 'back'], root: ['rest', 'up'],
  nose: ['open', 'plugged'], lips: ['open', 'closed'], larynx: ['rest', 'up'], flow: ['none', 'nose', 'mouth', 'ear', 'lungs'],
  trapped: ['none', 'rest', 't', 'k', 'back'], pressure: ['off', 'on'], ear: ['rest', 'pushed'], inset: ['none', 'glottis', 'glottis-open', 'root', 'palate'],
}

export const TONGUE_LOCKS = ['t', 'k', 'back']

/** Turns scene data into a complete state. `tongue: "chosen"` uses the learner's saved tongue position. */
export function resolveScene(scene, { tongue = 't', overrides = {} } = {}) {
  const state = { ...DEFAULT_STATE }
  for (const [key, value] of Object.entries(scene || {})) {
    if (key in DEFAULT_STATE) state[key] = value
  }
  if (state.tongue === 'chosen') state.tongue = TONGUE_LOCKS.includes(tongue) ? tongue : 't'
  // Trapped air is the space behind the tongue seal, so it follows the tongue position.
  if (scene?.trapped === true) state.trapped = state.tongue
  else if (scene?.trapped === false || scene?.trapped == null) state.trapped = 'none'
  if (scene?.pressure === true) state.pressure = 'on'
  else if (scene?.pressure === false || scene?.pressure == null) state.pressure = 'off'
  return { ...state, ...overrides }
}

/** `data-show` grammar: "key=a|b&other=c" — every clause must match. */
export function layerVisible(expression, state) {
  return expression.split('&').every(clause => {
    const [key, values] = clause.split('=')
    return values.split('|').includes(String(state[key.trim()]))
  })
}

/** Picks a label position that may depend on state: [x,y] or {by:"tongue", "t":[x,y], ...,"default":[x,y]}. */
export function placeAt(spec, state) {
  if (!spec || Array.isArray(spec)) return spec
  return spec[state[spec.by]] || spec.default
}

/** Lists the marker kinds a scene shows, for the legend under the figure. */
export function markerKinds(state) {
  const kinds = []
  if (state.flow !== 'none') kinds.push('flow')
  if (state.trapped !== 'none') kinds.push('trapped')
  if (state.pressure === 'on') kinds.push('pressure')
  const sealed = state.glottis === 'closed' || state.nose === 'plugged' || TONGUE_LOCKS.includes(state.tongue) || state.palate !== 'neutral'
  if (state.figure === 'section' && sealed) kinds.push('seal')
  return kinds
}

/** Extracts every data-show expression and id from an SVG string (used by tests and the preview). */
export function svgLayers(svg) {
  return [...svg.matchAll(/data-show="([^"]+)"/g)].map(m => m[1].replace(/&amp;/g, '&'))
}
