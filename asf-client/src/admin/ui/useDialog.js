import { useEffect } from 'react'

/*
  Shared behaviour for Drawer and ConfirmDialog: Escape closes the TOP dialog only, Tab stays inside,
  focus moves in on open and goes back to the opener on close, the page behind does not scroll.
*/
const stack = []
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

export default function useDialog(open, onClose, ref) {
  useEffect(() => {
    if (!open) return undefined
    const node = ref.current
    const opener = document.activeElement
    const token = Symbol('dialog')
    stack.push(token)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const first = node?.querySelector('[data-autofocus]') || node?.querySelector(FOCUSABLE)
    ;(first || node)?.focus()

    function onKey(e) {
      if (stack[stack.length - 1] !== token) return
      if (e.key === 'Escape') { e.stopPropagation(); onClose?.(); return }
      if (e.key !== 'Tab' || !node) return
      const items = [...node.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null)
      if (!items.length) { e.preventDefault(); return }
      const a = items[0], z = items[items.length - 1]
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus() }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus() }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      const i = stack.indexOf(token)
      if (i >= 0) stack.splice(i, 1)
      if (!stack.length) document.body.style.overflow = prevOverflow
      if (opener && document.contains(opener)) opener.focus()
    }
  // onClose is read through the latest render on purpose; the effect must run once per open.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
}
