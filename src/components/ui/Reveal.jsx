import { motion, useReducedMotion } from 'motion/react'

// Staged first-load entrance: opacity + 8px rise, 300ms ease-out. Under reduced motion it is a plain fade.
export function Reveal({ delay = 0, className, children, as = 'div' }) {
  const reduce = useReducedMotion()
  const M = motion[as]
  return (
    <M
      className={className}
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8 }}
      animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay, ease: 'easeOut' }}
    >
      {children}
    </M>
  )
}
