import type { Actor, Entry, Place, Run, Station, Verdict } from '../types'

export const PHASES = [
  '모드 판정', '부트스트랩', '협업 컨텍스트', '워크플로·통제', '지식베이스 조회', '기획',
  '일정 분할', '구현', '검증 & 루프', 'KB 등록', '기록 보존', '압축 안전', '마감',
]

// Mirrors the coverage map in cld-harness/SKILL.md; orchestrator and harness are phase 0.
export const MAP: Record<string, number[]> = {
  'cld-orchestrator': [0],
  'cld-harness': [0],
  'cld-project-setup-applier': [1],
  'cld-cooperation-memory': [2, 12],
  'cld-cooperator': [2],
  'cld-project-workflow': [3],
  'cld-project-control-guard': [3, 8],
  'cld-obsidian-kb': [4, 9, 12],
  'cld-failure-asset-index-reader': [4, 8],
  'cld-failure-pattern-guard': [4, 8],
  'cld-shared-module-index-reader': [4],
  'cld-planner-role': [5],
  'cld-change-impact-checker': [5],
  'cld-config-runtime-guard': [5],
  'cld-module-reuse-harness': [5],
  'cld-linter': [5, 8],
  'cld-plan-packetizer': [5],
  'cld-plan-mode-guard': [5],
  'cld-step-scheduler': [6],
  'cld-generator-role': [7],
  'cld-evaluator-role': [8],
  'cld-auto-loop-guard': [8],
  'cld-shared-module-registrar': [9],
  'cld-failure-asset-registrar': [9],
  'cld-doc-sync-keeper': [10],
  'cld-version-build-keeper': [10],
  'cld-agent-updater': [10],
  'cld-context-guard': [11],
  'cld-compact-memory-guard': [11],
}

export const JOB: Record<string, string> = {
  'cld-orchestrator': '총괄 디렉터', 'cld-harness': '운영 매니저',
  'cld-project-setup-applier': '셋업 엔지니어', 'cld-cooperation-memory': '인수인계 담당',
  'cld-cooperator': '협업 조정관', 'cld-project-workflow': '워크플로 코치',
  'cld-project-control-guard': '변경 통제관', 'cld-obsidian-kb': '지식 사서',
  'cld-failure-asset-index-reader': '사고기록 조사관', 'cld-failure-pattern-guard': '재발방지 감시관',
  'cld-shared-module-index-reader': '모듈 사서', 'cld-planner-role': '기획자',
  'cld-change-impact-checker': '영향도 분석가', 'cld-config-runtime-guard': '환경설정 엔지니어',
  'cld-module-reuse-harness': '재사용 컨설턴트', 'cld-linter': '코드 검수관',
  'cld-plan-packetizer': '작업지시서 담당', 'cld-plan-mode-guard': '기획실 보안관',
  'cld-step-scheduler': '일정 관리자', 'cld-generator-role': '개발자',
  'cld-evaluator-role': 'QA 리드', 'cld-auto-loop-guard': '재시도 통제관',
  'cld-shared-module-registrar': '모듈 등록 담당', 'cld-failure-asset-registrar': '사고사례 기록관',
  'cld-doc-sync-keeper': '문서 관리자', 'cld-version-build-keeper': '릴리스 매니저',
  'cld-agent-updater': '규정 개정 담당', 'cld-context-guard': '메모리 관제사',
  'cld-compact-memory-guard': '백업 담당',
}

// each phase room is a department; ACTION is what its staff member is doing while Claude waits at the desk
export const DEPT = [
  '접수처', '시설관리팀', '협업실', '통제실', '자료실', '기획팀',
  '일정관리실', '개발팀', 'QA실', '기록보관소', '문서실', '백업센터', '결재실',
]

