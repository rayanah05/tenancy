import { useEffect, useRef, useState } from 'react'

const TILT = [-4, 3, -2, 4, -3, 2]
const SHIFT = [-14, 12, -6, 16, -10, 8]
const HOLD_MS = 600

// Key wallet motion: hovering the stack scatters the cards, each tilting its own way.
// Resting on one card for a moment brings it forward and opens its details.
// Keyboard focus opens a card straight away.
export function useWallet() {
  const [open, setOpen] = useState(false)
  const [big, setBig] = useState(-1)
  const timer = useRef()
  useEffect(() => () => clearTimeout(timer.current), [])

  const stack = {
    onMouseEnter: () => setOpen(true),
    onMouseLeave: () => { clearTimeout(timer.current); setOpen(false); setBig(-1) },
  }

  const card = (i) => {
    const isBig = big === i
    const style = {
      transform: isBig ? 'translateY(-6px) scale(1.04)' : open ? `translate(${SHIFT[i % SHIFT.length]}px, ${i * 6}px) rotate(${TILT[i % TILT.length]}deg)` : 'none',
      zIndex: isBig ? 30 : i + 1,
      opacity: big >= 0 && !isBig ? 0.55 : 1,
    }
    return {
      isBig,
      style,
      onMouseEnter: () => { clearTimeout(timer.current); setOpen(true); timer.current = setTimeout(() => setBig(i), HOLD_MS) },
      onMouseLeave: () => { clearTimeout(timer.current); setBig(-1) },
      onFocus: () => { clearTimeout(timer.current); setBig(i) },
      onBlur: () => setBig(-1),
    }
  }
  return { stack, card, scattered: open }
}

// Shared transition classes; motion-reduce keeps the layout change without the animation
export const walletMotion = 'relative transition-[transform,opacity] duration-[1400ms] ease-[cubic-bezier(.2,.9,.25,1.1)] motion-reduce:transition-none will-change-transform'
