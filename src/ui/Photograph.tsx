import { useRef, useState } from 'react'
import type { Language } from '../atlas/types.js'
import { Icon } from './Icon.js'

type PhotoProps = { name: string; src: string; large?: string; credit: string; lang: Language }

export function Photograph({ name, src, large, credit, lang }: PhotoProps) {
  const [failed, setFailed] = useState(false)
  const viewer = useRef<HTMLDialogElement>(null)
  const thumbnail = useRef<HTMLImageElement>(null)
  const full = useRef<HTMLImageElement>(null)
  const motion = useRef<{ move: Animation; shade: Animation } | null>(null)
  if (failed) return null

  function animate(opening: boolean) {
    const dialog = viewer.current!
    const image = full.current!
    const thumb = thumbnail.current!
    if (opening) {
      if (!image.src) image.src = thumb.currentSrc || src
      dialog.showModal()
      // Keep the decoded thumbnail visible until the larger survey image loads.
      if (large && image.src !== large) {
        const detail = new Image()
        detail.referrerPolicy = 'no-referrer'
        detail.onload = () => {
          if (image.isConnected) image.src = large
        }
        detail.src = large
      }
    }
    const finish = () => {
      motion.current = null
      if (!opening) dialog.close()
    }
    if (!image.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return finish()
    if (motion.current) {
      if (
        !opening &&
        motion.current.move.effect?.getTiming().direction === 'normal' &&
        motion.current.move.playbackRate > 0
      ) {
        motion.current.move.onfinish = finish
        motion.current.move.reverse()
        motion.current.shade.reverse()
      }
      return
    }
    const a = thumb.getBoundingClientRect()
    const b = image.getBoundingClientRect()
    // Both images use contain. Scale the actual photo, excluding letterboxing.
    const ratio = thumb.naturalWidth / thumb.naturalHeight || 1
    const width = (rect: DOMRect) => Math.min(rect.width, rect.height * ratio)
    const scale = width(a) / width(b)
    const dx = a.left + a.width / 2 - b.left - b.width / 2
    const dy = a.top + a.height / 2 - b.top - b.height / 2
    const options: KeyframeAnimationOptions = {
      duration: opening ? 320 : 240,
      direction: opening ? 'normal' : 'reverse',
      easing: 'cubic-bezier(.22,.72,.22,1)',
    }
    const move = image.animate(
      [{ transform: `translate(${dx}px,${dy}px) scale(${scale || 1})` }, { transform: 'none' }],
      options,
    )
    const shade = dialog.animate([{ opacity: 0 }, { opacity: 1 }], options)
    move.onfinish = finish
    motion.current = { move, shade }
  }

  return (
    <figure>
      <button
        className="photo-open"
        aria-haspopup="dialog"
        aria-label={(lang ? 'Развернуть фото' : 'Enlarge photo') + ' · ' + name}
        onClick={() => animate(true)}
      >
        <img
          ref={thumbnail}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          alt={name}
          src={src}
          onError={() => setFailed(true)}
        />
        <Icon name="cinema" />
      </button>
      <figcaption>{credit}</figcaption>
      <dialog
        id="photo-view"
        ref={viewer}
        aria-label={name}
        onCancel={(e) => {
          e.preventDefault()
          animate(false)
        }}
        onClick={() => animate(false)}
      >
        <button aria-label={lang ? 'Закрыть фото' : 'Close photo'}>
          <Icon name="close" />
        </button>
        <img ref={full} referrerPolicy="no-referrer" alt={name} />
        <div>
          {name}
          <small>{credit}</small>
        </div>
      </dialog>
    </figure>
  )
}
