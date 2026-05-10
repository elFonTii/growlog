type Props = {
  className?: string
  size?: number
}

/**
 * Decorative botanical specimen line-illustration. Pure SVG, no deps.
 * Rendered as an inline ornament on auth + dashboard hero panels.
 */
export function HerbariumMark({ className, size = 220 }: Props) {
  return (
    <svg
      viewBox="0 0 220 320"
      width={size}
      height={size * (320 / 220)}
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="0.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {/* central stem */}
      <path d="M110 305 C 108 240, 112 180, 110 110 C 108 70, 114 35, 110 18" />
      {/* leaf pairs, fan-like */}
      <g opacity="0.95">
        <path d="M110 250 C 80 240, 60 220, 50 198 C 70 198, 92 220, 110 248 Z" />
        <path d="M110 250 C 140 240, 160 220, 170 198 C 150 198, 128 220, 110 248 Z" />
        <path d="M110 215 C 78 200, 56 178, 44 152 C 68 152, 94 178, 110 213 Z" />
        <path d="M110 215 C 142 200, 164 178, 176 152 C 152 152, 126 178, 110 213 Z" />
        <path d="M110 175 C 82 160, 62 138, 54 110 C 76 112, 96 138, 110 173 Z" />
        <path d="M110 175 C 138 160, 158 138, 166 110 C 144 112, 124 138, 110 173 Z" />
        <path d="M110 130 C 90 116, 76 96, 72 72 C 88 78, 102 100, 110 128 Z" />
        <path d="M110 130 C 130 116, 144 96, 148 72 C 132 78, 118 100, 110 128 Z" />
        <path d="M110 90 C 96 80, 88 64, 88 46 C 100 50, 108 68, 110 88 Z" />
        <path d="M110 90 C 124 80, 132 64, 132 46 C 120 50, 112 68, 110 88 Z" />
      </g>
      {/* veins on a few leaves */}
      <g opacity="0.5">
        <path d="M110 248 L 56 200" />
        <path d="M110 248 L 164 200" />
        <path d="M110 213 L 50 156" />
        <path d="M110 213 L 170 156" />
        <path d="M110 173 L 60 116" />
        <path d="M110 173 L 160 116" />
      </g>
      {/* apical bud */}
      <circle cx="110" cy="14" r="3" fill="currentColor" stroke="none" />
    </svg>
  )
}
