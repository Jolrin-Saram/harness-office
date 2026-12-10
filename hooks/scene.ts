import type { Actor, Run, Station, Verdict } from '../types'
import { ACTION, DEPT, JOB, PHASES, RH, ROW, VIEW_H, VIEW_W, deskPoint, doorPoint, entryText, entryTone, headline, mailboxPoint, mainPlace, roomRect, staffOf } from './office'

// ---- pixel sprites: one sprite pixel is U drawing units, drawn crisp by the page ----
const U = 2
const INK = '#2B2233'
const LEGS = 12

// 12x16, feet at the bottom centre. o outline, h hair, s skin, e eyes, m cheeks, c shirt,
// d shirt shade, t tie, k cap, p trousers, b shoes. Rows 12-15 are the legs the page animates.
const BODY = [
  '...oooooo...',
  '..ohhhhhho..',
  '.ohhhhhhhho.',
  '.ohhhssssho.',
  '.osesssseso.',
  '.osmssssmso.',
  '..osssssso..',
  '..occcccco..',
  '.occcccccco.',
  '.scddccddcs.',
  '..occcccco..',
  '..oppppppo..',
  '..opp..ppo..',
  '..opp..ppo..',
  '..obb..bbo..',
  '..ooo..ooo..',
]
// visitors (subagents) wear a cap with the brim to the front; staff wear ties
const CAPPED = ['...oooooo...', '..okkkkkko..', '.okkkkkkkko.', '.okkkkkkkkko', ...BODY.slice(4)]
const TIED = [...BODY.slice(0, 8), '.occcttccco.', '.scddttddcs.', ...BODY.slice(10)]

const SHIRTS = ['#4F8FE0', '#9B6BE0', '#2FB38A', '#E0609A', '#E0A43A', '#5BC0D8']
const NPC_SHIRTS = ['#6C7A96', '#3E78B8', '#4E8F3A', '#A8476E', '#B07A2A', '#6A5BC0', '#2E8C7A']
const SKINS = ['#F6D2B4', '#E7B48E', '#C98E64', '#F9DFC8']
const HAIRS = ['#3A2A2E', '#7A4A22', '#4B4B55', '#A0432A', '#D9B25A']
const VMARK: Record<Verdict, [string, string]> = {
  continue: ['#3E9A2A', '승인'], narrow: ['#D98A12', '조정'], handoff: ['#2F78C8', '인계'], block: ['#D93A3F', '반려'], skip: ['#8A8396', '생략'],
}

// an approval stamp: a tilted outlined square with the first syllable, like a Korean office seal
function stamp(x: number, y: number, v: Verdict): string {
  const [color, word] = VMARK[v]
  return `<g transform="translate(${x} ${y}) rotate(-12)"><rect x="-6" y="-6" width="12" height="12" rx="2" fill="#FFFDF7" stroke="${color}" stroke-width="1.6"/>` +
    `<text y="3" font-size="7.5" font-weight="800" text-anchor="middle" fill="${color}">${word[0]}</text></g>`
}

export function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16)
  const f = (v: number) => Math.round(v * k).toString(16).padStart(2, '0')
  return `#${f(n >> 16)}${f((n >> 8) & 255)}${f(n & 255)}`
}

function palette(shirt: string, hair: string, skin: string): Record<string, string> {
  return { o: INK, e: INK, h: hair, s: skin, m: '#EE9A86', c: shirt, d: shade(shirt, 0.78), t: '#C23B3B', k: shade(shirt, 0.7), p: '#3B3F58', b: '#4A3A35' }
}

// Horizontal runs of one colour become one rect; legs go in their own groups.
function pixels(rows: string[], pal: Record<string, string>, to = rows.length): string {
  const w = rows[0]!.length
  const x0 = (-w * U) / 2
  const y0 = -to * U
  let body = ''
  let legL = ''
  let legR = ''
  for (let y = 0; y < to; y++) {
    const row = rows[y]!
    for (let x = 0; x < w; ) {
      const ch = row[x]!
      let n = 1
      while (x + n < w && row[x + n] === ch && !(y >= LEGS && x + n === w / 2)) n++
      const fill = pal[ch]
      if (fill) {
        const eye = ch === 'e' ? ` class="eye" style="--k:${pal.s}"` : ''
        const rect = `<rect${eye} x="${x0 + x * U}" y="${y0 + y * U}" width="${n * U}" height="${U}" fill="${fill}"/>`
        if (y < LEGS) body += rect
        else if (x < w / 2) legL += rect
        else legR += rect
      }
      x += n
    }
  }
  return body + (legL ? `<g class="leg-l">${legL}</g><g class="leg-r">${legR}</g>` : '')
}

const textW = (s: string, size: number) => [...s].reduce((n, c) => n + (c.charCodeAt(0) > 0x2e80 ? size : size * 0.6), 0)

