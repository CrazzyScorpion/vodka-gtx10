// The setup wizard: the launcher's first start, from "is this PC able to" to the game open.
// It owns `root` until it resolves; the steps' rule for moving on is in wizard-steps.ts.

import { invoke } from '@tauri-apps/api/core'
import { listen, type UnlistenFn } from '@tauri-apps/api/event'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { open } from '@tauri-apps/plugin-dialog'
import { icons } from './controls'
import { getLanguage, t } from './i18n'
import type {
  Config,
  GameInfo,
  Package,
  PcCheck,
  ProcessStatus,
  RuntimeProgress,
  ShaderStamp,
  UpdateProgress,
  Values,
} from './types'
import {
  FRAME_GENERATION,
  STEPS,
  canAdvance,
  engineInstalled,
  firstPending,
  formatGb,
  frameGenerationLabel,
  shadersBuilt,
  type WizardFacts,
  type WizardStep,
} from './wizard-steps'

/** How the wizard ended: the player clicked Play, or asked for the launcher. */
export type WizardEnd = 'play' | 'launcher'

const STEP_LABELS: Record<WizardStep, string> = {
  pc: 'This PC',
  game: 'Game',
  engine: 'Engine',
  components: 'Components',
  settings: 'Settings',
  shaders: 'Shaders',
  play: 'Play',
}

/** Download size and licence of each runtime, as its maker ships it. */
const COMPONENT_INFO: Record<string, { size: string; license: string }> = {
  agility: { size: '5 MB', license: 'Microsoft DirectX 12 Agility SDK License' },
  sdl: { size: '3 MB', license: 'zlib License' },
  fsr: { size: '84 MB', license: 'MIT License' },
  xess: { size: '97 MB', license: 'Intel Simplified Software License' },
}

/** Translation alone took 5 min 18 s on the GTX 1080's 12-thread processor. */
const SHADER_MINUTES_AT_12_THREADS = 5.3

const RESOLUTIONS = ['1280x720', '1600x900', '1920x1080', '2560x1440']
const UPSCALERS: [string, string][] = [['xess', 'Intel XeSS'], ['fsr', 'AMD FSR']]
const UPSCALER_NAMES: Record<string, string> = { xess: 'XeSS', fsr: 'FSR', dlss: 'DLSS', off: 'Off' }
const MODES = ['ultra quality', 'quality', 'balanced', 'performance', 'ultra performance']
/** 'ultra quality' → 'Ultra quality', the key t() knows. */
const modeLabel = (mode: string) => t(mode.replace(/^./, c => c.toUpperCase()))
const VCREDIST_PROBLEM = 'The Microsoft Visual C++ 2015–2022 x64 runtime is missing.'

interface WizardState {
  step: WizardStep
  facts: WizardFacts
  busy: boolean
  error: string
  /** The hand-off's notes, shown until the player moves to another step. */
  notes: string[]
  pc: PcCheck | null
  game: GameInfo | null
  installDir: string
  engineProgress: UpdateProgress | null
  restarting: boolean
  runtimes: Package[]
  runtimeProgress: RuntimeProgress | null
  settingsWritten: boolean | null
  settings: Values
  shader: ProcessStatus | null
  shaderStarted: number | null
}

function esc(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, ch => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] ?? ch
  ))
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function gb(mb: number | null): string {
  return formatGb(mb, getLanguage())
}

function minutes(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000))
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

function runtimesOk(list: Package[]): boolean {
  return list.length > 0 && list.every(pkg => !pkg.required || pkg.status === 'Verified')
}

/**
 * Runs the wizard in `root` and resolves when the player clicks Play (`'play'`: the caller
 * starts the game) or "Open the launcher", with `cfg.wizard.done` already saved.
 */
