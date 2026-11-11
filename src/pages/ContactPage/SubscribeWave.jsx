import { useId } from 'react'
import styles from './SubscribeWave.module.css'

// Continuous cuts trace the hollow of the breaking wave and open out along its back.
const outline = 'M-98 146 C-24 156 68 152 93 120 C110 98 103 78 88 78 C81 78 75 83 74 90 C73 96 69 96 65 91 C55 78 61 58 73 45 C88 29 109 25 129 31 C159 39 178 68 198 96 C220 126 252 136 297 132'
const cuts = [
  'M63 75 C64 56 83 33 106 32 C143 29 165 60 187 92 S238 144 294 138',
  'M65 85 C63 65 83 39 108 38 C139 36 158 62 181 94 S230 150 291 145',
  'M69 89 C66 73 84 46 109 44 C135 41 154 65 174 95 S224 155 286 151',
  'M74 82 C80 64 93 50 111 50 C136 48 151 74 168 99 S210 157 276 159',
  'M81 76 C89 65 98 56 113 56 C134 54 146 77 162 103 S200 161 258 164',
  'M90 74 C100 65 109 61 119 63 C136 66 146 86 155 105 S183 152 211 165',
  'M-82 153 C7 164 85 150 102 121 C117 98 107 81 100 80 C120 66 134 80 148 111 S173 156 191 168',
  'M-48 163 C27 164 94 150 111 121 C122 102 114 89 110 86 C124 80 134 95 142 116 S158 151 172 168',
  'M-15 170 C49 167 104 149 119 122 C126 110 123 98 120 94 C129 97 133 113 138 127 S150 156 158 168',
]

export default function SubscribeWave({ className = '' }) {
  const crestId = useId()

  return (
    <svg
      className={`${styles.art} ${className}`}
      viewBox="0 0 400 140"
      preserveAspectRatio="xMaxYMax meet"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <g id={crestId} strokeLinecap="round" strokeLinejoin="round">
          <path d={`${outline} V195 H-98 Z`} fill="var(--crest-fill)" />
          <path d={outline} fill="none" stroke="currentColor" strokeWidth="1.7" />
          <g fill="none" stroke="currentColor" strokeWidth="1.05">
            {cuts.map(d => <path key={d} d={d} />)}
          </g>
        </g>
      </defs>
      <g className={styles.outer}>
        <use href={`#${crestId}`} transform="translate(167 -24) scale(1.12)" />
      </g>
      <g className={styles.middle}>
        <use href={`#${crestId}`} transform="translate(24 54) scale(.8 .76)" />
      </g>
      <g className={styles.inner}>
        <use href={`#${crestId}`} transform="translate(265 58) scale(.84 .71)" />
      </g>
    </svg>
  )
}