export const ACTION: Record<string, string> = {
  'cld-orchestrator': '업무 배정 중', 'cld-harness': '공정 점검 중',
  'cld-project-setup-applier': '사무실 세팅 중', 'cld-cooperation-memory': '인수인계 정리',
  'cld-cooperator': '담당 조율 중', 'cld-project-workflow': '절차 확인 중',
  'cld-project-control-guard': '변경 심사 중', 'cld-obsidian-kb': '자료 찾는 중',
  'cld-failure-asset-index-reader': '사고기록 열람', 'cld-failure-pattern-guard': '재발 점검 중',
  'cld-shared-module-index-reader': '모듈 대장 열람', 'cld-planner-role': '기획서 작성 중',
  'cld-change-impact-checker': '영향 분석 중', 'cld-config-runtime-guard': '환경 점검 중',
  'cld-module-reuse-harness': '재사용 검토 중', 'cld-linter': '규칙 검사 중',
  'cld-plan-packetizer': '지시서 묶는 중', 'cld-plan-mode-guard': '출입 통제 중',
  'cld-step-scheduler': '일정 쪼개는 중', 'cld-generator-role': '코드 작성 중',
  'cld-evaluator-role': '테스트 실행 중', 'cld-auto-loop-guard': '재시도 심사 중',
  'cld-shared-module-registrar': '모듈 등록 중', 'cld-failure-asset-registrar': '사고사례 기록',
  'cld-doc-sync-keeper': '문서 맞추는 중', 'cld-version-build-keeper': '릴리스 점검 중',
  'cld-agent-updater': '규정 개정 중', 'cld-context-guard': '메모리 확인 중',
  'cld-compact-memory-guard': '백업 저장 중',
}

// ---- work outside cld: each kind of tool has its room; within CLD_HOLD_MS of cld work Claude stays put ----
export const CLD_HOLD_MS = 180000
export const STATIONS: Record<Station, Place> = {
  read: { room: 4, spot: 0 }, edit: { room: 7, spot: 0 }, test: { room: 8, spot: 0 }, git: { room: 12, spot: 0 },
  shell: { room: 1, spot: 0 }, web: { room: 2, spot: 0 }, plan: { room: 6, spot: 0 }, mcp: { room: 3, spot: 0 },
  ask: { room: 'lobby', spot: 0 }, wait: { room: 12, spot: 1 }, rest: { room: 'hot', spot: 99 }, mail: { room: 'lobby', spot: 9 },
}
export const STATION_NAME: Record<Station, string> = {
  read: '자료실', edit: '개발팀', test: 'QA실', git: '결재실', shell: '시설관리팀', web: '협업실',
  plan: '일정관리실', mcp: '통제실', ask: '로비', wait: '결재실', rest: '휴게 공간', mail: '우편함',
}

const READS = ['Read', 'Glob', 'Grep', 'LS', 'NotebookRead']
const EDITS = ['Edit', 'Write', 'MultiEdit', 'NotebookEdit']
const PLANS = ['TodoWrite', 'TaskCreate', 'TaskUpdate', 'TaskList', 'TaskGet', 'mcp__ccd_turn__update_plan']
const ASKS = ['AskUserQuestion', 'ExitPlanMode', 'EnterPlanMode']

