import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Journey, Snapshot } from '../atlas/journey.js'
import type { Survey } from '../atlas/survey.js'
import { createSearch, designation } from '../atlas/search.js'
import { canMeasure } from '../atlas/orbits.js'
import { types } from '../atlas/catalog.js'
import { Icon } from './Icon.js'

type Props = { state: Snapshot; journey: Journey }

export function Search({ state, journey, close }: Props & { close: () => void }) {
  const { db, lang, hyp, measuring, measure } = state
  const tr = (en: string, ru: string) => (lang ? ru : en)
  const [text, setText] = useState('')
  const [selected, setSelected] = useState(0)
  const [survey, setSurvey] = useState<Survey | null>()
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const search = useMemo(() => createSearch(db, survey), [db, survey])
  const first = measuring && measure.length === 1 ? measure[0] : undefined
  const results = useMemo(() => {
    const matches = search(text, hyp, first)
    return measuring ? matches.filter((o) => canMeasure(o.id)) : matches
  }, [text, search, hyp, first, measuring])
  const current = Math.max(0, Math.min(selected, results.length - 1))
  const title = measuring
    ? first
      ? tr('Measure from ', 'Измерить от объекта «') + db[first].names[lang] + (lang ? '»' : '')
      : tr('Choose a starting point', 'Выбери первый объект')
    : tr('Search the atlas', 'Поиск по атласу')

  useLayoutEffect(() => {
    const node = dialog.current!
    const previous = document.activeElement
    // The software keyboard can shrink only the visual viewport.
    const viewport = window.visualViewport
    function fit() {
      if (!viewport) return
      const margin = Number.parseFloat(window.getComputedStyle(node).marginTop)
      node.style.setProperty('--available', Math.max(120, viewport.height - margin - 12) + 'px')
    }
    node.showModal()
    fit()
    viewport?.addEventListener('resize', fit)
    input.current?.focus()
    let active = true
    journey.loadSurvey().then((value) => {
      if (active) setSurvey(value)
    })
    return () => {
      active = false
      viewport?.removeEventListener('resize', fit)
      node.close()
      if (previous instanceof HTMLElement && previous.isConnected && previous !== document.body) {
        previous.focus({ preventScroll: true })
      } else {
        document.getElementById('search')?.focus({ preventScroll: true })
      }
    }
  }, [journey])
  useLayoutEffect(() => {
    list.current?.children[current]?.scrollIntoView?.({ block: 'nearest' })
  }, [current, results])

  function choose(index: number) {
    const item = results[index]
    if (!item) return
    close()
    if (state.film) journey.cinematic(false)
    journey.visit(item.id)
  }

  return (
    <dialog
      ref={dialog}
      id="atlas-search"
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
      onKeyDown={(e) => {
        e.stopPropagation()
        if (e.nativeEvent.isComposing) return
        if (e.key === 'Escape') {
          e.preventDefault()
          if (!e.repeat) close()
        }
      }}
    >
      <div className="search-box">
        <div className="search-field">
          <Icon name="search" />
          <input
            ref={input}
            id="search-query"
            role="combobox"
            aria-label={title}
            aria-expanded="true"
            aria-controls="search-results"
            aria-autocomplete="list"
            aria-activedescendant={results.length ? 'result-' + results[current].id : undefined}
            type="text"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="search"
            placeholder={tr('Name, M31 or HIP…', 'Название, M31 или HIP…')}
            value={text}
            onChange={(e) => {
              setText(e.target.value)
              setSelected(0)
            }}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return
              if (e.key === 'Enter') {
                e.preventDefault()
                if (!e.repeat) choose(current)
              } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault()
                if (results.length)
                  setSelected(
                    (current + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length,
                  )
              }
            }}
          />
          <button
            type="button"
            id="search-close"
            aria-label={tr('Close search', 'Закрыть поиск')}
            onClick={close}
          >
            <Icon name="close" />
          </button>
        </div>
        <div className="search-label">
          {measuring
            ? title
            : text.trim()
              ? tr('Matches', 'Результаты')
              : tr('Explore', 'Для знакомства')}
        </div>
        <div ref={list} role="listbox" id="search-results" aria-label={title}>
          {results.map((o, i) => {
            const code = designation(o)
            const name = o.names[lang]
            return (
              <button
                key={o.id}
                type="button"
                id={'result-' + o.id}
                role="option"
                tabIndex={-1}
                aria-selected={current === i}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(i)}
              >
                <i style={{ backgroundColor: o.color, color: o.color }} aria-hidden="true" />
                <span className="search-name">{name}</span>
                {code && !name.includes(code) && <span className="search-code">{code}</span>}
                <span className="search-kind">{types[o.type][lang]}</span>
                <Icon name="arrow" />
              </button>
            )
          })}
        </div>
        <div role="status" className="search-status">
          {!results.length && survey !== undefined && (
            <p>
              {tr(
                'No match. Try Sirius, M31 or HIP 30438.',
                'Ничего не найдено. Попробуй «Сириус», M31 или HIP 30438.',
              )}
            </p>
          )}
          {survey === undefined && tr('Loading HIP stars…', 'Загружаю звёзды HIP…')}
          {survey === null &&
            tr(
              'HIP stars unavailable. The main catalogue is still searchable.',
              'Звёзды HIP недоступны. Поиск по основному каталогу работает.',
            )}
        </div>
        <div className="search-help" aria-hidden="true">
          <span>
            <kbd>↑</kbd>
            <kbd>↓</kbd> {tr('Select', 'Выбор')}
          </span>
          <span>
            <kbd>Enter</kbd> {measuring ? tr('Measure', 'Измерить') : tr('Fly to', 'Перелёт')}
          </span>
          <span>
            <kbd>Esc</kbd> {tr('Close', 'Закрыть')}
          </span>
        </div>
      </div>
    </dialog>
  )
}
