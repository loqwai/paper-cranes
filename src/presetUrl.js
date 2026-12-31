/**
 * Creates a preset URL by combining the visualizer base URL with preset parameters
 * @param {string} visualizerUrl - Base visualizer URL
 * @param {string} line - Line containing a preset URL
 * @returns {string} Combined URL with merged parameters
 */
export const getPresetUrl = (visualizerUrl, line) => {
  const presetUrlMatch = line.match(/https?:\/\/[^\s]+/)
  if (!presetUrlMatch) return visualizerUrl

  const presetUrl = new URL(presetUrlMatch[0])
  // The author's desk setup, not part of the look: it asks to share a tab instead of using the mic
  if (presetUrl.searchParams.get('audio') === 'tab') presetUrl.searchParams.delete('audio')
  const baseUrl = new URL(visualizerUrl, window.location.href)
  const resultUrl = new URL(baseUrl.pathname, window.location.origin)

  // Preset params first, visualizer params override. SKIP `controller` here — `.set()` collapses
  // duplicate keys, which silently drops a chained controller (lattice-nav + lattice-controls →
  // just the last one) and breaks panning. The chain is reattached below with `.append()`.
  for (const [key, value] of presetUrl.searchParams) {
    if (key === 'controller') continue
    resultUrl.searchParams.set(key, value)
  }
  for (const [key, value] of baseUrl.searchParams) {
    if (key === 'controller') continue
    resultUrl.searchParams.set(key, value)
  }

  // Reattach the controller CHAIN in order, preserving duplicates. Visualizer wins if it declares
  // its own controllers; otherwise the preset's full pipeline is kept.
  const baseControllers = baseUrl.searchParams.getAll('controller')
  const controllers = baseControllers.length ? baseControllers : presetUrl.searchParams.getAll('controller')
  controllers.forEach((controller) => resultUrl.searchParams.append('controller', controller))

  resultUrl.pathname = ''

  return resultUrl.toString()
}