function plate(name: string, isMain: boolean): string {
  const w = Math.round(textW(name, 8.5) + 10)
  return (
    `<rect x="${-w / 2}" y="3" width="${w}" height="11" rx="2" fill="${isMain ? '#C8572B' : INK}" opacity="0.92"/>` +
    `<text x="0" y="11.3" font-size="8.5" font-weight="700" text-anchor="middle" fill="#FFF6E6">${esc(name)}</text>`
  )
}

function bubble(text: string, y: number): string {
  const t = text.length > 22 ? `${text.slice(0, 21)}…` : text
  const w = Math.round(Math.max(26, textW(t, 9) + 12))
  return (
    `<rect x="${-w / 2}" y="${y}" width="${w}" height="14" fill="#FFFDF7" stroke="${INK}" stroke-width="1.2"/>` +
    `<path d="M-3 ${y + 14} h6 l-3 4 z" fill="#FFFDF7" stroke="${INK}" stroke-width="1.2" stroke-linejoin="miter"/>` +
    `<rect x="-2.4" y="${y + 13}" width="4.8" height="1.6" fill="#FFFDF7"/>` +
    `<text x="0" y="${y + 10.2}" font-size="9" text-anchor="middle" fill="${INK}">${esc(t)}</text>`
  )
}

// "Office tour: planning wing" → "planning…": the part after a shared "xxx:" or " - " prefix tells siblings apart
export function nameTag(label: string): string {
  const tail = label.split(/[:：]|\s[-–—]\s/).pop()?.trim() || label
  return tail.length > 9 ? `${tail.slice(0, 8)}…` : tail
}

// what Claude holds for the tool in use, drawn at the right hand (inside .spr, so it flips with him)
const box = (x: number, y: number, w: number, h: number, fill: string, line = 1) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${INK}" stroke-width="${line}"/>`
const PROPS: Record<Station, string> = {
  read: box(6, -16, 8, 7, '#3F8FE0') + `<rect x="7.5" y="-14.5" width="5" height="4" fill="#FFFDF7"/>`,
  edit: box(5, -12, 10, 3, '#9AA0AE') + box(6, -18, 8, 6, '#2B2F3A') + `<rect x="7" y="-17" width="6" height="1" fill="#6BE38A"/><rect x="7" y="-15" width="4" height="1" fill="#6BE38A"/>`,
  test: box(6, -17, 8, 9, '#FFFDF7') + `<path d="M7.5 -12.5 l2 2 l3 -4" fill="none" stroke="#3E9A2A" stroke-width="1.4"/>`,
  git: box(6, -16, 8, 7, '#C99A63') + `<rect x="9.5" y="-16" width="1" height="7" fill="#8B5A33"/>`,
  shell: box(6, -17, 8, 7, '#1E1A26') + `<rect x="7" y="-15.5" width="2" height="1" fill="#6BE38A"/><rect x="9.5" y="-15.5" width="3" height="1" fill="#6BE38A"/><rect x="7" y="-13" width="4" height="1" fill="#6BE38A"/>`,
  web: `<circle cx="10" cy="-12.5" r="4" fill="#3F8FE0" stroke="${INK}" stroke-width="1"/><rect x="8" y="-15" width="3" height="2" fill="#5DBB3F"/><rect x="10" y="-12" width="3" height="2" fill="#5DBB3F"/>`,
  plan: box(6, -17, 8, 9, '#F3E7C6') + `<rect x="7.5" y="-15" width="5" height="1" fill="#8B5A33"/><rect x="7.5" y="-13" width="5" height="1" fill="#8B5A33"/><rect x="7.5" y="-11" width="3" height="1" fill="#8B5A33"/>`,
  mcp: box(6, -16, 8, 6, '#6A5BC0') + `<rect x="8" y="-18" width="1.2" height="2" fill="${INK}"/><rect x="11" y="-18" width="1.2" height="2" fill="${INK}"/>`,
  ask: box(6, -17, 8, 8, '#FFD66B') + `<text x="10" y="-10.6" font-size="7" font-weight="800" text-anchor="middle" fill="${INK}">?</text>`,
  wait: box(5, -22, 10, 8, '#FFFDF7') + `<rect x="9.4" y="-14" width="1.2" height="6" fill="#8B5A33"/><text x="10" y="-16" font-size="5" font-weight="800" text-anchor="middle" fill="#D93A3F">결재</text>`,
  mail: box(6, -16, 9, 6, '#FFFDF7') + `<path d="M6 -16 l4.5 3.5 l4.5 -3.5" fill="none" stroke="${INK}" stroke-width="0.8"/>`,
  rest: box(7, -14, 6, 6, '#FFFDF7') + `<rect x="13" y="-12.5" width="2" height="3" fill="none" stroke="${INK}" stroke-width="1"/><rect x="8" y="-13" width="4" height="1.4" fill="#7A4A22"/>`,
}

