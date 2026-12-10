// The openGym logo, as in assets/logo: the mark (five plain rectangles on a 352×174 grid, square
// corners, brand green) and the lockup (mark, then "open" plus "Gym" in brand green). Brand colours,
// not the accent: the accent is the user's, the logo is not. Never mirrored in RTL.

import { appBrand, appName } from '../lib/app-brand.js'

// A gym's app (lib/app-brand.js) shows the gym's logo, or its initial on its colour when it has none.
function GymMark({ height, className, style }) {
  const b = appBrand()
  const box = { flex: 'none', width: height, height, borderRadius: Math.round(height * 0.22), ...style }
  if (b.logoUrl) return <img className={className} src={b.logoUrl} alt="" aria-hidden="true" width={height} height={height} style={{ ...box, objectFit: 'contain' }} />
  return (
    <span className={className} aria-hidden="true" style={{ ...box, display: 'inline-grid', placeItems: 'center', background: b.brand?.primary || 'var(--acc)', color: '#fff', fontWeight: 800, fontSize: Math.round(height * 0.6), lineHeight: 1 }}>
      {appName().trim().charAt(0).toUpperCase()}
    </span>
  )
}

const RECTS = [[80, 242, 352, 28], [80, 199, 36, 114], [131, 169, 47, 174], [334, 169, 47, 174], [396, 199, 36, 114]]

/** The mark alone, `height` px high (width follows, 352:174). `color` only for a one-colour use. */
export function BrandMark({ height = 24, color = '#a3e635', className, style }) {
  if (appBrand()) return <GymMark height={height} className={className} style={style} />
  return (
    <svg className={className} viewBox="80 169 352 174" width={height * 352 / 174} height={height}
      fill={color} aria-hidden="true" focusable="false" style={{ flex: 'none', ...style }}>
      {RECTS.map(([x, y, w, h]) => <rect key={x + '-' + y} x={x} y={y} width={w} height={h} />)}
    </svg>
  )
}

/**
 * The lockup at `size` px type: mark 1.07× the type high, a gap of 0.2×, the mark's middle at
 * 0.36× above the baseline (opengym-logo-dark.svg). "open" follows the theme (index.css .brand-lockup).
 */
export default function BrandLogo({ size = 34, as: Tag = 'span', className = '', style }) {
  if (appBrand()) return (
    <Tag className={className} dir="auto" style={{ display: 'inline-flex', alignItems: 'center', gap: size * 0.3, fontSize: size, fontWeight: 800, ...style }}>
      <GymMark height={Math.round(size * 1.3)} />
      <span>{appName()}</span>
    </Tag>
  )
  return (
    <Tag className={('brand-lockup ' + className).trim()} dir="ltr" style={{ fontSize: size, ...style }}>
      <svg className="brand-lockup-mark" viewBox="80 169 352 174" aria-hidden="true" focusable="false">
        {RECTS.map(([x, y, w, h]) => <rect key={x + '-' + y} x={x} y={y} width={w} height={h} />)}
      </svg>
      <span className="brand-lockup-open">open</span><span className="brand-lockup-gym">Gym</span>
    </Tag>
  )
}
