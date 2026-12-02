interface PrinterHeroVisualProps {
  compact?: boolean
}

export function PrinterHeroVisual({ compact = false }: PrinterHeroVisualProps) {
  return (
    <div
      className={`relative select-none overflow-hidden rounded-2xl border border-white/10 bg-[#16181d]/90 ${
        compact ? 'p-3.5' : 'p-5'
      }`}
    >
      {/* Top engineering status strip */}
      <div className="flex items-center justify-between text-[10px] font-mono text-zinc-400 mb-2">
        <span className="inline-flex items-center gap-1.5 text-zinc-200">
          <span className="h-1.5 w-1.5 rounded-full bg-[#ff4f17] animate-pulse" />
          COREXY // ACTIVE
        </span>
        <span>0.20mm • 240°C</span>
      </div>

      {/* Isometric 3D Printer Chamber SVG */}
      <svg
        viewBox="0 0 260 165"
        className={`w-full ${compact ? 'h-32' : 'h-40'}`}
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="lcPlateGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#262932" />
            <stop offset="100%" stopColor="#181a20" />
          </linearGradient>
          <linearGradient id="lcPartTop" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#ff6b3d" />
            <stop offset="100%" stopColor="#ff4f17" />
          </linearGradient>
          <linearGradient id="lcPartLeft" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#d93d0b" />
            <stop offset="100%" stopColor="#9e2a06" />
          </linearGradient>
          <linearGradient id="lcPartRight" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ff5a26" />
            <stop offset="100%" stopColor="#b83208" />
          </linearGradient>
        </defs>

        {/* Chamber back frame */}
        <path
          d="M42 22 L218 22 L218 118 L42 118 Z"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth="1"
          strokeDasharray="3 3"
        />

        {/* Heated PEI Build Plate (Isometric diamond) */}
        <polygon
          points="130,90 226,120 130,152 34,120"
          fill="url(#lcPlateGrad)"
          stroke="rgba(255,255,255,0.16)"
          strokeWidth="1.2"
        />
        {/* Build Plate Grid Lines */}
        <g stroke="rgba(255,255,255,0.07)" strokeWidth="0.8">
          <line x1="82" y1="105" x2="178" y2="136" />
          <line x1="106" y1="97" x2="202" y2="128" />
          <line x1="58" y1="112" x2="154" y2="144" />
          <line x1="178" y1="105" x2="82" y2="136" />
          <line x1="154" y1="97" x2="58" y2="128" />
          <line x1="202" y1="112" x2="106" y2="144" />
        </g>

        {/* 3D Printed Part (Isometric stepped mechanical bracket) */}
        <g className="animate-float">
          {/* Base shadow */}
          <polygon
            points="130,104 176,119 130,135 84,119"
            fill="rgba(0,0,0,0.45)"
          />
          {/* Left face */}
          <polygon
            points="88,82 130,96 130,131 88,117"
            fill="url(#lcPartLeft)"
          />
          {/* Right face */}
          <polygon
            points="130,96 172,82 172,117 130,131"
            fill="url(#lcPartRight)"
          />
          {/* Top face */}
          <polygon
            points="130,68 172,82 130,96 88,82"
            fill="url(#lcPartTop)"
          />
          {/* Layer lines texture */}
          <g stroke="rgba(255,255,255,0.2)" strokeWidth="0.7">
            <polyline points="88,91 130,105 172,91" />
            <polyline points="88,100 130,114 172,100" />
            <polyline points="88,109 130,123 172,109" />
          </g>
          {/* Inner precision cutout on top */}
          <polygon
            points="130,75 148,81 130,87 112,81"
            fill="#16181d"
            stroke="rgba(255,255,255,0.28)"
            strokeWidth="0.8"
          />
        </g>

        {/* Gantry X-rail */}
        <line
          x1="36"
          y1="38"
          x2="224"
          y2="38"
          stroke="rgba(255,255,255,0.28)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <line
          x1="36"
          y1="44"
          x2="224"
          y2="44"
          stroke="rgba(255,255,255,0.12)"
          strokeWidth="1.2"
        />

        {/* Animated Extruder / Toolhead */}
        <g className="animate-nozzle">
          {/* Carriage body */}
          <rect
            x="116"
            y="26"
            width="28"
            height="24"
            rx="4"
            fill="#272a34"
            stroke="rgba(255,255,255,0.35)"
            strokeWidth="1.1"
          />
          {/* Cooling fan accent */}
          <circle cx="130" cy="38" r="5" fill="#121316" stroke="#ff4f17" strokeWidth="1.2" />
          {/* Hotend & brass nozzle */}
          <rect x="126" y="50" width="8" height="6" rx="1" fill="#a1a1aa" />
          <polygon points="127,56 133,56 130,63" fill="#f59e0b" />
          {/* Laser / extrusion glow beam */}
          <line
            x1="130"
            y1="63"
            x2="130"
            y2="82"
            stroke="#ff4f17"
            strokeWidth="1.4"
            strokeDasharray="2 2"
            opacity="0.85"
          />
          <circle cx="130" cy="82" r="2.6" fill="#ff7a4d" />
        </g>
      </svg>

      {/* Bottom telemetry bar */}
      <div className="mt-2 grid grid-cols-3 gap-2 border-t border-white/10 pt-2.5 text-[10px] font-mono">
        <div>
          <span className="block text-zinc-500">ОБЛАСТЬ</span>
          <span className="text-zinc-200">350³ мм</span>
        </div>
        <div>
          <span className="block text-zinc-500">ТОЧНІСТЬ</span>
          <span className="text-zinc-200">±0.2 мм</span>
        </div>
        <div className="text-right">
          <span className="block text-zinc-500">СТАТУС</span>
          <span className="text-emerald-400">ONLINE</span>
        </div>
      </div>
    </div>
  )
}