// `as` draws Claude from another session: a coworker in his own shirt, named after his folder
export function actorBody(a: Actor, as?: { name: string; shirt: string }): string {
  const isMain = a.kind === 'main'
  if (a.kind === 'client') return clientBody(a)
  const shirt = as?.shirt ?? (isMain ? '#E07A4F' : SHIRTS[(a.hue - 1 + SHIRTS.length) % SHIRTS.length]!)
  const name = as?.name ?? (isMain ? `★ ${a.label}` : nameTag(a.label))
  const prop = isMain && a.prop ? `<g class="prop">${PROPS[a.prop]}</g>` : ''
  const skill = a.tool?.startsWith('Skill · ') ? `cld-${a.tool.slice(8)}` : ''
  const say = (skill && ACTION[skill]) || a.tool
  const folder = isMain ? `<g class="carry"><rect x="6" y="-15" width="8" height="7" fill="#F0C531" stroke="${INK}" stroke-width="1"/><rect x="6" y="-16.5" width="4" height="2" fill="#F0C531" stroke="${INK}" stroke-width="1"/><rect x="7.5" y="-12" width="5" height="1" fill="#FFFDF7"/></g>` : ''
  return (
    `<title>${esc(as ? `다른 세션의 Claude · ${as.name}` : isMain ? `${a.label} (메인)` : `서브에이전트 · ${a.label}`)}${a.tool ? ` · ${esc(a.tool)}` : ''}</title>` +
    `<rect x="-9" y="-1.5" width="18" height="3" rx="1.5" fill="#000" opacity="0.22"/>` +
    `<g class="b"><g class="spr">${pixels(isMain ? BODY : CAPPED, palette(shirt, isMain ? '#8A3F1C' : '#3A2A2E', SKINS[0]!))}${folder}${prop}</g></g>` +
    plate(name, isMain && !as) +
    (say ? bubble(say, -52) : '')
  )
}

// the person, as a visiting client in a grey suit with a briefcase
function clientBody(a: Actor): string {
  return (
    `<title>고객 (사용자 요청)</title>` +
    `<rect x="-9" y="-1.5" width="18" height="3" rx="1.5" fill="#000" opacity="0.22"/>` +
    `<g class="b"><g class="spr">${pixels(TIED, palette('#5E6474', '#4B4B55', SKINS[1]!))}` +
    box(-14, -12, 7, 6, '#7A4A22') + `<rect x="-12" y="-13.5" width="3" height="1.5" fill="${INK}"/></g></g>` +
    plate('고객', false) +
    (a.tool ? bubble(a.tool, -52) : '')
  )
}

// ---- rooms ----
const WALL = 18
const DECOR: Record<number, string> = {
  0: 'board', 1: 'server', 2: 'window', 3: 'poster', 4: 'shelf', 5: 'board', 6: 'clock',
  7: 'window', 8: 'server', 9: 'cabinet', 10: 'cabinet', 11: 'clock', 12: 'window',
}

function decor(kind: string, x: number, y: number): string {
  if (kind === 'window') {
    return `<rect class="win" x="${x}" y="${y}" width="24" height="12" fill="#9ED7F0" stroke="${INK}" stroke-width="1.2"/><rect x="${x + 11.5}" y="${y}" width="1.2" height="12" fill="${INK}"/><rect x="${x + 2}" y="${y + 2}" width="6" height="2" fill="#E6F6FC"/>`
  }
  if (kind === 'shelf') {
    const books = ['#C94F4F', '#3F8FE0', '#E0A43A', '#5DBB3F', '#9B6BE0', '#C94F4F']
    return `<rect x="${x}" y="${y}" width="24" height="13" fill="#8B5A33" stroke="${INK}" stroke-width="1.2"/>` +
      books.map((c, i) => `<rect x="${x + 2 + i * 3.4}" y="${y + 2 + (i % 2)}" width="2.6" height="${9 - (i % 2)}" fill="${c}"/>`).join('')
  }
  if (kind === 'board') {
    return `<rect x="${x}" y="${y}" width="24" height="12" fill="#FBFAF4" stroke="${INK}" stroke-width="1.2"/><rect x="${x + 3}" y="${y + 3}" width="12" height="1.4" fill="#3F8FE0"/><rect x="${x + 3}" y="${y + 6}" width="16" height="1.4" fill="#E5484D"/><rect x="${x + 3}" y="${y + 9}" width="9" height="1.4" fill="#5DBB3F"/>`
  }
  if (kind === 'cabinet') {
    return [0, 1].map(i => `<rect x="${x + 2 + i * 11}" y="${y - 1}" width="10" height="14" fill="#8C93A3" stroke="${INK}" stroke-width="1.2"/>` +
      [0, 1, 2].map(j => `<rect x="${x + 3.5 + i * 11}" y="${y + 1 + j * 4}" width="7" height="0.9" fill="#5E6474"/><rect x="${x + 6 + i * 11}" y="${y + 2.2 + j * 4}" width="2" height="1" fill="#D8DCE4"/>`).join('')).join('')
  }
  if (kind === 'server') {
    return `<rect x="${x + 4}" y="${y - 1}" width="16" height="14" fill="#3A3F4F" stroke="${INK}" stroke-width="1.2"/>` +
      [0, 1, 2].map(i => `<rect x="${x + 6}" y="${y + 1 + i * 4}" width="12" height="2.4" fill="#252937"/><rect class="led" x="${x + 15}" y="${y + 1.4 + i * 4}" width="1.6" height="1.6" fill="#6BE38A"/>`).join('')
  }
  if (kind === 'clock') {
    return `<circle cx="${x + 12}" cy="${y + 6}" r="6" fill="#FBFAF4" stroke="${INK}" stroke-width="1.2"/><rect class="hand-m" x="${x + 11.4}" y="${y + 1.6}" width="1.2" height="4.4" fill="${INK}"/><rect class="hand-h" x="${x + 12}" y="${y + 5.4}" width="3.4" height="1.2" fill="#E5484D"/>`
  }
  return `<rect x="${x + 4}" y="${y}" width="16" height="12" fill="#F0A531" stroke="${INK}" stroke-width="1.2"/><path d="M${x + 7} ${y + 10} l5 -7 l5 7 z" fill="#FFF6E6"/>`
}

