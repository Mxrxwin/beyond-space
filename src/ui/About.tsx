import type { Language } from '../atlas/types.js'
export function About({ lang }: { lang: Language }) {
  const tr = (a: string, b: string) => (lang ? b : a)
  return (
    <>
      <div className="eyebrow">Beyond Space · 1.0</div>
      <h1 id="card-title">BEYOND°</h1>
      <p>
        {tr(
          'Travel from Earth to the oldest light we can see. Select an object to visit it or its title to open the details.',
          'Пройди путь от Земли до древнейшего света, который мы можем наблюдать. Нажми на объект, чтобы подлететь к нему, или на название внизу, чтобы открыть описание.',
        )}
      </p>
      <h3>{tr('Navigation', 'Навигация')}</h3>
      <p className="desktop-help">
        {tr(
          'Scroll down to zoom out and up to zoom in. Search by name in English or Russian, or try M31 or HIP 30438.',
          'Прокрути вниз, чтобы отдалиться, или вверх, чтобы приблизиться. Ищи по названию на русском или английском. Попробуй M31 или HIP 30438.',
        )}
      </p>
      <p className="touch-help">
        {tr(
          'Swipe up to zoom out or down to zoom in. Pinch with two fingers for fine control. Drag the handle up to expand a card, down to collapse or close it.',
          'Смахни вверх, чтобы отдалиться, или вниз, чтобы приблизиться. Двумя пальцами можно точнее менять масштаб. Потяни ручку карточки вверх, чтобы развернуть её, или вниз, чтобы свернуть или закрыть.',
        )}
      </p>
      <dl className="shortcuts">
        {[
          [tr('Search in English or Russian', 'Поиск на русском и английском'), '/'],
          [tr('Select a result', 'Выбор результата'), '↑', '↓', 'Enter'],
          [tr('Back one level', 'На шаг назад'), 'Backspace', 'Del'],
          [tr('Main journey', 'К путешествию'), 'Home'],
          [tr('Autoplay on the map', 'Автопрокрутка на карте'), tr('Space', 'Пробел')],
          [tr('Cinema mode', 'Кинорежим'), 'C'],
          [tr('Close or exit cinema', 'Закрыть или выйти из кинорежима'), 'Esc'],
        ].map(([action, ...keys]) => (
          <div key={action}>
            <dt>{action}</dt>
            <dd>
              {keys.map((key) => (
                <kbd key={key}>{key}</kbd>
              ))}
            </dd>
          </div>
        ))}
      </dl>
      <h3>{tr('Orbit clock', 'Движение по орбитам')}</h3>
      <p>
        {tr(
          'The clock starts at six model hours per second. Tap it to pause or resume orbits. Use the arrow, a long press or a right-click to change speed. Autoplay is independent.',
          'За секунду проходит шесть модельных часов. Нажми на часы, чтобы остановить или продолжить движение. Для выбора скорости нажми на стрелку, зажми часы или кликни правой кнопкой. Автопрокрутка работает независимо.',
        )}
      </p>
      <h3>{tr('Ruler', 'Линейка')}</h3>
      <p>
        {tr(
          'Choose two objects on the map or through search to frame them together. The ruler measures between centres. The orthographic map omits depth, so the projected distance can be shorter. Light time assumes fixed positions and ignores cosmic expansion.',
          'Выбери два объекта на карте или через поиск, чтобы увидеть их вместе. Линейка измеряет расстояние между центрами. На ортографической проекции нет глубины, поэтому расстояние на карте может быть меньше. Время пути света рассчитано для неподвижных объектов без учёта расширения Вселенной.',
        )}
      </p>
      <p>
        {tr(
          'Compare Earth and Mars to see their mean surface temperatures. For giant planets the ruler uses the atmosphere at about one bar.',
          'Сравни Землю и Марс, чтобы увидеть среднюю температуру поверхности. Для планет-гигантов указана температура атмосферы при давлении около одного бара.',
        )}
      </p>
      <h3>{tr('Model limits', 'Границы модели')}</h3>
      <p>
        {tr(
          'The catalogue is selective. Small dots mark positions. Moon orbits are approximate. Lighting, nebula colours and motion, background stars, galaxy shapes, filaments, exoplanet phases and the surfaces of exoplanets, dwarf planets and moons other than our Moon are illustrations.',
          'В атлас вошла часть известных объектов. Точки обозначают их положение. Орбиты спутников приближённые. Освещение, цвета и движение туманностей, фоновые звёзды, форма галактик, нити, фазы экзопланет и поверхности экзопланет, карликовых планет и спутников, кроме Луны, показаны условно.',
        )}
      </p>
      <h3>{tr('Sources and credits', 'Источники и авторы')}</h3>
      <small>
        {new Date().toISOString().slice(0, 10)} UTC · JPL · NASA · ESA
        <br />
        DSS2 / STScI · CDS HiPS2FITS
        <br />
        Radio images · EHT Collaboration / ESO
        <br />
        Star &amp; Messier tables · Wikipedia contributors, CC BY-SA 4.0
        <br />
        Textures © Solar System Scope, CC BY 4.0
        <br />
        CMB © ESA and the Planck Collaboration, CC BY-SA 3.0 IGO
      </small>
      <a href="https://www.solarsystemscope.com/textures/" target="_blank" rel="noopener">
        Solar System Scope ↗
      </a>
      <a href="https://ssd.jpl.nasa.gov/planets/approx_pos.html" target="_blank" rel="noopener">
        NASA JPL ↗
      </a>
      <a
        href="https://en.wikipedia.org/wiki/Lists_of_stars_by_constellation"
        target="_blank"
        rel="noopener"
      >
        HIP · Wikipedia ↗
      </a>
      <a href="https://en.wikipedia.org/wiki/List_of_Messier_objects" target="_blank" rel="noopener">
        Messier · Wikipedia ↗
      </a>
      <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">
        CC BY-SA 4.0 ↗
      </a>
    </>
  )
}
