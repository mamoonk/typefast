import { useMemo } from 'react'
import type { FingerId, KeyboardLayoutDefinition } from '../data/layouts'
import { resolveChar } from '../engine/layoutMapper'
import { getKeyboardGeometry } from '../engine/keyboardGeometry'

interface HandOverlayProps {
  layout: KeyboardLayoutDefinition
  nextChar: string | null
  activeFinger: FingerId | null
  pressedCode?: string | null
}

type FingerDef = {
  id: FingerId
  side: 'L' | 'R'
  homeCode: string
  base: { x: number; y: number }
  width: number
  curl: number
  lenScale: number
}

const FINGERS: FingerDef[] = [
  { id: 'LP', side: 'L', homeCode: 'KeyA', base: { x: 228, y: 462 }, width: 32, curl: -0.10, lenScale: 0.92 },
  { id: 'LR', side: 'L', homeCode: 'KeyS', base: { x: 340, y: 484 }, width: 35, curl: -0.05, lenScale: 1.0 },
  { id: 'LM', side: 'L', homeCode: 'KeyD', base: { x: 452, y: 496 }, width: 37, curl: -0.01, lenScale: 1.06 },
  { id: 'LI', side: 'L', homeCode: 'KeyF', base: { x: 575, y: 486 }, width: 38, curl: 0.05, lenScale: 0.98 },
  { id: 'TH', side: 'L', homeCode: 'Space', base: { x: 705, y: 530 }, width: 44, curl: 0.28, lenScale: 0.72 },
  { id: 'TH', side: 'R', homeCode: 'Space', base: { x: 935, y: 530 }, width: 44, curl: -0.28, lenScale: 0.72 },
  { id: 'RI', side: 'R', homeCode: 'KeyJ', base: { x: 1065, y: 486 }, width: 38, curl: -0.05, lenScale: 0.98 },
  { id: 'RM', side: 'R', homeCode: 'KeyK', base: { x: 1188, y: 496 }, width: 37, curl: 0.01, lenScale: 1.06 },
  { id: 'RR', side: 'R', homeCode: 'KeyL', base: { x: 1300, y: 484 }, width: 35, curl: 0.05, lenScale: 1.0 },
  { id: 'RP', side: 'R', homeCode: 'Semicolon', base: { x: 1412, y: 462 }, width: 32, curl: 0.10, lenScale: 0.92 },
]