function npc(k: string, x: number, y: number, isActive: boolean, v: Verdict | undefined): string {
  const n = Object.keys(JOB).indexOf(k)
  const rows = n % 2 === 0 ? TIED : BODY
  const pal = palette(NPC_SHIRTS[n % NPC_SHIRTS.length]!, HAIRS[n % HAIRS.length]!, SKINS[n % SKINS.length]!)
  return (
    `<g style="--bd:-${((n * 0.83) % 4).toFixed(2)}s"><title>${esc(JOB[k] ?? k)} · ${esc(ACTION[k] ?? '')} · ${k}${v ? ` · ${VMARK[v][1]}` : ''}</title>` +
    `<rect x="${x - 9}" y="${y - 16}" width="18" height="14" fill="#4B3F5E" stroke="${INK}" stroke-width="1"/>` +
    `<g class="${isActive ? 'npc-on' : 'npc-idle'}" transform="translate(${x} ${y - 1})">${pixels(rows, pal, LEGS)}</g>` +
    (isActive ? `<rect class="glow" x="${x - 8}" y="${y - 13}" width="16" height="10" fill="#BFF5E0"/>` : '') +
    `<rect x="${x - 6}" y="${y - 11}" width="12" height="7" fill="${isActive ? '#9FE1CB' : '#7C8496'}" stroke="${INK}" stroke-width="1"/>` +
    (isActive ? [0, 1, 2].map(i => `<rect class="code c${i}" x="${x - 4.5}" y="${y - 9.6 + i * 1.8}" width="${[7, 5, 8][i]}" height="0.9" fill="#1E5E4A"/>`).join('') : '') +
    `<rect x="${x - 14}" y="${y - 5}" width="28" height="5" fill="#C99A63"/>` +
    `<rect x="${x - 14}" y="${y}" width="28" height="7" fill="#8B5A33"/>` +
    `<rect x="${x - 14}" y="${y - 5}" width="28" height="12" fill="none" stroke="${INK}" stroke-width="1"/>` +
    `<rect x="${x + 7}" y="${y - 4}" width="6" height="3" fill="#FFFDF7" stroke="${INK}" stroke-width="0.6"/><rect x="${x + 8}" y="${y - 5.5}" width="6" height="3" fill="#F3EEDF" stroke="${INK}" stroke-width="0.6"/>` +
    (v ? stamp(x + 14, y - 21, v) : '') +
    (isActive ? `<g class="ring"><rect x="${x - 24}" y="${y - 26}" width="15" height="10" fill="#FFFDF7" stroke="${INK}" stroke-width="1"/><text x="${x - 16.5}" y="${y - 18.6}" font-size="8" font-weight="700" text-anchor="middle" fill="${INK}">…</text></g>` : '') +
    `</g>`
  )
}

type Look = { floor: string; wall: string }
const LOOK: Record<string, Look> = {
  work: { floor: 'url(#pw)', wall: '#7E6B8F' },
  cross: { floor: 'url(#pc)', wall: '#8F6B6B' },
  closed: { floor: 'url(#pg)', wall: '#77737E' },
  lobby: { floor: 'url(#pl)', wall: '#5F8A78' },
  hot: { floor: 'url(#ph)', wall: '#625A9A' },
}

