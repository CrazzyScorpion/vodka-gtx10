import { extraLocales, zhCNExtra } from './locales/extra'
import { gtxPtBR, gtxPtBRPatterns, translateShown, translateText } from './locales/gtx'
import { ptBRShell } from './locales/pt-BR'
import { zhCN } from './locales/zh-CN'
import type { Language } from './types'

export const LAUNCHER_LANGUAGES: readonly [Language, string][] = [
  ['en', 'English'],
  ['zh-CN', '简体中文'],
  ['zh-TW', '繁體中文'],
  ['es', 'Español'],
  ['pt-BR', 'Português (Brasil)'],
  ['fr', 'Français'],
  ['de', 'Deutsch'],
  ['ru', 'Русский'],
  ['it', 'Italiano'],
  ['pl', 'Polski'],
  ['tr', 'Türkçe'],
  ['ko', '한국어'],
]

const SUPPORTED = new Set<string>(LAUNCHER_LANGUAGES.map(([code]) => code))
const ZH_CN_MERGED: Record<string, string> = { ...zhCN, ...zhCNExtra }
const PT_BR_MERGED: Record<string, string> = { ...ptBRShell, ...extraLocales['pt-BR'], ...gtxPtBR }
const NO_TABLE: Record<string, string> = {}

let language: Language = 'en'

export function setLanguage(value: unknown): Language {
  language = typeof value === 'string' && SUPPORTED.has(value) ? (value as Language) : 'en'
  document.documentElement.lang = language
  return language
}

export function getLanguage(): Language {
  return language
}

function lookup(source: string): string {
  if (language === 'en') return source
  if (language === 'zh-CN') {
    return Object.hasOwn(ZH_CN_MERGED, source) ? ZH_CN_MERGED[source] : source
  }
  if (language === 'pt-BR') return translateText(source, PT_BR_MERGED, gtxPtBRPatterns)
  const table = extraLocales[language]
  return table && Object.hasOwn(table, source) ? table[source] : source
}

/* ------------------------------------------------------- text written without t() */

// Much of the shell's markup is written in English without t(). An observer translates
// those texts, and the title, aria-label and placeholder attributes, as they are put on
// screen, and remembers the English each one had, so a later language change starts from it.

interface Shown {
  english: string
  shown: string
}

const ATTRIBUTES = ['title', 'aria-label', 'placeholder']
const UNTRANSLATED = 'script, style, textarea, [translate="no"]'
const shownTexts = new WeakMap<Node, Shown>()
const shownAttributes = new WeakMap<Element, Map<string, Shown>>()

function shownIn(english: string): string {
  if (language === 'en') return english
  if (language === 'pt-BR') return translateShown(english, PT_BR_MERGED, gtxPtBRPatterns)
  const table = language === 'zh-CN' ? ZH_CN_MERGED : (extraLocales[language] ?? NO_TABLE)
  return translateShown(english, table, [])
}

// The English behind `current`: the remembered one when `current` is what was shown.
function localized(record: Shown | undefined, current: string): Shown {
  const english = record && record.shown === current ? record.english : current
  return { english, shown: shownIn(english) }
}

function localizeText(node: Node): void {
  if (node.parentElement?.closest(UNTRANSLATED)) return
  const current = node.nodeValue ?? ''
  const next = localized(shownTexts.get(node), current)
  if (next.shown !== current) node.nodeValue = next.shown
  if (next.shown === next.english) shownTexts.delete(node)
  else shownTexts.set(node, next)
}

function localizeAttribute(element: Element, name: string): void {
  const current = element.getAttribute(name)
  if (current === null || element.closest(UNTRANSLATED)) return
  let records = shownAttributes.get(element)
  const next = localized(records?.get(name), current)
  if (next.shown !== current) element.setAttribute(name, next.shown)
  if (next.shown === next.english) records?.delete(name)
  else {
    if (!records) shownAttributes.set(element, (records = new Map()))
    records.set(name, next)
  }
}

/** Shows `root` in the active language, or back in English. */
export function localizeTree(root: Node): void {
  if (root.nodeType === Node.TEXT_NODE) return localizeText(root)
  if (!(root instanceof Element) || root.closest(UNTRANSLATED)) return
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode: node =>
      node instanceof Element && node.matches(UNTRANSLATED) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  })
  for (let node: Node | null = root; node; node = walker.nextNode()) {
    if (node.nodeType === Node.TEXT_NODE) localizeText(node)
    else ATTRIBUTES.forEach(name => localizeAttribute(node as Element, name))
  }
}

/** Keeps every text put under `root` in the active language from now on. */
export function watchTranslations(root: Element): MutationObserver {
  const observer = new MutationObserver(records => {
    if (language === 'en') return
    for (const record of records) {
      if (record.type === 'childList') record.addedNodes.forEach(localizeTree)
      else if (record.type === 'characterData') localizeText(record.target)
      else if (record.attributeName) localizeAttribute(record.target as Element, record.attributeName)
    }
  })
  observer.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRIBUTES })
  localizeTree(root)
  return observer
}

/** Translates `source` into the active launcher language, falling back to English. */
export function t(source: string, ...args: (string | number)[]): string {
  const text = lookup(source)
  return args.length ? text.replace(/\{(\d+)\}/g, (key, index) => String(args[Number(index)] ?? key)) : text
}