export function stationOf(tool: string, input: Record<string, unknown>): Station | null {
  if (READS.includes(tool)) return 'read'
  if (EDITS.includes(tool)) return 'edit'
  if (PLANS.includes(tool)) return 'plan'
  if (ASKS.includes(tool)) return 'ask'
  if (tool === 'Bash' || tool === 'PowerShell') {
    const cmd = String(input.command ?? '')
    if (/(^|[\s;&|(])(git|gh)\s/.test(cmd)) return 'git'
    if (/\b(test|tests|pytest|jest|vitest|tsc|lint|eslint|build|validate)\b/.test(cmd)) return 'test'
    return 'shell'
  }
  if (tool === 'WebSearch' || tool === 'WebFetch' || /^mcp__(Claude_Browser|claude-in-chrome)__/.test(tool)) return 'web'
  if (tool.startsWith('mcp__')) return 'mcp'
  return null
}

export const isCldMode = (r: Run, now: number) => r.cldAt !== undefined && now - r.cldAt < CLD_HOLD_MS

export function goStation(r: Run, now: number, station: Station): Run {
  if (isCldMode(r, now) || r.station === station) return r
  return placeMain({ ...r, station })
}

export const VERDICTS: Verdict[] = ['continue', 'narrow', 'handoff', 'block', 'skip']
const INTERRUPTERS = ['cld-context-guard', 'cld-compact-memory-guard']
const LOG_MAX = 40

export const EMPTY: Run = {
  phase: null, active: null, visited: [], gates: {}, retry: 0, interrupt: false,
  mode: null, ctx: null, log: [], actors: [], hues: 0,
}

export function staffOf(phase: number): string[] {
  return Object.keys(MAP).filter(k => MAP[k]?.includes(phase))
}

export function skillKey(raw: string): string | null {
  const name = (raw.split(':').pop() ?? '').trim()
  const key = name.startsWith('cld-') ? name : `cld-${name}`
  return MAP[key] ? key : null
}

const push = (log: Entry[], ...more: Entry[]) => [...log, ...more].slice(-LOG_MAX)

// ---- layout: 4x4 grid of rooms, corridors under each row, aisles between columns ----
export const COL = 158
export const ROW = 140
export const RW = 142
export const RH = 110
export const VIEW_W = 640
export const VIEW_H = 8 + 3 * ROW + RH + 8
export const SLOT: Record<string, number> = {
  0: 0, 1: 1, 2: 2, 3: 3, 7: 4, 6: 5, 5: 6, 4: 7, 8: 8, 9: 9, 10: 10, 11: 11, lobby: 12, 12: 13, hot: 14,
}

type Pt = { x: number; y: number }

export function roomRect(room: number | 'lobby' | 'hot') {
  const s = SLOT[String(room)] ?? 12
  const x = 8 + (s % 4) * COL
  const y = 8 + Math.floor(s / 4) * ROW
  return { x, y, w: room === 'hot' ? RW * 2 + 16 : RW, h: RH }
}

export function deskPoint(room: number, i: number): Pt {
  const r = roomRect(room)
  return { x: r.x + 18 + (i % 4) * 35, y: r.y + (i < 4 ? 50 : 86) }
}

type Room = number | 'lobby' | 'hot'
const ROOMS: Room[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 'lobby', 'hot']

// Rooms on the top three rows open onto the corridor below them; the bottom row opens upward.
export function doorPoint(room: Room): Pt {
  const r = roomRect(room)
  const isBottomRow = Math.floor((SLOT[String(room)] ?? 12) / 4) === 3
  return { x: r.x + (isBottomRow && room !== 'hot' ? r.w - 44 : r.w / 2), y: isBottomRow ? r.y : r.y + r.h }
}

function roomAt(p: Pt): Room | null {
  return ROOMS.find(room => {
    const r = roomRect(room)
    return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h
  }) ?? null
}

export function placePoint(place: Place, kind: Actor['kind']): Pt {
  const shift = kind === 'sub' ? 11 : 0
  if (place.room === 'exit') return { x: -14, y: 8 + 3 * ROW - 15 }
  if (place.room === 'lobby') {
    const r = roomRect('lobby')
    if (place.spot === 9) return mailboxPoint()
    return { x: r.x + 60 + shift + (place.spot % 3) * 22, y: r.y + 70 }
  }
  if (place.room === 'hot') {
    const r = roomRect('hot')
    if (place.spot === 99) return { x: r.x + r.w - 34, y: r.y + 98 }
    return { x: r.x + 28 + (place.spot % 6) * 48, y: r.y + 72 }
  }
  const d = deskPoint(place.room, place.spot)
  return { x: d.x + shift, y: d.y + 16 }
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
const rowOf = (y: number) => clamp(Math.floor((y - 8) / ROW), 0, 3)
export const corridor = (row: number) => (row < 3 ? 8 + row * ROW + RH + 15 : 8 + 3 * ROW - 15)

// Out through the room's door, along corridors and aisles, in through the other door.
export function route(a: Pt, b: Pt): Pt[] {
  const ra = roomAt(a)
  const rb = roomAt(b)
  if (ra !== null && ra === rb) return [a, b]
  const da = ra === null ? null : doorPoint(ra)
  const db = rb === null ? null : doorPoint(rb)
  const s = da ?? a
  const e = db ?? b
  const cs = corridor(rowOf(s.y))
  const ce = corridor(rowOf(e.y))
  const mid = (s.x + e.x) / 2
  const aisle = [COL, COL * 2, COL * 3].reduce((best, x) => (Math.abs(x - mid) < Math.abs(best - mid) ? x : best))
  const pts = [
    a,
    ...(da ? [{ x: da.x, y: a.y }, da] : []),
    { x: s.x, y: cs },
    ...(cs === ce ? [] : [{ x: aisle, y: cs }, { x: aisle, y: ce }]),
    { x: e.x, y: ce },
    ...(db ? [db, { x: db.x, y: b.y }] : []),
    b,
  ]
  return pts.filter((p, i) => i === 0 || p.x !== pts[i - 1]!.x || p.y !== pts[i - 1]!.y)
}

function moved(a: Actor, place: Place): Actor {
  const t = placePoint(place, a.kind)
  if (t.x === a.x && t.y === a.y) return { ...a, place }
  const path = route({ x: a.x, y: a.y }, t).map(p => [Math.round(p.x), Math.round(p.y)] as [number, number])
  return { ...a, place, x: t.x, y: t.y, path, move: a.move + 1 }
}

function mainActor(r: Run): Actor {
  const found = r.actors.find(a => a.kind === 'main')
  if (found) return found
  const p = placePoint({ room: 'lobby', spot: 0 }, 'main')
  return {
    id: 'main', label: 'Claude', kind: 'main', hue: 0, tool: null,
    place: { room: 'lobby', spot: 0 }, x: p.x, y: p.y, path: [], move: 0, isDone: false,
  }
}

function withActor(r: Run, a: Actor): Run {
  const rest = r.actors.filter(x => x.id !== a.id)
  return { ...r, actors: a.kind === 'main' ? [a, ...rest] : [...rest, a] }
}

export function mainPlace(r: Run): Place {
  if (r.station) return STATIONS[r.station]
  if (r.phase === null || !r.active) return { room: 'lobby', spot: 0 }
  const room = r.interrupt ? (r.active === 'cld-obsidian-kb' ? 4 : 11) : r.phase
  return { room, spot: Math.max(0, staffOf(room).indexOf(r.active)) }
}

export function placeMain(r: Run, tool?: string | null, prop?: Station | null): Run {
  const a = mainActor(r)
  return withActor(r, { ...moved(a, mainPlace(r)), tool: tool === undefined ? a.tool : tool, prop: prop === undefined ? a.prop ?? null : prop })
}

export function applyCall(r: Run, skill: string): Run {
  const cur = r.phase
  const isNewRun =
    (skill === 'cld-orchestrator' && cur !== null && cur > 0) ||
    (skill === 'cld-harness' && cur !== null && cur > 1)
  const base: Run = isNewRun ? { ...EMPTY, ctx: r.ctx, log: r.log, actors: r.actors, hues: r.hues } : { ...r, station: null }
  const at = isNewRun ? null : cur
  const tool = `Skill · ${skill.slice(4)}`

  const isInterrupt =
    at !== null &&
    ((INTERRUPTERS.includes(skill) && at < 10) || (skill === 'cld-obsidian-kb' && base.interrupt))
  if (isInterrupt) {
    const next = { ...base, active: skill, interrupt: true, log: push(base.log, { kind: 'interrupt', skill, phase: at }) }
    return placeMain(next, tool)
  }

  const list = MAP[skill] ?? [0]
  const ahead = at === null ? list : list.filter(p => p >= at)
  const phase = Math.min(...(ahead.length ? ahead : list))
  const isRetry = phase === 7 && at === 8
  const extra: Entry[] = [
    ...(isNewRun ? [{ kind: 'run' as const, skill, phase: 0 }] : []),
    ...(isRetry ? [{ kind: 'retry' as const, skill, phase }] : []),
  ]
  const next: Run = {
    ...base,
    phase,
    active: skill,
    interrupt: false,
    retry: base.retry + (isRetry ? 1 : 0),
    visited: base.visited.includes(phase) ? base.visited : [...base.visited, phase],
    log: push(base.log, ...extra, { kind: 'call', skill, phase }),
  }
  return placeMain(next, tool)
}

export function applyVerdict(
  r: Run, skill: string, verdict: Verdict, note: string, phase?: number, mode?: 'plan' | 'exec',
): Run {
  const ph = phase ?? r.phase ?? MAP[skill]?.[0] ?? 0
  const next: Run = {
    ...r,
    station: null,
    phase: ph,
    active: skill,
    mode: mode ?? r.mode,
    visited: r.visited.includes(ph) ? r.visited : [...r.visited, ph],
    gates: { ...r.gates, [`${skill}@${ph}`]: verdict },
    log: push(r.log, { kind: 'verdict', skill, phase: ph, verdict, note }),
  }
  return placeMain(next)
}

export function spawnSub(r: Run, id: string, label: string): Run {
  if (r.actors.some(a => a.id === id)) return r
  const door = placePoint({ room: 'exit', spot: 0 }, 'sub')
  const taken = new Set(r.actors.filter(a => a.kind === 'sub' && !a.isDone && a.place.room === 'hot').map(a => a.place.spot))
  let spot = 0
  while (taken.has(spot)) spot++
  const a: Actor = {
    id, label, kind: 'sub', hue: r.hues + 1, tool: '출근 중', place: { room: 'exit', spot: 0 },
    x: door.x, y: door.y, path: [], move: 0, isDone: false,
  }
  const next = withActor({ ...r, hues: r.hues + 1 }, moved(a, { room: 'hot', spot }))
  return { ...next, log: push(next.log, { kind: 'spawn', skill: label, phase: r.phase ?? 0 }) }
}

export function subTool(r: Run, id: string, tool: string, skill: string | null): Run {
  const a = r.actors.find(x => x.id === id)
  if (!a || a.isDone) return r
  if (!skill) return withActor(r, { ...a, tool })
  const room = Math.min(...(MAP[skill] ?? [0]))
  return withActor(r, { ...moved(a, { room, spot: Math.max(0, staffOf(room).indexOf(skill)) }), tool })
}

export function finishSub(r: Run, id: string, failed: boolean): Run {
  const a = r.actors.find(x => x.id === id)
  if (!a) return r
  const next = withActor(r, { ...moved(a, { room: 'exit', spot: 0 }), isDone: true, tool: failed ? '중단됨' : '완료' })
  return { ...next, log: push(next.log, { kind: 'report', skill: a.label, phase: r.phase ?? 0, note: failed ? 'failed' : 'done' }) }
}

export function removeSub(r: Run, id: string): Run {
  return { ...r, actors: r.actors.filter(a => a.id !== id) }
}

export function setMainTool(r: Run, tool: string | null, prop?: Station | null): Run {
  const a = mainActor(r)
  if (a.tool === tool && (prop === undefined || (a.prop ?? null) === prop) && r.actors.length) return r
  return placeMain(r, tool, prop)
}

// the person's request: a client walks in from the exit to the reception desk with it
export function spawnClient(r: Run, id: string): Run {
  if (r.actors.some(a => a.kind === 'client' && !a.isDone)) return { ...r, log: push(r.log, { kind: 'prompt', skill: '', phase: r.phase ?? 0 }) }
  const door = placePoint({ room: 'exit', spot: 0 }, 'client')
  const a: Actor = {
    id, label: '고객', kind: 'client', hue: 0, tool: '요청서 전달', place: { room: 'exit', spot: 0 },
    x: door.x, y: door.y, path: [], move: 0, isDone: false,
  }
  const next = withActor(r, moved(a, { room: 'lobby', spot: 1 }))
  return { ...next, log: push(next.log, { kind: 'prompt', skill: '', phase: r.phase ?? 0 }) }
}

export function leaveClient(r: Run, id: string): Run {
  const a = r.actors.find(x => x.id === id)
  if (!a || a.isDone) return r
  return withActor(r, { ...moved(a, { room: 'exit', spot: 0 }), isDone: true, tool: null })
}

// the mailbox stands at the bottom right of the lobby; Claude reads mail standing to its left
export function mailboxPoint(): Pt {
  const r = roomRect('lobby')
  return { x: r.x + 92, y: r.y + 94 }
}

export const MAIL_KIND: Record<string, string> = {
  'task-notification': '작업 알림', 'peer-send-message': '동료 메시지', 'scheduled-trigger': '예약 작업',
  'projects-relay': '프로젝트 메시지', 'slack-ping': '슬랙 호출', unclassified: '우편',
}

export function receiveMail(r: Run, what: string): Run {
  return { ...r, mail: (r.mail ?? 0) + 1, log: push(r.log, { kind: 'mail', skill: what, phase: r.phase ?? 0 }) }
}

export function logEvent(r: Run, kind: 'error' | 'abort', what: string): Run {
  return { ...r, log: push(r.log, { kind, skill: what, phase: r.phase ?? 0 }) }
}

// ---- display text, shared by the pane, the popup and antigravity/server.mjs ----
export const TONE: Record<Verdict, string> = { continue: 'ok', narrow: 'warn', handoff: 'info', block: 'bad', skip: '' }
export const VLABEL: Record<Verdict, string> = {
  continue: '승인', narrow: '조정', handoff: '인계', block: '반려', skip: '생략',
}

export function entryText(e: Entry): string {
  const who = JOB[e.skill] ?? e.skill
  const desk = `${e.phase}단계 ${DEPT[e.phase] ?? ''} ${who}`
  if (e.kind === 'verdict') return `${desk} [${VLABEL[e.verdict!]}]${e.note ? ` · ${e.note}` : ''}`
  if (e.kind === 'interrupt') return `인터럽트 · ${who} (컨텍스트 저장)`
  if (e.kind === 'retry') return '재작업 지시 → 7단계 개발팀으로 서류 반송'
  if (e.kind === 'run') return '새 작업 시작'
  if (e.kind === 'compact') return '자동 압축 실행'
  if (e.kind === 'spawn') return `외부 인력 출근 · ${e.skill}`
  if (e.kind === 'error') return `업무 차질 · ${e.skill} 실패`
  if (e.kind === 'abort') return '작업 중단 · 사용자가 멈춤'
  if (e.kind === 'prompt') return '고객 요청 접수'
  if (e.kind === 'mail') return `우편 도착 · ${e.skill}`
  if (e.kind === 'report') return `외부 인력 퇴근 · ${e.skill}${e.note === 'failed' ? ' (중단)' : ''}`
  return `${desk}에게 검토 요청`
}

export const entryTone = (e: Entry) =>
  e.kind === 'error' ? 'bad' : e.kind === 'retry' || e.kind === 'interrupt' || e.kind === 'abort' ? 'warn' : e.verdict ? TONE[e.verdict]
    : e.kind === 'spawn' || e.kind === 'report' || e.kind === 'prompt' || e.kind === 'mail' ? 'info' : ''

export function headline(r: Run, now: number) {
  const subs = r.actors.filter(a => a.kind === 'sub' && !a.isDone).length
  const general = r.station && !isCldMode(r, now)
  return {
    title: general ? `일반 근무 · ${STATION_NAME[r.station!]}` : r.phase === null ? '대기 중 · cld 작업 없음' : `${r.phase}단계 · ${PHASES[r.phase] ?? ''}${r.mode ? (r.mode === 'plan' ? ' [계획 모드]' : ' [실행 모드]') : ''}`,
    sub: `재시도 ${r.retry}회 · 서브에이전트 ${subs}명 · 컨텍스트 ${r.ctx === null ? '—' : `${r.ctx}%`}`,
    subs,
  }
}