function shell(x: number, y: number, w: number, h: number, look: Look): string {
  return (
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${look.floor}"/>` +
    `<rect x="${x}" y="${y}" width="${w}" height="${WALL}" fill="${look.wall}"/>` +
    `<rect x="${x}" y="${y}" width="${w}" height="3" fill="${shade(look.wall, 1.25)}"/>` +
    `<rect x="${x}" y="${y + WALL - 2}" width="${w}" height="2" fill="${shade(look.wall, 0.7)}"/>` +
    `<rect x="${x}" y="${y}" width="3" height="${h}" fill="${shade(look.wall, 0.85)}"/>` +
    `<rect x="${x + w - 3}" y="${y}" width="3" height="${h}" fill="${shade(look.wall, 0.85)}"/>` +
    `<rect x="${x}" y="${y + h - 3}" width="${w}" height="3" fill="${shade(look.wall, 0.85)}"/>` +
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="${INK}" stroke-width="2"/>`
  )
}

// a doorway in the wall the routes go through: a gap in the bottom wall, or a door in the top wall
function door(room: number | 'lobby' | 'hot', floor: string): string {
  const d = doorPoint(room)
  const r = roomRect(room)
  if (d.y > r.y) {
    return `<rect x="${d.x - 8}" y="${d.y - 3.5}" width="16" height="5" fill="${floor}"/>` +
      `<rect x="${d.x - 9.5}" y="${d.y - 5}" width="2" height="6" fill="${INK}"/><rect x="${d.x + 7.5}" y="${d.y - 5}" width="2" height="6" fill="${INK}"/>` +
      `<rect x="${d.x - 7}" y="${d.y + 2}" width="14" height="3" fill="#6E5A8A"/>`
  }
  return `<rect x="${d.x - 8}" y="${d.y + 2}" width="16" height="16" fill="#6B4426" stroke="${INK}" stroke-width="1"/>` +
    `<rect x="${d.x - 6}" y="${d.y + 4}" width="12" height="5" fill="#8B5A33"/><rect x="${d.x - 6}" y="${d.y + 11}" width="12" height="5" fill="#8B5A33"/>` +
    `<rect x="${d.x + 3.5}" y="${d.y + 9.5}" width="2" height="2" fill="#F0C531"/>` +
    `<rect x="${d.x - 7}" y="${d.y + 18}" width="14" height="3" fill="#6E5A8A"/>`
}

function sign(x: number, y: number, badge: string, badgeFill: string, label: string): string {
  return (
    `<rect x="${x + 6}" y="${y + 4}" width="15" height="11" fill="${badgeFill}" stroke="${INK}" stroke-width="1"/>` +
    `<text x="${x + 13.5}" y="${y + 12.6}" font-size="8.5" font-weight="700" text-anchor="middle" fill="#FFFFFF">${badge}</text>` +
    `<text x="${x + 25}" y="${y + 13}" font-size="10" font-weight="700" fill="#FFF6E6" stroke="${INK}" stroke-width="2.4" paint-order="stroke">${esc(label)}</text>`
  )
}

function roomSvg(r: Run, p: number): string {
  const { x, y, w, h } = roomRect(p)
  const isHere = r.phase === p
  const isVisited = r.visited.includes(p)
  const isSkipped = r.mode === 'plan' && p >= 7 && p <= 9
  const look = LOOK[isSkipped ? 'closed' : p === 2 || p === 11 ? 'cross' : 'work']!
  const main = r.actors.find(a => a.kind === 'main')
  const busy = isHere && main?.place.room === p ? r.active : null
  const badgeFill = isHere ? (r.interrupt ? '#F26B3A' : '#F0A531') : isVisited ? '#5DBB3F' : '#5B4B69'
  let out = `<g><title>${p}단계 · ${esc(DEPT[p] ?? '')} · ${esc(PHASES[p] ?? '')}</title>` +
    shell(x, y, w, h, look) + door(p, look.floor) + decor(DECOR[p] ?? 'poster', x + w - 30, y + 3) + sign(x, y, String(p), badgeFill, DEPT[p] ?? '')
  staffOf(p).forEach((k, i) => {
    const d = deskPoint(p, i)
    out += npc(k, d.x, d.y, busy === k, r.gates[`${k}@${p}`])
  })
  if (isSkipped) {
    out += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#1E1A26" opacity="0.35"/>` +
      `<rect x="${x + 8}" y="${y + h / 2 - 7}" width="${w - 16}" height="14" fill="#F0C531" stroke="${INK}" stroke-width="1"/>` +
      `<text x="${x + w / 2}" y="${y + h / 2 + 3.4}" font-size="9" font-weight="700" text-anchor="middle" fill="${INK}">계획 모드 · 출입 금지</text>`
  }
  if (isHere) {
    out += `<rect class="here" x="${x - 2.5}" y="${y - 2.5}" width="${w + 5}" height="${h + 5}" fill="none" stroke="${r.interrupt ? '#F26B3A' : '#FFC23A'}" stroke-width="3"/>`
  }
  return out + '</g>'
}