function fingerShape(base: { x: number; y: number }, tip: { x: number; y: number }, width: number, curl: number, lenScale: number): { d: string; pts: (t: number, side: number, w: number) => {x:number;y:number}; len:number; ux:number; uy:number; px:number; py:number } {
  const dx = tip.x - base.x
  const dy = tip.y - base.y
  const rawLen = Math.max(1, Math.hypot(dx, dy))
  // keep fingers from getting absurdly long/short
  const len = Math.max(120, Math.min(rawLen * lenScale, 320))
  const ux = dx / rawLen
  const uy = dy / rawLen
  const px = -uy
  const py = ux
  const cxOff = curl * len

  const pts = (t: number, side: number, w: number) => {
    // S-like natural curve: bends slightly one way then back
    const curve = Math.sin(t * Math.PI) * cxOff + Math.sin(t * Math.PI * 0.5) * cxOff * 0.15
    const along = { x: base.x + ux * len * t + px * curve, y: base.y + uy * len * t + py * curve }
    return { x: along.x + px * side * w, y: along.y + py * side * w }
  }

  const wBase = width * 0.78
  const wLow = width * 0.62
  const wMid = width * 0.54
  const wHi = width * 0.40
  const wTip = width * 0.28

  const bL = pts(0.0, 1, wBase)
  const bR = pts(0.0, -1, wBase)
  const c1L = pts(0.10, 1, wBase * 0.98)
  const c1R = pts(0.10, -1, wBase * 0.98)
  const lowL = pts(0.30, 1, wLow)
  const lowR = pts(0.30, -1, wLow)
  const midL = pts(0.52, 1, wMid)
  const midR = pts(0.52, -1, wMid)
  const hiL = pts(0.74, 1, wHi)
  const hiR = pts(0.74, -1, wHi)
  const nearTipL = pts(0.92, 1, wTip)
  const nearTipR = pts(0.92, -1, wTip)
  const tipEnd = pts(1.02, 0, 0)

  const d = [
    `M ${bL.x.toFixed(1)} ${bL.y.toFixed(1)}`,
    `C ${c1L.x.toFixed(1)} ${c1L.y.toFixed(1)}, ${pts(0.20,1,wLow*1.05).x.toFixed(1)} ${pts(0.20,1,wLow*1.05).y.toFixed(1)}, ${lowL.x.toFixed(1)} ${lowL.y.toFixed(1)}`,
    `C ${pts(0.40,1,wMid*1.04).x.toFixed(1)} ${pts(0.40,1,wMid*1.04).y.toFixed(1)}, ${pts(0.46,1,wMid*1.01).x.toFixed(1)} ${pts(0.46,1,wMid*1.01).y.toFixed(1)}, ${midL.x.toFixed(1)} ${midL.y.toFixed(1)}`,
    `C ${pts(0.62,1,wHi*1.08).x.toFixed(1)} ${pts(0.62,1,wHi*1.08).y.toFixed(1)}, ${pts(0.68,1,wHi*1.02).x.toFixed(1)} ${pts(0.68,1,wHi*1.02).y.toFixed(1)}, ${hiL.x.toFixed(1)} ${hiL.y.toFixed(1)}`,
    `C ${pts(0.84,1,wTip*1.15).x.toFixed(1)} ${pts(0.84,1,wTip*1.15).y.toFixed(1)}, ${nearTipL.x.toFixed(1)} ${nearTipL.y.toFixed(1)}, ${tipEnd.x.toFixed(1)} ${tipEnd.y.toFixed(1)}`,
    `C ${nearTipR.x.toFixed(1)} ${nearTipR.y.toFixed(1)}, ${pts(0.84,-1,wTip*1.15).x.toFixed(1)} ${pts(0.84,-1,wTip*1.15).y.toFixed(1)}, ${hiR.x.toFixed(1)} ${hiR.y.toFixed(1)}`,
    `C ${pts(0.68,-1,wHi*1.02).x.toFixed(1)} ${pts(0.68,-1,wHi*1.02).y.toFixed(1)}, ${pts(0.62,-1,wHi*1.08).x.toFixed(1)} ${pts(0.62,-1,wHi*1.08).y.toFixed(1)}, ${midR.x.toFixed(1)} ${midR.y.toFixed(1)}`,
    `C ${pts(0.46,-1,wMid*1.01).x.toFixed(1)} ${pts(0.46,-1,wMid*1.01).y.toFixed(1)}, ${pts(0.40,-1,wMid*1.04).x.toFixed(1)} ${pts(0.40,-1,wMid*1.04).y.toFixed(1)}, ${lowR.x.toFixed(1)} ${lowR.y.toFixed(1)}`,
    `C ${pts(0.20,-1,wLow*1.05).x.toFixed(1)} ${pts(0.20,-1,wLow*1.05).y.toFixed(1)}, ${c1R.x.toFixed(1)} ${c1R.y.toFixed(1)}, ${bR.x.toFixed(1)} ${bR.y.toFixed(1)}`,
    'Z',
  ].join(' ')

  return { d, pts, len, ux, uy, px, py }
}

