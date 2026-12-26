import type { Language } from '../atlas/types.js'
export function About({ lang }: { lang: Language }) {
  const tr = (a: string, b: string) => (lang ? b : a)
  return (
    <>
      <div className="eyebrow">Beyond Space · 14</div>
      <h1>BEYOND°</h1>
      <p>
        {tr(
          'Scroll from Earth to the oldest light we can see. Click a body to visit it. Click the current title for its details.',
          'Прокручивай от Земли к древнейшему доступному свету. Клик по объекту переносит к нему, по названию внизу открывает описание.',
        )}
      </p>
      <p className="touch-help">
        {tr(
          'Swipe up to zoom out or down to zoom in. Pinch with two fingers for fine control. Tap the handle to expand a card. Swipe it down to collapse or close.',
          'Смахни вверх, чтобы отдалиться, или вниз, чтобы приблизиться. Двумя пальцами можно точнее менять масштаб. Нажми на ручку карточки, чтобы развернуть её. Потяни вниз, чтобы свернуть или закрыть.',
        )}
      </p>
      <p>
        {tr(
          'Press / to search in English or Russian. Use the arrow keys and Enter to choose a result. Backspace / Delete steps back. Home returns to your journey. Space toggles autoplay. C hides the controls. Esc closes a panel or leaves cinema mode.',
          'Нажми / для поиска на русском или английском. Выбирай стрелками и нажми Enter. Backspace / Delete возвращает на шаг. Home — к путешествию. Пробел запускает автопрокрутку. C скрывает управление. Esc закрывает панель или выводит из кинорежима.',
        )}
      </p>
      <h3>
        {tr(
          'Distances use 3D positions. The screen is an orthographic projection. The ruler frames both objects automatically and shows their 3D and projected distances. Light time assumes fixed positions and ignores cosmic expansion. Small dots are markers. The clock in the toolbar starts at six model hours per second. Click to pause or resume orbits. Right-click, hold the clock or tap the arrow to open the speed wheel. Exoplanet phases and surfaces are illustrative. Moon orbits are approximate.',
          'Расстояния рассчитаны в трёх измерениях. Вид на экране — ортографическая проекция. После выбора второго объекта линейка берёт оба объекта в кадр и показывает расстояние в пространстве и его проекцию. Время пути света оценено при неподвижных объектах без учёта расширения Вселенной. Точки обозначают мелкие объекты. Часы в верхней панели запускаются со скоростью 6 модельных часов в секунду. Левый клик останавливает движение и скрывает следы. Повторный клик продолжает движение. Чтобы выбрать скорость, нажми на стрелку, удерживай часы или кликни по ним правой кнопкой. Орбиты спутников приближённые. Фазы и поверхности экзопланет показаны условно.',
        )}
      </h3>
      <p>
        {tr(
          'Lighting, the surfaces of dwarf planets and moons other than our Moon, background stars, galaxy shapes and filaments are illustrations. The catalogue is a selection. The ruler measures between centres.',
          'Освещение, поверхности карликовых планет и спутников, кроме Луны, фоновые звёзды, форма галактик и нити показаны условно. Каталог выборочный. Линейка измеряет расстояния между центрами.',
        )}
      </p>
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