function mailbox(unread: number): string {
  const m = mailboxPoint()
  const x = m.x + 10
  const y = m.y - 22
  return `<g><title>우편함${unread ? ` · 안 읽은 우편 ${unread}통` : ''}</title>` +
    `<rect x="${x + 3}" y="${y + 9}" width="2" height="13" fill="#5B5F6E"/>` +
    `<rect x="${x - 1}" y="${y}" width="11" height="9" rx="3" fill="#3F8FE0" stroke="${INK}" stroke-width="1"/>` +
    `<rect x="${x + 1}" y="${y + 3}" width="5" height="1.4" fill="${INK}"/>` +
    (unread ? `<rect class="led" x="${x + 9}" y="${y - 5}" width="1.6" height="8" fill="#5B5F6E"/><rect x="${x + 10}" y="${y - 5}" width="5" height="3.5" fill="#E5484D" stroke="${INK}" stroke-width="0.6"/>` : `<rect x="${x + 9}" y="${y + 2}" width="6" height="1.6" fill="#E5484D" stroke="${INK}" stroke-width="0.6"/>`) +
    `</g>`
}

function plant(x: number, y: number): string {
  return (
    `<rect x="${x - 5}" y="${y - 1}" width="10" height="8" fill="#B5643A" stroke="${INK}" stroke-width="1"/>` +
    `<g class="sway"><rect x="${x - 6}" y="${y - 9}" width="12" height="8" fill="#4E9F3D" stroke="${INK}" stroke-width="1"/>` +
    `<rect x="${x - 3}" y="${y - 14}" width="6" height="6" fill="#6CC04A" stroke="${INK}" stroke-width="1"/></g>`
  )
}

const DEFS =
  `<defs>` +
  `<pattern id="ps" width="16" height="16" patternUnits="userSpaceOnUse"><rect width="16" height="16" fill="#BDB6AA"/><rect x="15" width="1" height="16" fill="#A79F92"/><rect y="15" width="16" height="1" fill="#A79F92"/><rect x="4" y="5" width="2" height="2" fill="#C9C3B8"/></pattern>` +
  `<pattern id="pw" width="24" height="12" patternUnits="userSpaceOnUse"><rect width="24" height="12" fill="#D9B285"/><rect y="5" width="24" height="1" fill="#B98F63"/><rect y="11" width="24" height="1" fill="#B98F63"/><rect x="8" width="1" height="5" fill="#C29A6D"/><rect x="20" y="6" width="1" height="5" fill="#C29A6D"/></pattern>` +
  `<pattern id="pc" width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="12" fill="#E4B9B0"/><rect width="2" height="2" fill="#D4A69C"/><rect x="6" y="6" width="2" height="2" fill="#D4A69C"/></pattern>` +
  `<pattern id="pg" width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="12" fill="#CFCAC2"/><rect x="11" width="1" height="12" fill="#BDB7AE"/><rect y="11" width="12" height="1" fill="#BDB7AE"/></pattern>` +
  `<pattern id="pl" width="16" height="16" patternUnits="userSpaceOnUse"><rect width="16" height="16" fill="#EDE3CF"/><rect width="8" height="8" fill="#E1D4B9"/><rect x="8" y="8" width="8" height="8" fill="#E1D4B9"/></pattern>` +
  `<pattern id="ph" width="16" height="16" patternUnits="userSpaceOnUse"><rect width="16" height="16" fill="#BDB4E0"/><rect width="8" height="8" fill="#ACA2D6"/><rect x="8" y="8" width="8" height="8" fill="#ACA2D6"/></pattern>` +
  `</defs>`

