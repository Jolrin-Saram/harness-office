export type Station = 'read' | 'edit' | 'test' | 'git' | 'shell' | 'web' | 'plan' | 'mcp' | 'ask' | 'wait' | 'rest' | 'mail'

export type Verdict = 'continue' | 'narrow' | 'handoff' | 'block' | 'skip'

export type Entry = {
  kind: 'call' | 'verdict' | 'interrupt' | 'retry' | 'run' | 'compact' | 'spawn' | 'report' | 'error' | 'abort' | 'prompt' | 'mail'
  skill: string
  phase: number
  verdict?: Verdict
  note?: string
}

export type Place = { room: number | 'lobby' | 'hot' | 'exit'; spot: number }

export type Actor = {
  id: string
  label: string
  kind: 'main' | 'sub' | 'client'
  hue: number
  tool: string | null
  place: Place
  x: number
  y: number
  path: [number, number][]
  move: number
  isDone: boolean
  /** what Claude holds: the station of the tool in use */
  prop?: Station | null
}

export type Run = {
  phase: number | null
  active: string | null
  visited: number[]
  gates: Record<string, Verdict>
  retry: number
  interrupt: boolean
  mode: 'plan' | 'exec' | null
  ctx: number | null
  log: Entry[]
  actors: Actor[]
  hues: number
  /** when cld last moved Claude (ms); within CLD_HOLD_MS the phase rooms keep him */
  cldAt?: number
  /** outside cld work: the room Claude works in for the tool in use */
  station?: Station | null
  /** unread mail in the lobby mailbox: notifications and messages that reached the session */
  mail?: number
}

declare module 'claude-code' {
  interface PluginState {
    'harness-office': { run: Shaped<Run> }
  }
}
