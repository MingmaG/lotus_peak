'use client'

import Link from 'next/link'
import { useState, type CSSProperties, type ReactNode } from 'react'

type Variant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'inverse'
type Size = 'sm' | 'md' | 'lg'

const V: Record<Variant, CSSProperties & { fill?: string; hoverColor?: string; hoverBorder?: string }> = {
  primary: {
    background: 'var(--cta-bg)',
    color: 'var(--cta-fg)',
    border: '1px solid var(--cta-bg)',
    fill: 'var(--cta-bg-hover)',
    hoverColor: 'var(--cta-fg)',
    hoverBorder: 'var(--cta-bg-hover)',
  },
  secondary: {
    background: 'var(--cta-2-bg)',
    color: 'var(--cta-2-fg)',
    border: '1px solid var(--cta-2-bg)',
    fill: 'var(--cta-2-bg-hover)',
    hoverColor: 'var(--cta-2-fg)',
    hoverBorder: 'var(--cta-2-bg-hover)',
  },
  outline: {
    background: 'transparent',
    color: 'var(--text-body)',
    border: '1px solid var(--border-strong)',
    fill: 'var(--ink)',
    hoverColor: 'var(--paper)',
    hoverBorder: 'var(--ink)',
  },
  ghost: {
    background: 'transparent',
    color: 'var(--text-accent)',
    border: '1px solid transparent',
    paddingLeft: 0,
    paddingRight: 0,
  },
  inverse: {
    background: 'transparent',
    color: 'var(--text-on-ground)',
    border: '1px solid rgba(255,255,255,.5)',
    fill: 'var(--paper)',
    hoverColor: 'var(--ink)',
    hoverBorder: 'var(--paper)',
  },
}

const S: Record<Size, CSSProperties> = {
  /* Vertical padding is the design's less half the extra line height (1.25
     rather than 1), so a one-line button is exactly the height it was drawn. */
  sm: { padding: '8.5px 18px', fontSize: '.75rem' },
  md: { padding: '12.25px 28px', fontSize: '.875rem' },
  lg: { padding: '16.125px 36px', fontSize: '.9375rem' },
}

export type ButtonProps = {
  variant?: Variant
  size?: Size
  icon?: ReactNode
  href?: string
  disabled?: boolean
  onClick?: () => void
  type?: 'button' | 'submit'
  children?: ReactNode
  style?: CSSProperties
  'aria-label'?: string
}

/**
 * Filled variants hover like water rising: a fill layer grows from the bottom
 * edge over --dur-slow on --ease-settle, and the label recolours as the level
 * passes it. Ghost simply deepens to sky-ink.
 */
export function Button({
  variant = 'primary',
  size = 'md',
  icon,
  children,
  disabled,
  href,
  onClick,
  type = 'button',
  style,
  ...rest
}: ButtonProps) {
  const [hov, setHov] = useState(false)
  const [act, setAct] = useState(false)
  const on = hov && !disabled
  const { fill, hoverColor, hoverBorder, ...v } = V[variant]

  const base: CSSProperties = {
    position: 'relative',
    overflow: 'hidden',
    isolation: 'isolate',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    fontFamily: 'var(--font-sans-body)',
    fontWeight: 500,
    letterSpacing: 'var(--tracking-label)',
    textTransform: 'uppercase',
    borderRadius: 'var(--radius-sm)',
    cursor: disabled ? 'not-allowed' : 'pointer',
    opacity: disabled ? 0.45 : 1,
    textDecoration: 'none',
    /* Room for a second line, should a label wrap on a phone. */
    lineHeight: 1.25,
    transition:
      'color var(--dur-slow) var(--ease-settle),border-color var(--dur-slow) var(--ease-settle),transform var(--dur-quick) var(--ease-breath)',
    transform: act ? 'scale(.985)' : 'none',
    /* One line where it fits, and wraps where it would not: a long label in
       spaced capitals ran 20px past the edge of a 320px phone, and a button
       wider than the screen is a sideways scroll on every page it is on. */
    maxWidth: '100%',
    textAlign: 'center',
  }

  const vv = { ...v }
  if (on) {
    if (fill) {
      vv.color = hoverColor
      vv.border = `1px solid ${hoverBorder}`
    } else {
      vv.color = 'var(--sky-ink)'
    }
  }

  const water = fill ? (
    <span
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: 0,
        background: fill,
        transformOrigin: 'bottom',
        transform: on ? 'scaleY(1)' : 'scaleY(0)',
        transition: 'transform var(--dur-slow) var(--ease-settle)',
        zIndex: -1,
        pointerEvents: 'none',
      }}
    />
  ) : null

  const handlers = {
    onMouseEnter: () => setHov(true),
    onMouseLeave: () => {
      setHov(false)
      setAct(false)
    },
    onMouseDown: () => setAct(true),
    onMouseUp: () => setAct(false),
    onFocus: () => setHov(true),
    onBlur: () => setHov(false),
  }

  const merged = { ...base, ...S[size], ...vv, ...style }

  if (href) {
    return (
      <Link href={href} onClick={onClick} style={merged} {...handlers} {...rest}>
        {water}
        {icon}
        {children}
      </Link>
    )
  }

  return (
    <button type={type} onClick={onClick} disabled={disabled} style={merged} {...handlers} {...rest}>
      {water}
      {icon}
      {children}
    </button>
  )
}