export function backgroundSvg(r: Run): string {
  const lobby = roomRect('lobby')
  const hot = roomRect('hot')
  let out = DEFS + `<rect x="2" y="2" width="${VIEW_W - 4}" height="${VIEW_H - 4}" rx="4" fill="url(#ps)"/>`
  for (let p = 0; p < 13; p++) out += roomSvg(r, p)

  // lobby: reception desk, sofa, plant; the way out is the exit at the left end of the corridor
  out += shell(lobby.x, lobby.y, lobby.w, lobby.h, LOOK.lobby!) + door('lobby', LOOK.lobby!.floor) + decor('window', lobby.x + lobby.w - 30, lobby.y + 3) + sign(lobby.x, lobby.y, 'L', '#3F8F6E', '로비 · 입구') +
    `<rect x="${lobby.x + 8}" y="${lobby.y + 30}" width="10" height="18" fill="#E8EEF4" stroke="${INK}" stroke-width="1"/><rect x="${lobby.x + 9}" y="${lobby.y + 22}" width="8" height="9" fill="#7FC4FF" stroke="${INK}" stroke-width="1"/><rect x="${lobby.x + 10}" y="${lobby.y + 37}" width="3" height="2" fill="#3F8FE0"/>` +
    `<rect x="${lobby.x + 116}" y="${lobby.y + 30}" width="18" height="12" fill="#D8DCE4" stroke="${INK}" stroke-width="1"/><rect x="${lobby.x + 119}" y="${lobby.y + 27}" width="12" height="4" fill="#FFFDF7" stroke="${INK}" stroke-width="0.8"/><rect x="${lobby.x + 128}" y="${lobby.y + 34}" width="3" height="2" fill="#5DBB3F"/>` +
    `<rect x="${lobby.x + 44}" y="${lobby.y + 32}" width="64" height="7" fill="#C99A63" stroke="${INK}" stroke-width="1"/>` +
    `<rect x="${lobby.x + 44}" y="${lobby.y + 39}" width="64" height="10" fill="#8B5A33" stroke="${INK}" stroke-width="1"/>` +
    `<rect x="${lobby.x + 70}" y="${lobby.y + 26}" width="12" height="6" fill="#7C8496" stroke="${INK}" stroke-width="1"/>` +
    `<rect x="${lobby.x + 10}" y="${lobby.y + 84}" width="34" height="14" fill="#C8572B" stroke="${INK}" stroke-width="1"/>` +
    `<rect x="${lobby.x + 10}" y="${lobby.y + 80}" width="34" height="6" fill="#A8461F" stroke="${INK}" stroke-width="1"/>` +
    plant(lobby.x + 128, lobby.y + 98) + mailbox(r.mail ?? 0)
  const exitY = 8 + 3 * ROW - 15
  out += `<rect x="2" y="${exitY - 12}" width="7" height="24" fill="#3F8F6E" stroke="${INK}" stroke-width="1"/>` +
    `<rect x="11" y="${exitY + 4}" width="26" height="10" fill="#2FB36A" stroke="${INK}" stroke-width="1"/>` +
    `<text x="24" y="${exitY + 11.6}" font-size="7.5" font-weight="700" text-anchor="middle" fill="#FFFFFF">EXIT</text>` +
    `<g><title>출퇴근 기록기</title><rect x="40" y="${exitY + 3}" width="9" height="11" fill="#5B5F6E" stroke="${INK}" stroke-width="1"/><rect x="41.5" y="${exitY + 4.5}" width="6" height="3" fill="#9BE06A"/><rect x="42" y="${exitY + 9}" width="5" height="3" fill="#C9BEDB"/></g>`

  // subagent zone: hot desks, a coffee machine
  out += shell(hot.x, hot.y, hot.w, hot.h, LOOK.hot!) + door('hot', LOOK.hot!.floor) + decor('window', hot.x + hot.w - 64, hot.y + 3) + decor('window', hot.x + hot.w - 34, hot.y + 3) + sign(hot.x, hot.y, 'S', '#4F47A0', '서브에이전트 협업존')
  for (let i = 0; i < 6; i++) {
    const x = hot.x + 28 + i * 48
    out += `<rect x="${x - 15}" y="${hot.y + 48}" width="30" height="5" fill="#C99A63"/><rect x="${x - 15}" y="${hot.y + 53}" width="30" height="6" fill="#8B5A33"/>` +
      `<rect x="${x - 15}" y="${hot.y + 48}" width="30" height="11" fill="none" stroke="${INK}" stroke-width="1"/>` +
      `<rect x="${x - 6}" y="${hot.y + 42}" width="12" height="7" fill="#7C8496" stroke="${INK}" stroke-width="1"/>`
  }
  out += `<rect x="${hot.x + hot.w - 18}" y="${hot.y + 78}" width="12" height="20" fill="#5B5F6E" stroke="${INK}" stroke-width="1"/><rect x="${hot.x + hot.w - 15}" y="${hot.y + 82}" width="6" height="4" fill="#E5484D"/>` +
    `<rect x="${hot.x + hot.w - 76}" y="${hot.y + 86}" width="18" height="12" fill="#D8DCE4" stroke="${INK}" stroke-width="1"/><rect x="${hot.x + hot.w - 73}" y="${hot.y + 83}" width="12" height="4" fill="#FFFDF7" stroke="${INK}" stroke-width="0.8"/>` +
    [0, 1].map(i => `<rect class="steam s${i}" x="${hot.x + hot.w - 14 + i * 3}" y="${hot.y + 74}" width="2" height="2" fill="#FFFFFF"/>`).join('')

  out += plant(VIEW_W - 12, 8 + RH + 20) + plant(12, 8 + ROW + RH + 20) + plant(VIEW_W - 12, 8 + 2 * ROW + RH + 20)
  return out
}