export function HandOverlay({ layout, nextChar, activeFinger, pressedCode = null }: HandOverlayProps) {
  const geom = useMemo(() => getKeyboardGeometry(layout), [layout])
  const next = useMemo(() => (nextChar ? resolveChar(layout, nextChar) : null), [layout, nextChar])
  const targetCode = next?.code ?? null
  const targetFinger = next?.finger ?? activeFinger

  const pressedFinger = useMemo(() => {
    if (!pressedCode) return null
    const k = layout.keys.find((x) => x.code === pressedCode)
    return k?.finger ?? null
  }, [layout, pressedCode])

  // Natural palm silhouettes (more hand-like)
  const leftPalm = 'M168 414 C138 422, 118 452, 126 492 C140 548, 206 592, 348 596 C462 598, 575 582, 698 552 C748 538, 782 520, 782 488 C782 452, 732 430, 642 422 C552 412, 476 398, 362 394 C286 392, 220 394, 168 414 Z'
  const rightPalm = 'M1472 414 C1502 422, 1522 452, 1514 492 C1500 548, 1434 592, 1292 596 C1178 598, 1065 582, 942 552 C892 538, 858 520, 858 488 C858 452, 908 430, 998 422 C1088 412, 1164 398, 1278 394 C1354 392, 1420 394, 1472 414 Z'

  return (
    <div className="keyflow-hand-overlay pointer-events-none absolute inset-0 z-10" aria-hidden="true">
      <svg viewBox={`0 0 ${geom.boardW} ${geom.boardH}`} className="h-full w-full" preserveAspectRatio="xMidYMid meet">
        <defs>
          <linearGradient id="kf-palm-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="var(--app-surface-elevated)" stopOpacity="0.16" />
            <stop offset="100%" stopColor="var(--app-bg)" stopOpacity="0.05" />
          </linearGradient>
          <linearGradient id="kf-finger-fill" x1="0.1" x2="0.9" y1="0" y2="1">
            <stop offset="0%" stopColor="var(--app-surface-elevated)" stopOpacity="0.18" />
            <stop offset="35%" stopColor="var(--app-text-muted)" stopOpacity="0.11" />
            <stop offset="100%" stopColor="var(--app-bg)" stopOpacity="0.04" />
          </linearGradient>
          <linearGradient id="kf-active-fill" x1="0.1" x2="0.9" y1="0" y2="1">
            <stop offset="0%" stopColor="var(--app-accent)" stopOpacity="0.46" />
            <stop offset="100%" stopColor="var(--app-accent)" stopOpacity="0.12" />
          </linearGradient>
          <radialGradient id="kf-pad" cx="35%" cy="30%" r="72%">
            <stop offset="0%" stopColor="var(--app-surface-elevated)" stopOpacity="0.30" />
            <stop offset="100%" stopColor="var(--app-text-muted)" stopOpacity="0.03" />
          </radialGradient>
          <radialGradient id="kf-pad-active" cx="35%" cy="30%" r="72%">
            <stop offset="0%" stopColor="var(--app-accent)" stopOpacity="0.50" />
            <stop offset="100%" stopColor="var(--app-accent)" stopOpacity="0.06" />
          </radialGradient>
          <filter id="kf-glow" x="-20%" y="-20%" width="150%" height="170%">
            <feGaussianBlur stdDeviation="4.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <g opacity="0.97">
          <path d={leftPalm} fill="url(#kf-palm-fill)" stroke="var(--app-text-muted)" strokeOpacity="0.20" strokeWidth="1.8" />
          <path d={rightPalm} fill="url(#kf-palm-fill)" stroke="var(--app-text-muted)" strokeOpacity="0.20" strokeWidth="1.8" />
          {/* palm pads / volume */}
          <ellipse cx="350" cy="500" rx="100" ry="55" fill="url(#kf-pad)" opacity="0.35" />
          <ellipse cx="575" cy="520" rx="78" ry="42" fill="url(#kf-pad)" opacity="0.22" />
          <ellipse cx="1290" cy="500" rx="100" ry="55" fill="url(#kf-pad)" opacity="0.35" />
          <ellipse cx="1065" cy="520" rx="78" ry="42" fill="url(#kf-pad)" opacity="0.22" />

          {FINGERS.map((f, idx) => {
            const isThumb = f.id === 'TH'
            const active = isThumb ? (targetCode === 'Space' && targetFinger === 'TH') : (targetFinger === f.id)
            const pressed = isThumb ? (pressedCode === 'Space' && pressedFinger === 'TH') : (pressedFinger === f.id && active)
            const homeRect = geom.byCode.get(f.homeCode)
            const targetRect = active && targetCode ? geom.byCode.get(targetCode) : homeRect
            const anchor = targetRect ?? homeRect
            if (!anchor) return null

            const tip = { x: anchor.cx, y: anchor.cy - 6 }
            const restTip = homeRect ? { x: homeRect.cx, y: homeRect.cy - 10 } : tip
            const useTip = active ? tip : restTip
            const pressOffset = pressed ? 8 : 0
            const tipFinal = { x: useTip.x, y: useTip.y + pressOffset }

            const { d, pts } = fingerShape(f.base, tipFinal, f.width, f.curl, f.lenScale)

            // Pad center near tip
            const pad = pts(0.90, 0, 0)
            const padAngle = (() => {
              const a = pts(0.92, 0, 0); const b = pts(0.80, 0, 0); return (Math.atan2(a.y - b.y, a.x - b.x) * 180) / Math.PI + 90
            })()

            return (
              <g key={`${f.side}-${f.id}-${idx}`} style={{ transition: 'all 170ms cubic-bezier(.2,.8,.2,1)' }}>
                <path d={d} fill={active ? 'url(#kf-active-fill)' : 'url(#kf-finger-fill)'} stroke="none" opacity={active ? 0.96 : 0.86} filter={active ? 'url(#kf-glow)' : undefined} />
                <path d={d} fill="none" stroke={active ? 'var(--app-accent)' : 'var(--app-text-muted)'} strokeOpacity={active ? 0.75 : 0.24} strokeWidth={active ? 2.1 : 1.25} style={{ transition: 'all 170ms ease' }} />

                {/* finger pad */}
                <ellipse cx={pad.x} cy={pad.y} rx={f.width * (active ? 0.34 : 0.30)} ry={f.width * (active ? 0.24 : 0.20)} fill={active ? 'url(#kf-pad-active)' : 'url(#kf-pad)'} opacity={active ? 0.95 : 0.55} transform={`rotate(${padAngle.toFixed(1)} ${pad.x.toFixed(1)} ${pad.y.toFixed(1)})`}>
                  {active && <animate attributeName="opacity" values="0.62;1;0.62" dur="1.1s" repeatCount="indefinite" />}
                </ellipse>

                {/* joint creases (3 segments) */}
                {[0.33, 0.56, 0.76].map((t, i) => {
                  const c = pts(t, 0, 0)
                  const wl = pts(t, 1, f.width * (0.42 - i * 0.05))
                  const wr = pts(t, -1, f.width * (0.42 - i * 0.05))
                  return (
                    <path
                      key={i}
                      d={`M ${wl.x.toFixed(1)} ${wl.y.toFixed(1)} Q ${c.x.toFixed(1)} ${(c.y + 1.8).toFixed(1)} ${wr.x.toFixed(1)} ${wr.y.toFixed(1)}`}
                      fill="none"
                      stroke="var(--app-text-muted)"
                      strokeOpacity={active ? 0.22 : 0.10}
                      strokeWidth={i === 2 ? 0.8 : 1}
                    />
                  )
                })}

                {/* nail hint */}
                {(() => {
                  const n = pts(0.82, 0, 0)
                  const a = pts(0.84, 0, 0); const b = pts(0.78, 0, 0)
                  const angle = (Math.atan2(a.y - b.y, a.x - b.x) * 180) / Math.PI + 90
                  return <ellipse cx={n.x} cy={n.y} rx={f.width * 0.18} ry={f.width * 0.26} fill="none" stroke="var(--app-text-muted)" strokeOpacity={active ? 0.16 : 0.07} strokeWidth="0.9" transform={`rotate(${angle.toFixed(1)} ${n.x.toFixed(1)} ${n.y.toFixed(1)})`} />
                })()}

                {/* side highlight for roundness */}
                <path
                  d={(() => {
                    const s1 = pts(0.18, 0.55, f.width * 0.42)
                    const s2 = pts(0.45, 0.52, f.width * 0.32)
                    const s3 = pts(0.72, 0.48, f.width * 0.22)
                    return `M ${s1.x.toFixed(1)} ${s1.y.toFixed(1)} Q ${s2.x.toFixed(1)} ${s2.y.toFixed(1)} ${s3.x.toFixed(1)} ${s3.y.toFixed(1)}`
                  })()}
                  fill="none"
                  stroke="var(--app-surface-elevated)"
                  strokeOpacity={active ? 0.22 : 0.12}
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </g>
            )
          })}
        </g>
      </svg>
      <style>{`
        @media (prefers-reduced-motion: reduce) {
          .keyflow-hand-overlay svg * {
            animation: none !important;
            transition: none !important;
          }
        }
      `}</style>
    </div>
  )
}
