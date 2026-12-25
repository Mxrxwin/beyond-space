import { distance, LY } from '../atlas/orbits.js'
import type { Journey, Snapshot } from '../atlas/journey.js'
import { Icon } from './Icon.js'
import { length, travel } from './Details.js'

const pairs = [
  ['earth', 'moon'],
  ['earth', 'mars'],
  ['sun', 'neptune'],
  ['sun', 'proxima-centauri'],
]

export function Ruler({ state, journey }: { state: Snapshot; journey: Journey }) {
  const { lang, db, measure, measuring, framed } = state
  if (!measuring) return null
  const [a, b] = measure.map((id) => db[id])
  const tr = (en: string, ru: string) => (lang ? ru : en)
  const names = (first: string, second: string) => db[first].names[lang] + ' ↔ ' + db[second].names[lang]
  const km = b ? distance(a.pos, b.pos) : 0
  const centers = measure.some((id) => ['group', 'shell'].includes(db[id].type))
  const hasLight = km > 0 && km < 1e8 * LY && !measure.includes('cmb') && !measure.includes('web')
  const heading = b
    ? names(a.id, b.id) + (a.planetData || b.planetData ? tr(' · model', ' · модель') : '')
    : a
      ? a.names[lang] + ' · ' + tr('Select a second object', 'Выбери второй объект')
      : tr('Select two objects', 'Выбери два объекта')
  return (
    <section id="measure" aria-label={tr('3D ruler', 'Линейка 3D')}>
      <div className="measure-top">
        <span className="measure-name">{heading}</span>
        {a && (
          <button id="measure-new" onClick={() => journey.tool(true)}>
            {tr('New pair', 'Новая пара')}
          </button>
        )}
        <button
          id="measure-close"
          aria-label={tr('Close ruler', 'Закрыть линейку')}
          onClick={() => journey.tool(false)}
        >
          <Icon name="close" />
        </button>
      </div>
      {!a && (
        <div className="measure-pairs">
          {pairs.map(([first, second]) => (
            <button key={second} data-pair={second} onClick={() => journey.measurePair(first, second)}>
              <i style={{ backgroundColor: db[second].color }} />
              {names(first, second)}
            </button>
          ))}
        </div>
      )}
      {b && (
        <>
          <dl className="measure-values">
            <div>
              <dt>{tr('Distance', 'Расстояние')}</dt>
              <dd>{length(km, lang)}</dd>
            </div>
            {hasLight && (
              <>
                <div>
                  <dt>{tr('Light time', 'Свет в пути')}</dt>
                  <dd>{travel(km, lang)}</dd>
                </div>
                <div>
                  <dt>{tr('Round trip', 'Туда и обратно')}</dt>
                  <dd>{travel(2 * km, lang)}</dd>
                </div>
              </>
            )}
          </dl>
          <div className="measure-bottom">
            <span>
              {!km
                ? tr('Shared model center', 'Общий центр в модели')
                : !hasLight
                  ? tr(
                      'Light time unavailable at this scale',
                      'На этом масштабе время пути не рассчитано',
                    )
                  : centers
                    ? tr('Between model centers', 'Между центрами в модели')
                    : tr('Estimated at current model positions', 'Оценка по текущим положениям в модели')}
            </span>
            {km > 0 && (
              <button id="measure-fit" aria-pressed={framed} onClick={() => journey.framePair(!framed)}>
                <Icon name="frame" />
                {framed ? tr('Return', 'Вернуться') : tr('Fit both', 'Оба в кадре')}
              </button>
            )}
          </div>
        </>
      )}
    </section>
  )
}