// The newest log line as a one-shot effect at the desk (or room) it happened in; the page plays it once.
export type Fx = { x: number; y: number; color: string; text: string; burst: boolean; stamp?: boolean }
export function fxOf(r: Run): Fx | null {
  const e = r.log[r.log.length - 1]
  if (!e || e.kind === 'spawn' || e.kind === 'report' || e.kind === 'prompt') return null
  if (e.kind === 'mail') {
    const m = mailboxPoint()
    return { x: m.x + 14, y: m.y - 30, color: '#3F8FE0', text: '✉', burst: false }
  }
  if (e.kind === 'error' || e.kind === 'abort') {
    const m = r.actors.find(a => a.kind === 'main')
    if (!m) return null
    return e.kind === 'error'
      ? { x: m.x, y: m.y - 58, color: '#E5484D', text: '실패', burst: true }
      : { x: m.x, y: m.y - 58, color: '#8A8396', text: '중단', burst: false }
  }
  const room = e.kind === 'retry' ? 8 : e.phase
  if (room < 0 || room > 12) return null
  const i = staffOf(room).indexOf(e.skill)
  const rr = roomRect(room)
  const at = i >= 0 ? { x: deskPoint(room, i).x, y: deskPoint(room, i).y - 22 } : { x: rr.x + rr.w / 2, y: rr.y + rr.h / 2 }
  if (e.kind === 'verdict' && e.verdict) return { ...at, color: VMARK[e.verdict][0], text: VMARK[e.verdict][1], burst: true, stamp: true }
  const look: Record<string, [string, string, boolean]> = {
    call: ['#FFD66B', '!', false], interrupt: ['#F26B3A', '!!', true], retry: ['#F0A531', '↻', true],
    compact: ['#7FC4FF', 'SAVE', true], run: ['#FFD66B', 'START', true],
  }
  const [color, text, burst] = look[e.kind] ?? ['#FFD66B', '!', false]
  return { ...at, color, text, burst }
}

// The workflow panel: every department in order, its staff, what each one stamped, who is at work now.
export type Flow = { p: number; dept: string; name: string; state: 'here' | 'done' | 'todo' | 'closed'; staff: { job: string; act: string; v: string | null; color: string | null; on: boolean }[] }
export function flowOf(r: Run): Flow[] {
  const at = mainPlace(r).room
  return PHASES.map((name, p) => ({
    p,
    dept: DEPT[p] ?? '',
    name,
    state: r.mode === 'plan' && p >= 7 && p <= 9 ? 'closed' : r.phase === p ? 'here' : r.visited.includes(p) ? 'done' : 'todo',
    staff: staffOf(p).map(k => {
      const v = r.gates[`${k}@${p}`]
      return { job: JOB[k] ?? k, act: ACTION[k] ?? '', v: v ? VMARK[v][1] : null, color: v ? VMARK[v][0] : null, on: at === p && r.active === k }
    }),
  }))
}

// ---- what the popup reads: state.js (the owner's office) and peer-<sid>.js (a coworker); shared with antigravity/server.mjs ----
export function payloadOf(r: Run, now: number, sid: string, where: string) {
  const head = headline(r, now)
  return {
    v: now,
    pv: 7, // web/office.html's PV: an open popup older than this reloads itself
    sid,
    where,
    w: VIEW_W,
    h: VIEW_H,
    title: head.title,
    sub: head.sub,
    ctx: r.ctx,
    bg: backgroundSvg(r),
    actors: r.actors.map(a => ({ id: a.id, x: a.x, y: a.y, path: a.path, move: a.move, isDone: a.isDone, busy: !!a.tool, body: actorBody(a) })),
    fx: fxOf(r),
    flow: flowOf(r),
    log: r.log.slice(-5).reverse().map(e => ({ text: entryText(e), tone: entryTone(e) })),
  }
}

const PEER_SHIRTS = ['#4F8FE0', '#9B6BE0', '#2FB38A', '#E0609A', '#E0A43A', '#5BC0D8']
const hashOf = (s: string) => [...s].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7)

export function peerOf(r: Run, now: number, sid: string, folder: string) {
  const main = r.actors.find(a => a.kind === 'main')
  const h = hashOf(sid)
  const dx = ((h % 3) - 1) * 9 || 9 // stand beside, not on top of, the popup's own Claude
  return main ? {
    sid, at: now, where: `${folder} · ${sid.slice(0, 8)}`,
    x: main.x + dx, y: main.y, move: main.move, busy: !!main.tool,
    path: main.path.map(([x, y]) => [x + dx, y]),
    body: actorBody(main, { name: `☆ ${nameTag(folder)}`, shirt: PEER_SHIRTS[h % PEER_SHIRTS.length]! }),
  } : { sid, at: now, gone: true }
}
