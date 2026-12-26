import { useLayoutEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { clamp, project } from '../atlas/camera.js'
import { distance, LY } from '../atlas/orbits.js'
import type { Journey, Snapshot } from '../atlas/journey.js'
import type { Body, Language } from '../atlas/types.js'
import { Icon } from './Icon.js'
import { temperatures } from '../data/temperatures.js'
import { degrees, diameter, format, length, estimatedAge, travel } from './Details.js'

const pairs = ['moon', 'sun']
const physicalBodies = new Set(['planet', 'dwarf', 'moon', 'star', 'exoplanet'])
export function diameters(a: Body, b: Body) {
  if (!physicalBodies.has(a.type) || !physicalBodies.has(b.type) || !a.d || !b.d) return
  const [large, small] = a.d >= b.d ? [a, b] : [b, a]
  return { large, small, ratio: large.d / small.d }
}

function Comparison({ a, b, lang }: { a: Body; b: Body; lang: Language }) {
  const sizes = diameters(a, b)
  const ages = [a, b].map((o) => ({ o, age: estimatedAge(o.id, lang) })).filter((item) => item.age)
  const first = temperatures[a.id],
    second = temperatures[b.id]
  if (!sizes && !ages.length && !(first && second)) return null
  return (
    <div className="comparison">
      {sizes && (
        <>
          <div className="comparison-label">
            <span>{lang ? 'Диаметры' : 'Diameters'}</span>
            <strong>
              {sizes.large.names[lang]} / {sizes.small.names[lang]} <b>≈ {format(sizes.ratio, lang)}×</b>
            </strong>
          </div>
          {[sizes.large, sizes.small].map((o) => (
            <div className="diameter-row" key={o.id}>
              <span>{o.names[lang]}</span>
              <div className="diameter-track" aria-hidden="true">
                <i style={{ backgroundColor: o.color, width: (100 * o.d) / sizes.large.d + '%' }} />
              </div>
              <span>{diameter(o, lang)}</span>
            </div>
          ))}
        </>
      )}
      {first && second && (
        <>
          <div className="comparison-label">
            <span>{lang ? 'Средняя температура' : 'Mean temperature'}</span>
            <strong>Δ ≈ {Math.abs(first.celsius - second.celsius)} °C</strong>
          </div>
          {[
            { o: a, t: first },
            { o: b, t: second },
          ].map(({ o, t }) => {
            const level =
              t.level === 'surface'
                ? lang
                  ? 'поверхность'
                  : 'surface'
                : lang
                  ? 'атмосфера, ≈ 1 бар'
                  : 'atmosphere, ≈ 1 bar'
            return (
              <div className="comparison-row" key={o.id}>
                <span>
                  {o.names[lang]} · {level}
                </span>
                <span>{degrees(t)}</span>
              </div>
            )
          })}
        </>
      )}
      {ages.map(({ o, age }) => (
        <div className="comparison-row" key={o.id}>
          <span>
            {o.names[lang]} · {lang ? 'возраст' : 'age'}
          </span>
          <span>≈ {age}</span>
        </div>
      ))}
    </div>
  )
}

type Drag = {
  id: number
  x: number
  y: number
  left: number
  top: number
  sheet: boolean
  moved: boolean
}
function place(panel: HTMLElement, x: number, y: number) {
  const left = clamp(x, 10, Math.max(10, innerWidth - panel.offsetWidth - 10))
  const header = document.querySelector('header')!.getBoundingClientRect()
  const player = document.getElementById('player')!.getBoundingClientRect()
  const min = header.bottom + 10
  const top = clamp(y, min, Math.max(min, (player.top || innerHeight) - panel.offsetHeight - 10))
  panel.style.setProperty('--left', left + 'px')
  panel.style.setProperty('--top', top + 'px')
}
function useRulerPanel(selection: string) {
  const panel = useRef<HTMLElement>(null)
  const drag = useRef<Drag | null>(null)
  const skipClick = useRef(false)
  const [collapsed, setCollapsed] = useState(false)
  useLayoutEffect(() => {
    setCollapsed(false)
    const node = panel.current!
    node.scrollTop = 0
    if (document.activeElement === document.body)
      node.querySelector<HTMLElement>('.measure-grip')?.focus({ preventScroll: true })
  }, [selection])
  useLayoutEffect(() => {
    const node = panel.current!
    function keepVisible() {
      if (!node.style.getPropertyValue('--left') || innerWidth <= 680) return
      place(node, node.offsetLeft, node.offsetTop)
    }
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(keepVisible)
    observer?.observe(node)
    window.addEventListener('resize', keepVisible)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', keepVisible)
    }
  }, [])
  function finish() {
    drag.current = null
    panel.current?.style.removeProperty('--pull')
    panel.current?.removeAttribute('data-moving')
  }
  const handle = {
    onPointerDown(e: PointerEvent<HTMLButtonElement>) {
      if (e.button !== 0 || drag.current) return
      const p = panel.current!
      skipClick.current = false
      drag.current = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        left: p.offsetLeft,
        top: p.offsetTop,
        sheet: innerWidth <= 680,
        moved: false,
      }
      e.currentTarget.setPointerCapture(e.pointerId)
    },
    onPointerMove(e: PointerEvent<HTMLButtonElement>) {
      const d = drag.current
      if (!d || e.pointerId !== d.id) return
      const dx = e.clientX - d.x,
        dy = e.clientY - d.y
      if (!d.moved && Math.hypot(dx, dy) < 5) return
      d.moved = true
      skipClick.current = true
      const node = panel.current!
      node.dataset.moving = 'true'
      if (d.sheet)
        node.style.setProperty('--pull', clamp(dy, -14, collapsed ? 10 : node.offsetHeight - 62) + 'px')
      else place(node, d.left + dx, d.top + dy)
    },
    onPointerUp(e: PointerEvent<HTMLButtonElement>) {
      const d = drag.current
      if (!d || d.id !== e.pointerId) return
      if (d.sheet && Math.abs(e.clientY - d.y) > 28) setCollapsed(e.clientY > d.y)
      finish()
    },
    onLostPointerCapture: finish,
    onPointerCancel: finish,
    onClick(e: React.MouseEvent) {
      if (!skipClick.current || e.detail === 0) setCollapsed((c) => !c)
      skipClick.current = false
    },
  }
  return { panel, collapsed, handle }
}

