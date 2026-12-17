// The tag the Console shows before a line: pure, so `node --test` checks it without a window.

export type LogLevel = 'error' | 'warn' | 'info' | 'out' | 'sys'

export interface LogTag {
  label: string
  level: LogLevel
}

/** An engine log line: its time, then the level it was written at. */
const ENGINE_LEVEL = /^\S+Z\s+(TRACE|DEBUG|INFO|WARN|ERROR)\s/

/**
 * The tag of a line from `source` ('stdout', 'stderr' or the launcher's own). The engine
 * writes every level of its log to stderr, so a stderr line is tagged by the level it
 * names; one that names none (a panic, an exit error) stays an error.
 */
export function logTag(source: string, text: string): LogTag {
  if (source === 'stdout') return { label: 'OUT', level: 'out' }
  if (source !== 'stderr') return { label: 'SYS', level: 'sys' }
  switch (ENGINE_LEVEL.exec(text)?.[1]) {
    case 'ERROR': return { label: 'ERR', level: 'error' }
    case 'WARN': return { label: 'WARN', level: 'warn' }
    case 'INFO': return { label: 'INFO', level: 'info' }
    case 'DEBUG': return { label: 'DEBUG', level: 'info' }
    case 'TRACE': return { label: 'TRACE', level: 'info' }
    default: return { label: 'ERR', level: 'error' }
  }
}
