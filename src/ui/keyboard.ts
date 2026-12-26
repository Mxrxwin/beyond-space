// Leave activation and scrolling to the focused control. The atlas still
// owns navigation shortcuts such as Backspace and Home outside the clock.
type KeyTarget = { button?: boolean; panel?: boolean; clock?: boolean }
export function controlKey(key: string, { button, panel, clock }: KeyTarget) {
  if (key === ' ') return !!(button || panel || clock)
  if (key.startsWith('Arrow')) return !!(panel || clock)
  return !!clock && (key === 'Home' || key === 'End')
}
