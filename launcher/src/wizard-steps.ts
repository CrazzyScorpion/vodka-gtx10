// The setup wizard's rule for moving on, and the labels it shows: pure, so `node --test` checks
// them without a window.

export type WizardStep = 'pc' | 'game' | 'engine' | 'components' | 'settings' | 'shaders' | 'play'

export const STEPS: readonly WizardStep[] = ['pc', 'game', 'engine', 'components', 'settings', 'shaders', 'play']

/** What the wizard knows when it decides: each fact belongs to one step. */
export interface WizardFacts {
  /** Problems on this PC that stop the game from running. */
  pcBlocking: number
  gameOk: boolean
  engineOk: boolean
  requiredRuntimesOk: boolean
  shadersDone: boolean
  shadersSkipped: boolean
}

/** Whether `step` is done and the wizard may go on. The settings step always is; play is the last. */
export function canAdvance(step: WizardStep, f: WizardFacts): boolean {
  switch (step) {
    case 'pc': return f.pcBlocking === 0
    case 'game': return f.gameOk
    case 'engine': return f.engineOk
    case 'components': return f.requiredRuntimesOk
    case 'settings': return true
    case 'shaders': return f.shadersDone || f.shadersSkipped
    case 'play': return false
  }
}

/** The step a (re)started wizard shows: the first one not done. */
export function firstPending(f: WizardFacts): WizardStep {
  return STEPS.find((step) => !canAdvance(step, f)) ?? 'play'
}

/**
 * Whether the engine step is done: only an install the wizard finished counts. A `vodka.exe`
 * beside a launcher opened from an extracted zip does not, so Install still runs there and
 * the saves, the cache and the shortcuts end up in that folder.
 */
export function engineInstalled(cfg: { paths: { larpExe: string }; wizard: { installDir: string } }): boolean {
  return !!cfg.paths.larpExe && !!cfg.wizard.installDir
}

/** Whether the shaders were built: a skip also stamps the engine, so a stamp alone does not say. */
export function shadersBuilt(wizard: { shaders: unknown; shadersSkipped: boolean }): boolean {
  return !!wizard.shaders && !wizard.shadersSkipped
}

/** How many runtimes the engine list has (runtimes.rs), shown before the list loads. */
export const RUNTIME_COUNT = 4

/** The frame generation choices: value and English label. */
export const FRAME_GENERATION: readonly [string, string][] = [['2x', '2×'], ['off', 'Off']]

export function frameGenerationLabel(value: string): string {
  return FRAME_GENERATION.find(([v]) => v === value)?.[1] ?? value
}

/** Megabytes as gigabytes with one decimal, in the language's own decimal mark. */
export function formatGb(mb: number | null, language: string): string {
  if (mb === null) return '—'
  const number = new Intl.NumberFormat(language, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
  return `${number.format(mb / 1024)} GB`
}