export function Ruler({
  state,
  journey,
  search,
}: {
  state: Snapshot
  journey: Journey
  search: () => void
}) {
  const { lang, db, measure, framed } = state
  const { panel, collapsed, handle } = useRulerPanel(measure.join('/'))
  const [a, b] = measure.map((id) => db[id])
  const tr = (en: string, ru: string) => (lang ? ru : en)
  const names = (first: Body, second: Body) => first.names[lang] + ' ↔ ' + second.names[lang]
  const km = b ? distance(a.pos, b.pos) : 0
  const projected = b ? Math.min(km, Math.hypot(...project(b.pos, a.pos, 1, 0, 0))) : 0
  const centers = measure.some((id) => ['group', 'shell'].includes(db[id].type))
  const hasLight = km > 0 && km < 1e8 * LY
  const model = centers || measure.some((id) => db[id].orbitAt)
  const comoving = measure.some((id) => db[id].type === 'quasar')
  const heading = b
    ? names(a, b) + (model ? tr(' · model', ' · модель') : '')
    : a
      ? a.names[lang] + ' · ' + tr('Select a second object', 'Выбери второй объект')
      : tr('Select two objects', 'Выбери два объекта')
  return (
    <section
      ref={panel}
      id="measure"
      aria-label={tr('3D ruler', 'Линейка 3D')}
      data-collapsed={collapsed}
    >
      <div className="measure-top">
        <button
          className="measure-grip"
          {...handle}
          aria-expanded={!collapsed}
          aria-controls="measure-body"
          title={
            collapsed
              ? tr('Expand ruler', 'Развернуть линейку')
              : tr('Drag to move · Click to fold', 'Перетащи для перемещения · Нажми, чтобы свернуть')
          }
        >
          <i aria-hidden="true" />
          <span>{heading}</span>
        </button>
        <button
          id="measure-close"
          aria-label={tr('Close ruler', 'Закрыть линейку')}
          onClick={() => journey.tool(false)}
        >
          <Icon name="close" />
        </button>
      </div>
      <div id="measure-body" inert={collapsed}>
        <div className="measure-inner">
          {!b && (
            <button className="measure-search" onClick={search} aria-haspopup="dialog">
              <Icon name="search" />
              {a
                ? tr('Find second object', 'Найти второй объект')
                : tr('Find first object', 'Найти первый объект')}
            </button>
          )}
          {!a && (
            <div className="measure-pairs">
              {pairs.map((id) => (
                <button key={id} data-pair={id} onClick={() => journey.measurePair('earth', id)}>
                  <i aria-hidden="true" />
                  <span>{names(db.earth, db[id])}</span>
                </button>
              ))}
            </div>
          )}
          {b && (
            <>
              <dl className="measure-values">
                <div>
                  <dt>
                    {comoving
                      ? tr('Comoving · 3D', 'Сопутствующее · 3D')
                      : tr('3D distance', 'В пространстве')}
                  </dt>
                  <dd>{length(km, lang)}</dd>
                </div>
                <div>
                  <dt>{tr('On map · 2D', 'На карте · 2D')}</dt>
                  <dd>{length(projected, lang)}</dd>
                </div>
                {hasLight && (
                  <div>
                    <dt>{tr('Light time', 'Свет в пути')}</dt>
                    <dd>{travel(km, lang)}</dd>
                  </div>
                )}
              </dl>
              <Comparison a={a} b={b} lang={lang} />
              <p className="measure-explanation">
                {!km
                  ? tr('Shared model center', 'Общий центр в модели')
                  : !hasLight
                    ? tr(
                        'Light time unavailable at this scale',
                        'На этом масштабе время пути не рассчитано',
                      )
                    : centers
                      ? tr(
                          'Measured between model centers. The map omits depth.',
                          'Между центрами в модели. Карта не показывает глубину.',
                        )
                      : tr(
                          'The map omits depth. Light time uses the 3D distance.',
                          'Карта не показывает глубину. Время пути рассчитано по 3D.',
                        )}
              </p>
            </>
          )}
          {a && (
            <div className="measure-bottom">
              <button id="measure-new" onClick={() => journey.tool(true)}>
                {tr('New pair', 'Новая пара')}
              </button>
              {km > 0 && (
                <button id="measure-fit" aria-pressed={framed} onClick={() => journey.framePair(!framed)}>
                  <Icon name="frame" />
                  {framed ? tr('Return', 'Вернуться') : tr('Fit both', 'Оба в кадре')}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
