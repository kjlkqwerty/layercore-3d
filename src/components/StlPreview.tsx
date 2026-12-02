import { useEffect, useRef, useState } from 'react'
import { Pause, Play, RotateCw } from 'lucide-react'
import type { StlAnalysis } from '../utils/stlParser'

interface StlPreviewProps {
  analysis: StlAnalysis
}

export function StlPreview({ analysis }: StlPreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [angles, setAngles] = useState({ yaw: 0.65, pitch: 0.42 })
  const [autoSpin, setAutoSpin] = useState(true)
  const dragRef = useRef<{ active: boolean; x: number; y: number }>({
    active: false,
    x: 0,
    y: 0,
  })

  useEffect(() => {
    if (!autoSpin) return
    let rafId = 0
    let last = performance.now()
    const tick = (now: number) => {
      const dt = Math.min(50, now - last)
      last = now
      if (!dragRef.current.active) {
        setAngles((prev) => ({ ...prev, yaw: prev.yaw + dt * 0.00055 }))
      }
      rafId = requestAnimationFrame(tick)
    }
    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [autoSpin])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const w = canvas.width
    const h = canvas.height
    ctx.clearRect(0, 0, w, h)

    // Carbon chamber backdrop
    ctx.fillStyle = '#121316'
    ctx.fillRect(0, 0, w, h)

    const cosY = Math.cos(angles.yaw)
    const sinY = Math.sin(angles.yaw)
    const cosP = Math.cos(angles.pitch)
    const sinP = Math.sin(angles.pitch)

    const project = (v: [number, number, number]): [number, number, number] => {
      const x0 = v[0]
      const y0 = v[2]
      const z0 = v[1]

      const x1 = x0 * cosY - z0 * sinY
      const z1 = x0 * sinY + z0 * cosY

      const y2 = y0 * cosP - z1 * sinP
      const z2 = y0 * sinP + z1 * cosP

      const fov = 3.2
      const persp = fov / (fov + z2 + 1.45)
      const scale = Math.min(w, h) * 0.43 * persp
      return [w / 2 + x1 * scale, h / 2 - y2 * scale, z2]
    }

    // Draw subtle build-plate reference grid underneath model (z = -1.02)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)'
    ctx.lineWidth = 0.8
    for (let g = -1.2; g <= 1.21; g += 0.4) {
      const a = project([g, -1.2, -1.02])
      const b = project([g, 1.2, -1.02])
      ctx.beginPath()
      ctx.moveTo(a[0], a[1])
      ctx.lineTo(b[0], b[1])
      ctx.stroke()

      const c = project([-1.2, g, -1.02])
      const d = project([1.2, g, -1.02])
      ctx.beginPath()
      ctx.moveTo(c[0], c[1])
      ctx.lineTo(d[0], d[1])
      ctx.stroke()
    }

    const projected: {
      p0: [number, number, number]
      p1: [number, number, number]
      p2: [number, number, number]
      depth: number
      shade: number
    }[] = []

    for (const tri of analysis.previewTriangles) {
      const p0 = project(tri.v0)
      const p1 = project(tri.v1)
      const p2 = project(tri.v2)

      const ux = p1[0] - p0[0]
      const uy = p1[1] - p0[1]
      const uz = p1[2] - p0[2]
      const vx = p2[0] - p0[0]
      const vy = p2[1] - p0[1]
      const vz = p2[2] - p0[2]

      const nx = uy * vz - uz * vy
      const ny = uz * vx - ux * vz
      const nz = ux * vy - uy * vx
      const len = Math.hypot(nx, ny, nz) || 1
      const light = Math.abs((nx * 0.38 - ny * 0.62 + nz * 0.68) / len)
      const shade = 0.34 + light * 0.66

      projected.push({
        p0,
        p1,
        p2,
        depth: (p0[2] + p1[2] + p2[2]) / 3,
        shade,
      })
    }

    projected.sort((a, b) => b.depth - a.depth)

    for (const t of projected) {
      const r = Math.round(255 * t.shade)
      const g = Math.round(79 * t.shade)
      const b = Math.round(23 * t.shade)
      ctx.fillStyle = `rgb(${r}, ${g}, ${b})`
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)'
      ctx.lineWidth = 0.5
      ctx.beginPath()
      ctx.moveTo(t.p0[0], t.p0[1])
      ctx.lineTo(t.p1[0], t.p1[1])
      ctx.lineTo(t.p2[0], t.p2[1])
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
    }
  }, [analysis, angles])

  return (
    <div className="rounded-xl border border-[#2a2d35] bg-[#121316] overflow-hidden shadow-inner">
      <div className="relative">
        <canvas
          ref={canvasRef}
          width={380}
          height={190}
          onPointerDown={(e) => {
            dragRef.current = { active: true, x: e.clientX, y: e.clientY }
            setAutoSpin(false)
            e.currentTarget.setPointerCapture(e.pointerId)
          }}
          onPointerMove={(e) => {
            if (!dragRef.current.active) return
            const dx = e.clientX - dragRef.current.x
            const dy = e.clientY - dragRef.current.y
            dragRef.current = { active: true, x: e.clientX, y: e.clientY }
            setAngles((prev) => ({
              yaw: prev.yaw + dx * 0.012,
              pitch: Math.max(-1.3, Math.min(1.3, prev.pitch + dy * 0.012)),
            }))
          }}
          onPointerUp={() => {
            dragRef.current.active = false
          }}
          className="w-full h-44 cursor-grab active:cursor-grabbing block"
        />
        <button
          type="button"
          onClick={() => setAutoSpin((v) => !v)}
          className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#121316]/80 px-2.5 py-1 text-[11px] font-medium text-zinc-200 backdrop-blur hover:border-[#ff5a1f]/60 hover:text-white cursor-pointer"
        >
          {autoSpin ? <Pause className="h-3 w-3 text-[#ff5a1f]" /> : <Play className="h-3 w-3 text-[#ff5a1f]" />}
          {autoSpin ? 'Пауза' : 'Обертати'}
        </button>
        <span className="pointer-events-none absolute bottom-2 right-2.5 inline-flex items-center gap-1 rounded-md bg-[#121316]/80 px-2 py-0.5 text-[10px] font-mono text-zinc-400">
          <RotateCw className="h-3 w-3 text-[#ff4f17]" />
          3D-перегляд
        </span>
      </div>
      <div className="grid grid-cols-3 divide-x divide-white/10 border-t border-white/10 bg-[#16181d] px-2 py-2 text-center text-[11px] text-zinc-300">
        <div>
          <span className="block text-[9px] font-mono uppercase tracking-wider text-zinc-500">Габарити</span>
          <span className="font-mono text-white">
            {analysis.widthMm}×{analysis.depthMm}×{analysis.heightMm} мм
          </span>
        </div>
        <div>
          <span className="block text-[9px] font-mono uppercase tracking-wider text-zinc-500">Об’єм</span>
          <span className="font-mono text-white">{analysis.volumeCm3} см³</span>
        </div>
        <div>
          <span className="block text-[9px] font-mono uppercase tracking-wider text-zinc-500">Сітка</span>
          <span className="font-mono text-white">{analysis.triangleCount.toLocaleString()} Δ</span>
        </div>
      </div>
    </div>
  )
}