export async function runWizard(
  root: HTMLElement,
  cfg: Config,
  save: (c: Config) => Promise<void>,
  notes: string[] = [],
): Promise<WizardEnd> {
  const state: WizardState = {
    notes,
    step: 'pc',
    facts: {
      pcBlocking: 0,
      gameOk: false,
      engineOk: engineInstalled(cfg),
      requiredRuntimesOk: false,
      shadersDone: shadersBuilt(cfg.wizard),
      shadersSkipped: cfg.wizard.shadersSkipped,
    },
    busy: false,
    error: '',
    pc: null,
    game: null,
    installDir: cfg.wizard.installDir,
    engineProgress: null,
    restarting: false,
    runtimes: [],
    runtimeProgress: null,
    settingsWritten: null,
    settings: {},
    shader: null,
    shaderStarted: null,
  }
  let finish: (end: WizardEnd) => void = () => {}
  const ended = new Promise<WizardEnd>(resolve => { finish = resolve })
  let gpuPreferenceSet = false

  root.innerHTML = `
    <div class="app-frame wizard" id="wizard">
      <div class="titlebar" data-tauri-drag-region>
        <div class="titlebar-brand" data-tauri-drag-region>
          <span class="titlebar-mark">${icons.brand}</span>
          <span class="titlebar-name" data-tauri-drag-region>VODKA GTX 10</span>
          <span class="titlebar-pill" data-tauri-drag-region>${esc(t('Setup'))}</span>
        </div>
        <div class="win-controls">
          <button type="button" class="win-btn" data-action="win-min" aria-label="${esc(t('Minimize window'))}">${icons.winMin}</button>
          <button type="button" class="win-btn close" data-action="win-close" aria-label="${esc(t('Close window'))}">${icons.winClose}</button>
        </div>
      </div>
      <ol class="wizard-steps" id="wizard-steps"></ol>
      <main class="wizard-body" id="wizard-body"></main>
      <footer class="wizard-footer">
        <p class="wizard-error" id="wizard-error" role="alert"></p>
        <button type="button" class="btn ghost" data-action="back" id="wizard-back">${esc(t('Back'))}</button>
        <button type="button" class="btn primary" data-action="next" id="wizard-next">${esc(t('Next'))}</button>
      </footer>
    </div>`

  const body = root.querySelector<HTMLElement>('#wizard-body')!
  const stepsBar = root.querySelector<HTMLElement>('#wizard-steps')!
  const errorLine = root.querySelector<HTMLElement>('#wizard-error')!
  const backButton = root.querySelector<HTMLButtonElement>('#wizard-back')!
  const nextButton = root.querySelector<HTMLButtonElement>('#wizard-next')!

  /* ---------------------------------------------------------------- facts */

  async function checkPc(): Promise<void> {
    const installDir = state.installDir || await invoke<string>('default_install_dir')
    state.pc = await invoke<PcCheck>('pc_check', { installDir })
    state.facts.pcBlocking = state.pc.problems.filter(p => p.blocking).length
  }

  async function checkGame(dir: string): Promise<void> {
    try {
      state.game = await invoke<GameInfo>('inspect_game', { dir })
      state.facts.gameOk = true
    } catch (error) {
      state.game = null
      state.facts.gameOk = false
      throw error
    }
  }

  async function checkRuntimes(): Promise<void> {
    if (!cfg.paths.larpExe) return
    state.runtimes = await invoke<Package[]>('runtime_status', { larpExe: cfg.paths.larpExe })
    state.facts.requiredRuntimesOk = runtimesOk(state.runtimes)
  }

  /* -------------------------------------------------------------- actions */

  async function guard(work: () => Promise<void>): Promise<void> {
    if (state.busy) return
    state.busy = true
    state.error = ''
    render()
    try {
      await work()
    } catch (error) {
      state.error = message(error)
    } finally {
      state.busy = false
      render()
    }
  }

  async function go(step: WizardStep): Promise<void> {
    state.step = step
    state.error = ''
    cfg.wizard.step = step
    await save(cfg)
    render()
    await enter(step)
  }

  /** What a step loads when it opens. */
  async function enter(step: WizardStep): Promise<void> {
    if (step === 'pc' && !state.pc) await guard(checkPc)
    if (step === 'engine' && !state.installDir) {
      state.installDir = await invoke<string>('default_install_dir')
      render()
    }
    if (step === 'components') await guard(checkRuntimes)
    if (step === 'settings' && state.settingsWritten === null) {
      await guard(async () => {
        state.settingsWritten = await invoke<boolean>('apply_tested_settings', { dataDir: cfg.paths.dataDir })
        state.settings = await invoke<Values>('load_settings', { dataDir: cfg.paths.dataDir })
      })
    }
  }

  async function next(): Promise<void> {
    const index = STEPS.indexOf(state.step)
    if (!canAdvance(state.step, state.facts) || index >= STEPS.length - 1) return
    if (state.step === 'components' && state.pc?.report.multiGpu && !gpuPreferenceSet) {
      // Two graphics cards: Windows is told to run vodka.exe on the NVIDIA one.
      gpuPreferenceSet = true
      try {
        await invoke<string>('pc_fix', { config: cfg, id: 'gpupref' })
      } catch (error) {
        state.error = message(error)
      }
    }
    await go(STEPS[index + 1])
  }

  async function chooseGame(): Promise<void> {
    const chosen = await open({ directory: true, title: t('Choose the game folder') })
    if (typeof chosen !== 'string') return
    await guard(async () => {
      cfg.paths.gameDir = chosen
      await checkGame(chosen)
      await save(cfg)
    })
  }

  async function chooseInstallDir(): Promise<void> {
    const chosen = await open({ directory: true, title: t('Choose the install folder'), defaultPath: state.installDir || undefined })
    if (typeof chosen === 'string') {
      // A folder such as D:\Jogos gets a VODKA-GTX10 folder of its own, shown before Install.
      state.installDir = await invoke<string>('install_target', { dir: chosen })
      render()
    }
  }

  async function installEngine(): Promise<void> {
    await guard(async () => {
      await invoke<void>('check_install_dir', { dir: state.installDir, gameDir: cfg.paths.gameDir })
      await invoke('install_engine', { installDir: state.installDir })
      state.restarting = true
      render()
      // Saves the installed config, makes the shortcuts and starts the launcher from the
      // install folder, which goes on at the components step; this one exits.
      await invoke<void>('finish_install', { installDir: state.installDir, gameDir: cfg.paths.gameDir, language: cfg.language })
    })
  }

  async function installRuntimes(): Promise<void> {
    await guard(async () => {
      try {
        state.runtimes = await invoke<Package[]>('install_runtimes', { larpExe: cfg.paths.larpExe, id: null })
      } finally {
        state.runtimeProgress = null
        await checkRuntimes()
      }
    })
  }

  async function changeSetting(key: string, value: string): Promise<void> {
    await guard(async () => {
      if (key === 'resolution') {
        cfg.launch.resolution = value
        await save(cfg)
      } else {
        state.settings = await invoke<Values>('save_settings', { dataDir: cfg.paths.dataDir, changes: { [key]: value } })
      }
    })
  }

  async function buildShaders(): Promise<void> {
    await guard(async () => {
      state.shaderStarted = Date.now()
      state.shader = null
      await invoke<void>('start_process', { config: cfg, kind: 'shaders', changes: {} })
    })
  }

  async function shadersEnded(status: ProcessStatus): Promise<void> {
    state.shaderStarted = null
    if (status.failed) {
      state.error = status.message
    } else if (status.message !== 'Operation canceled') {
      await guard(async () => {
        const stamp = await invoke<ShaderStamp>('shader_stamp', { larpExe: cfg.paths.larpExe })
        cfg.wizard.shaders = stamp
        cfg.wizard.shadersSkipped = false
        state.facts.shadersDone = true
        await save(cfg)
      })
    }
    render()
  }

  async function skipShaders(): Promise<void> {
    cfg.wizard.shadersSkipped = true
    state.facts.shadersSkipped = true
    // The game builds them at its first start; the engine's stamp lets the Play page say when
    // a later engine needs them again. Without one the launcher only stays quiet about it.
    try {
      cfg.wizard.shaders = await invoke<ShaderStamp>('shader_stamp', { larpExe: cfg.paths.larpExe })
    } catch {
      cfg.wizard.shaders = null
    }
    await save(cfg)
    await go('play')
  }

  async function end(how: WizardEnd): Promise<void> {
    cfg.wizard.done = true
    cfg.wizard.step = 'play'
    await save(cfg)
    finish(how)
  }

  /* ---------------------------------------------------------------- views */

  function pcView(): string {
    const pc = state.pc
    if (!pc) return `<p class="wizard-lead">${esc(t('Checking this PC…'))}</p>`
    const r = pc.report
    const rows: [string, string][] = [
      [t('Graphics card'), r.gpu ?? t('Not found')],
      [t('Video memory'), gb(r.vramMb)],
      [t('NVIDIA driver'), r.driver ?? '—'],
      [t('Memory (RAM)'), gb(r.ramMb)],
      [t('Free disk space'), gb(r.freeDiskMb)],
      [t('AVX2'), r.avx2 ? t('Yes') : t('No')],
      [t('Visual C++ runtime'), r.vcredist ? t('Installed') : t('Missing')],
    ]
    const problems = pc.problems.length
      ? `<ul class="wizard-problems">${pc.problems.map(p => `
          <li class="${p.blocking ? 'is-blocking' : 'is-warning'}">${esc(t(p.text))}</li>`).join('')}
        </ul>`
      : `<p class="wizard-ok">${icons.check}<span>${esc(t('Everything the game needs is here.'))}</span></p>`
    const vcredist = pc.problems.some(p => p.text === VCREDIST_PROBLEM)
    return `
      <p class="wizard-lead">${esc(t('VODKA GTX 10 runs the Xbox Series version of the game on NVIDIA GeForce GTX 10 cards. This is what the launcher found.'))}</p>
      <dl class="wizard-facts">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
      ${problems}
      ${r.multiGpu ? `<p class="wizard-note">${esc(t('This PC has more than one graphics card: after the components, the launcher sets Windows to run vodka.exe on the NVIDIA card.'))}</p>` : ''}
      <div class="wizard-actions">
        ${vcredist ? `<button type="button" class="btn" data-action="vcredist">${icons.download}<span>${esc(t('Download Visual C++'))}</span></button>` : ''}
        <button type="button" class="btn ghost" data-action="recheck">${icons.refresh}<span>${esc(t('Check again'))}</span></button>
      </div>`
  }

  function gameView(): string {
    const found = state.game
      ? `<p class="wizard-ok">${icons.check}<span>${esc(t('Found {0}, title {1}.', state.game.exe.split(/[\\/]/).pop() ?? '', state.game.titleId ?? '—'))}</span></p>`
      : ''
    return `
      <p class="wizard-lead">${esc(t("The folder of the game's Xbox Series version, with game_scarlett_master.exe and MicrosoftGame.config. The launcher never downloads or changes game files."))}</p>
      <div class="wizard-path">
        <code>${esc(cfg.paths.gameDir || t('No folder chosen'))}</code>
        <button type="button" class="btn" data-action="choose-game">${icons.folder}<span>${esc(t('Choose folder…'))}</span></button>
      </div>
      ${found}`
  }

  function engineView(): string {
    if (state.facts.engineOk && !state.restarting) {
      return `<p class="wizard-ok">${icons.check}<span>${esc(t('The engine is installed in {0}.', cfg.wizard.installDir || cfg.paths.larpExe))}</span></p>`
    }
    const p = state.engineProgress
    const percent = p?.total ? Math.round((p.bytes / p.total) * 100) : null
    const progress = state.busy
      ? `<div class="wizard-progress">
          <div class="progress-track${percent === null ? ' indeterminate' : ''}"><div class="progress-fill" style="width:${percent ?? 0}%"></div></div>
          <span>${esc(state.restarting ? t('Restarting from the install folder…') : (p ? t(p.message) : t('Starting…')))}${percent === null ? '' : ` · ${percent}%`}</span>
        </div>`
      : ''
    return `
      <p class="wizard-lead">${esc(t('The launcher downloads vodka-gtx10-win64.zip from the latest release of CrazzyScorpion/vodka-gtx10 and checks its SHA-256 before writing anything. Then it starts again from the install folder.'))}</p>
      <label class="wizard-label">${esc(t('Install folder'))}</label>
      <div class="wizard-path">
        <code>${esc(state.installDir)}</code>
        <button type="button" class="btn" data-action="choose-install"${state.busy ? ' disabled' : ''}>${icons.folder}<span>${esc(t('Change…'))}</span></button>
      </div>
      <div class="wizard-actions">
        <button type="button" class="btn primary" data-action="install-engine"${state.busy || !state.installDir ? ' disabled' : ''}>${icons.download}<span>${esc(t('Install'))}</span></button>
      </div>
      ${progress}`
  }

  function componentsView(): string {
    const p = state.runtimeProgress
    const rows = state.runtimes.map(pkg => {
      const info = COMPONENT_INFO[pkg.id]
      const verified = pkg.status === 'Verified'
      return `
        <li class="wizard-component">
          <div>
            <strong>${esc(pkg.title)}</strong>
            <span>${esc(t(pkg.detail))}</span>
            ${info ? `<small>${esc(t('About {0} · {1}', info.size, info.license))}</small>` : ''}
          </div>
          <span class="wizard-badge ${verified ? 'is-ok' : 'is-missing'}">${esc(verified ? t('Verified') : t('Missing'))}</span>
        </li>`
    }).join('')
    const progress = state.busy && p
      ? `<div class="wizard-progress">
          <div class="progress-track${p.total ? '' : ' indeterminate'}"><div class="progress-fill" style="width:${p.total ? Math.round((p.bytes / p.total) * 100) : 0}%"></div></div>
          <span>${esc(t(p.message))}</span>
        </div>`
      : ''
    return `
      <p class="wizard-lead">${esc(t("Four runtimes the engine needs, each from its maker's official download and checked by SHA-256. DLSS is not here: it needs an RTX card."))}</p>
      <ul class="wizard-components">${rows}</ul>
      <div class="wizard-actions">
        <button type="button" class="btn primary" data-action="install-runtimes"${state.busy || state.facts.requiredRuntimesOk ? ' disabled' : ''}>${icons.download}<span>${esc(t('Download all'))}</span></button>
      </div>
      ${progress}`
  }

  function select(key: string, current: string, options: [string, string][]): string {
    return `
      <div class="select-wrap">
        <select class="select-native" data-wizard-setting="${esc(key)}"${state.busy ? ' disabled' : ''}>
          ${options.map(([value, label]) => `<option value="${esc(value)}"${value === current ? ' selected' : ''}>${esc(label)}</option>`).join('')}
        </select>
        <span class="select-chevron">${icons.chevron}</span>
      </div>`
  }

  function settingsView(): string {
    if (state.settingsWritten === null) return `<p class="wizard-lead">${esc(t('Writing the settings…'))}</p>`
    const s = state.settings
    const lead = state.settingsWritten
      ? t('The settings tested on a GTX 1080 were written: XeSS in quality mode, 2× frame generation, 60 FPS, textures one level down, low shadows and reflections, no HDR, vignette or dark screen edges. F10 in the game changes them.')
      : t('This game already had its settings.ini: it was kept as it is. Change the main ones here, or with F10 in the game.')
    const resolution = cfg.launch.resolution === 'default' ? '1920x1080' : cfg.launch.resolution
    return `
      <p class="wizard-lead">${esc(lead)}</p>
      <div class="wizard-form">
        <label>${esc(t('Resolution'))}</label>
        ${select('resolution', resolution, RESOLUTIONS.map(r => [r, r.replace('x', '×')]))}
        <label>${esc(t('Upscaler'))}</label>
        ${select('upscaler', s.upscaler ?? 'xess', UPSCALERS)}
        <label>${esc(t('Upscaler mode'))}</label>
        ${select('upscaler_mode', s.upscaler_mode ?? 'quality', MODES.map(m => [m, modeLabel(m)]))}
        <label>${esc(t('Frame generation'))}</label>
        ${select('frame_generation', s.frame_generation ?? '2x', FRAME_GENERATION.map(([v, l]) => [v, t(l)]))}
      </div>`
  }

  // The count and the clock of a running build, painted into their own element: they move
  // every second, and rebuilding the whole step that often swallows clicks on Cancel.
  function paintShaderProgress(): void {
    const element = body.querySelector<HTMLElement>('[data-shader-progress]')
    const s = state.shader
    if (!element || !s?.active) return
    const done = s.done ?? 0
    const total = s.total ?? 0
    const percent = total ? Math.round((done / total) * 100) : null
    const elapsed = state.shaderStarted ? Date.now() - state.shaderStarted : 0
    // The build's pace is far from even (slow first minutes, then fast), so the estimate
    // comes from the measured build scaled by this processor's threads, not from the pace.
    const threads = navigator.hardwareConcurrency || 12
    const expected = (SHADER_MINUTES_AT_12_THREADS * 60_000 * 12) / threads
    const eta = expected > elapsed ? expected - elapsed : null
    element.innerHTML = `
      <div class="progress-track${percent === null ? ' indeterminate' : ''}"><div class="progress-fill" style="width:${percent ?? 0}%"></div></div>
      <span>${total ? esc(t('{0} of {1}', done.toLocaleString(), total.toLocaleString())) : esc(t('Starting…'))}
        · ${esc(t('{0} elapsed', minutes(elapsed)))}${eta === null ? '' : ` · ${esc(t('about {0} left', minutes(eta)))}`}</span>`
  }

  function shadersView(): string {
    const running = !!state.shader?.active
    const progress = running ? '<div class="wizard-progress" data-shader-progress></div>' : ''
    const done = state.facts.shadersDone && !running
    return `
      <p class="wizard-lead">${esc(t("The engine translates the game's shaders once, so the first start does not wait for them: about 5 minutes on a 12-thread processor, and the PC is busy meanwhile. The start screen still prepares the graphics for a while after that."))}</p>
      ${done ? `<p class="wizard-ok">${icons.check}<span>${esc(t('Shaders built for driver {0}.', cfg.wizard.shaders?.driver || '—'))}</span></p>` : ''}
      <div class="wizard-actions">
        ${running
          ? `<button type="button" class="btn" data-action="cancel-shaders">${icons.stop}<span>${esc(t('Cancel'))}</span></button>`
          : `<button type="button" class="btn primary" data-action="build-shaders"${state.busy ? ' disabled' : ''}>${icons.shaders}<span>${esc(done ? t('Build again') : t('Build shaders'))}</span></button>
             ${done ? '' : `<button type="button" class="btn ghost" data-action="skip-shaders">${esc(t('Skip'))}</button>`}`}
      </div>
      ${progress}
      ${done || running ? '' : `<p class="wizard-note">${esc(t('Skipping is allowed: the first start then stays on the start screen for about 20 minutes while the game builds them.'))}</p>`}`
  }

  function playView(): string {
    const s = state.settings
    const frameGeneration = (s.frame_generation ?? '2x') === 'off'
      ? t('frame generation off')
      : t('frame generation {0}', frameGenerationLabel(s.frame_generation ?? '2x'))
    const rows: [string, string][] = [
      [t('Game'), cfg.paths.gameDir],
      [t('Install folder'), cfg.wizard.installDir || cfg.paths.larpExe],
      [t('Console profile'), 'Xbox Series S'],
      [t('Picture'), `${t(UPSCALER_NAMES[s.upscaler ?? 'xess'] ?? s.upscaler ?? '')} · ${modeLabel(s.upscaler_mode ?? 'quality')} · ${frameGeneration}`],
      [t('Shaders'), shadersBuilt(cfg.wizard) ? t('Built') : t('Skipped: the first start takes about 20 minutes')],
    ]
    return `
      <p class="wizard-lead">${esc(t('Everything is in place. The launcher also made a "VODKA GTX 10" shortcut on the Desktop and in the Start menu.'))}</p>
      <dl class="wizard-facts">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
      <div class="wizard-actions">
        <button type="button" class="btn primary btn-launch" data-action="play">${icons.play}<span>${esc(t('Play'))}</span></button>
        <button type="button" class="btn ghost" data-action="to-launcher">${esc(t('Open the launcher'))}</button>
      </div>`
  }

  const TITLES: Record<WizardStep, string> = {
    pc: 'Check this PC',
    game: 'Choose the game folder',
    engine: 'Install the engine',
    components: 'Download the components',
    settings: 'Picture settings',
    shaders: 'Build the shaders',
    play: 'Ready to play',
  }

  const VIEWS: Record<WizardStep, () => string> = {
    pc: pcView,
    game: gameView,
    engine: engineView,
    components: componentsView,
    settings: settingsView,
    shaders: shadersView,
    play: playView,
  }

  function render(): void {
    const current = STEPS.indexOf(state.step)
    stepsBar.innerHTML = STEPS.map((step, i) => `
      <li class="${i < current ? 'is-done' : i === current ? 'is-current' : ''}">
        <span class="wizard-step-number">${i < current ? icons.check : i + 1}</span>
        <span>${esc(t(STEP_LABELS[step]))}</span>
      </li>`).join('')
    body.innerHTML = `<h1>${esc(t(TITLES[state.step]))}</h1>${VIEWS[state.step]()}`
    paintShaderProgress()
    errorLine.textContent = state.error ? t(state.error) : state.notes.map(note => t(note)).join(' ')
    const shaderRunning = !!state.shader?.active
    backButton.disabled = current === 0 || state.busy || shaderRunning
    nextButton.hidden = state.step === 'play'
    nextButton.disabled = state.busy || shaderRunning || !canAdvance(state.step, state.facts)
  }

  /* --------------------------------------------------------------- events */

  // `root` becomes the launcher's after the wizard: its listeners go with the wizard.
  const listening = new AbortController()
  root.addEventListener('click', event => {
    const target = (event.target as HTMLElement).closest<HTMLElement>('[data-action]')
    if (!target || (target as HTMLButtonElement).disabled) return
    const action = target.dataset.action
    void (async () => {
      switch (action) {
        case 'win-min': await getCurrentWindow().minimize(); break
        case 'win-close': await getCurrentWindow().close(); break
        case 'back': {
          state.notes = []
          const index = STEPS.indexOf(state.step)
          if (index > 0) await go(STEPS[index - 1])
          break
        }
        case 'next': state.notes = []; await next(); break
        case 'recheck': await guard(checkPc); break
        case 'vcredist': await guard(() => invoke<void>('open_link', { name: 'vcredist' })); break
        case 'choose-game': await chooseGame(); break
        case 'choose-install': await chooseInstallDir(); break
        case 'install-engine': await installEngine(); break
        case 'install-runtimes': await installRuntimes(); break
        case 'build-shaders': await buildShaders(); break
        case 'cancel-shaders': await guard(() => invoke<void>('stop_process')); break
        case 'skip-shaders': await skipShaders(); break
        case 'play': await end('play'); break
        case 'to-launcher': await end('launcher'); break
      }
    })().catch(error => {
      state.error = message(error)
      render()
    })
  }, { signal: listening.signal })

  root.addEventListener('change', event => {
    const target = event.target as HTMLSelectElement
    const key = target.dataset.wizardSetting
    if (key) void changeSetting(key, target.value)
  }, { signal: listening.signal })

  const unlisten: UnlistenFn[] = await Promise.all([
    listen<UpdateProgress>('update-progress', ({ payload }) => {
      state.engineProgress = payload
      if (state.step === 'engine') render()
    }),
    listen<RuntimeProgress>('runtime-progress', ({ payload }) => {
      state.runtimeProgress = payload
      if (state.step === 'components') render()
    }),
    listen<ProcessStatus>('process-status', ({ payload }) => {
      if (payload.kind !== 'shaders') return
      const wasActive = !!state.shader?.active
      state.shader = payload
      if (wasActive && !payload.active) void shadersEnded(payload)
      else if (state.step === 'shaders') {
        // A new count only repaints the progress; the step itself changes when the build starts.
        if (wasActive) paintShaderProgress()
        else render()
      }
    }),
  ])
  // The elapsed time moves even when no new shader is counted.
  const ticker = window.setInterval(() => {
    if (state.step === 'shaders' && state.shader?.active) paintShaderProgress()
  }, 1000)

  /* ---------------------------------------------------------------- start */

  // The facts of a restarted wizard, then the first step it has not finished: never past
  // the step it was on, so the settings step is always shown once.
  render()
  await Promise.allSettled([
    checkPc(),
    cfg.paths.gameDir ? checkGame(cfg.paths.gameDir) : Promise.resolve(),
    checkRuntimes(),
  ])
  const pending = STEPS.indexOf(firstPending(state.facts))
  const saved = Math.max(0, STEPS.indexOf(cfg.wizard.step))
  await go(STEPS[Math.min(pending, saved)])

  const how = await ended
  window.clearInterval(ticker)
  listening.abort()
  unlisten.forEach(stop => stop())
  root.innerHTML = ''
  return how
}
