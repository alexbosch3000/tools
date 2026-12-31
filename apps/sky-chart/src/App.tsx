// Application shell: birth data, preferences, time travel, navigation between views and dialogs.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { computeChart, transitAspects } from './astro/chart'
import { findEvents } from './astro/timeline'
import { MAX_UTC_MS, offsetAt as zoneOffsetAt } from './astro/time'
import { ASPECTS, PLANET_IDS } from './astro/zodiac'
import type { ViewId } from './content/lessons'
import { formatLocal } from './format'
import { buildExport } from './export/chartExport'
import { birthFormStart, decodeShare, EXAMPLE_BIRTH, encodeShare, resolveBirth, type BirthInput } from './state/birth'
import { loadState, newChartId, saveState, type Preferences, type SavedChart } from './state/storage'
import { shiftTime, SPEEDS, type StepUnit } from './state/timeTravel'
import { useTimeTravel } from './state/useTimeTravel'
import { AnalysisView } from './components/AnalysisView'
import { AspectsView } from './components/AspectsView'
import { BirthDialog } from './components/BirthDialog'
import { copyText } from './components/clipboard'
import { LevelsHelp } from './components/DataLevels'
import { ChartView } from './components/ChartView'
import { DominanceView } from './components/DominanceView'
import { ExportDialog, type ExportOptions } from './components/ExportDialog'
import { EvolutionView } from './components/EvolutionView'
import { ExplorerView } from './components/ExplorerView'
import { LearnView } from './components/LearnView'
import { SavedDialog } from './components/SavedDialog'
import { SettingsDialog } from './components/SettingsDialog'
import { SolarView } from './components/SolarView'
import { TimeBar, type Mode } from './components/TimeBar'

const TABS: readonly { id: ViewId; label: string; hint: string }[] = [
  { id: 'explorer', label: 'Explorer en 3D', hint: 'Construire le thème pas à pas sur la sphère céleste' },
  { id: 'chart', label: 'Carte du ciel', hint: 'Roue, positions, maisons et aspects' },
  { id: 'aspects', label: 'Aspects', hint: 'Les liens entre les astres, pour un astre ou entre plusieurs' },
  { id: 'solar', label: 'Système solaire', hint: 'Vue héliocentrique et rétrogradations' },
  { id: 'analysis', label: 'Analyse', hint: 'Lecture guidée : personnalité, huit étapes, douze thématiques' },
  { id: 'dominance', label: 'Dominantes', hint: 'Planètes dominantes : critères pondérés, réglables et justifiés' },
  { id: 'evolution', label: 'Évolution', hint: 'Sensibilité à l’heure, éphémérides, événements' },
  { id: 'learn', label: 'Apprendre', hint: 'Cours de A à Z et glossaire' },
]

/** Views built around one animated scene or wheel: the time bar is attached under it. */
const DOCKED_VIEWS: readonly ViewId[] = ['explorer', 'chart', 'aspects', 'solar']

type Dialog = 'birth' | 'settings' | 'saved' | 'export' | null

/** Reads a birth shared through the URL fragment once, then removes it from the address bar. */
function initialState() {
  const stored = loadState()
  const match = /^#t=([A-Za-z0-9_-]+)$/.exec(window.location.hash)
  const shared = match ? decodeShare(match[1]) : null
  if (match) history.replaceState(null, '', window.location.pathname + window.location.search)
  const birth = shared ?? stored.current
  return { stored, birth: birth ?? EXAMPLE_BIRTH, isExample: !birth }
}

/** Keys already meaningful to the focused element: text fields and sliders use arrows, buttons use Space. */
const handledByTarget = (target: EventTarget | null, key: string) =>
  target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName)
    || (key === ' ' && target.tagName === 'BUTTON'))

/** Opens the message as a popover, the only element drawn over an open modal dialog; an older browser shows it behind. */
const showOverDialogs = (element: HTMLElement | null) => {
  element?.showPopover?.()
}

export function App() {
  const [initial] = useState(initialState)
  const [birth, setBirth] = useState<BirthInput>(initial.birth)
  const [isExample, setIsExample] = useState(initial.isExample)
  const [saved, setSaved] = useState<SavedChart[]>(initial.stored.saved)
  const [prefs, setPrefs] = useState<Preferences>(initial.stored.preferences)
  const [view, setView] = useState<ViewId>('explorer')
  const [step, setStep] = useState(6)
  const [mode, setMode] = useState<Mode>('recast')
  const [selected, setSelected] = useState<string | null>(null)
  /** Points picked in "Aspects", where several can be: the other views share the single selection above. */
  const [picked, setPicked] = useState<string[]>([])
  const [dialog, setDialog] = useState<Dialog>(initial.isExample ? 'birth' : null)
  /** The birth form edits the current chart (header summary) or starts a new one ("Nouveau thème"). */
  const [editingBirth, setEditingBirth] = useState(false)
  const [unit, setUnit] = useState<StepUnit>('hour')
  const [scaleIndex, setScaleIndex] = useState(1)
  const [toast, setToast] = useState<string | null>(null)

  const resolved = useMemo(() => resolveBirth(birth) ?? resolveBirth(EXAMPLE_BIRTH)!, [birth])
  const birthMs = resolved.utcMs
  const travel = useTimeTravel(birthMs)
  const currentMs = birthMs + travel.offsetMs
  const place = useMemo(() => ({ lat: birth.lat, lon: birth.lon }), [birth.lat, birth.lon])
  const settings = prefs.chart

  const natal = useMemo(() => computeChart(birthMs, place, settings), [birthMs, place, settings])
  const moving = useMemo(
    () => (travel.offsetMs === 0 ? natal : computeChart(currentMs, place, settings, mode === 'transit' ? natal.houses : undefined)),
    [natal, currentMs, place, settings, mode, travel.offsetMs],
  )
  const transitMode = mode === 'transit' && travel.offsetMs !== 0
  const wheelChart = transitMode ? natal : moving
  const transit = transitMode ? moving : null
  const crossAspects = useMemo(() => (transit ? transitAspects(transit, natal, settings) : []), [transit, natal, settings])

  const offsetAt = useCallback((utcMs: number) => zoneOffsetAt(utcMs, birth.zone, birth.lon), [birth.zone, birth.lon])
  // During playback the costly evolution charts follow the time in coarse steps (half a second of simulated time).
  const quantum = SPEEDS[travel.speedIndex].msPerSecond / 2
  const evolutionMs = travel.playing ? Math.round(currentMs / quantum) * quantum : currentMs

  useEffect(() => {
    saveState({ current: isExample ? null : birth, saved, preferences: prefs })
  }, [birth, isExample, saved, prefs])

  useEffect(() => {
    if (!toast) return undefined
    const timer = window.setTimeout(() => setToast(null), 2500)
    return () => window.clearTimeout(timer)
  }, [toast])

  const { setOffset, setPlaying, playing } = travel
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // A body of the wheel is not an HTML button: it marks the key that selects it as handled.
      if (e.defaultPrevented || dialog || e.altKey || e.ctrlKey || e.metaKey || handledByTarget(e.target, e.key)) return
      if (e.key === ' ') setPlaying(!playing)
      else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        setPlaying(false)
        setOffset(shiftTime(currentMs, unit, e.key === 'ArrowRight' ? 1 : -1) - birthMs)
      } else if (e.key === 'Home') {
        setPlaying(false)
        setOffset(0)
      } else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [dialog, playing, setPlaying, setOffset, currentMs, birthMs, unit])

  const openBirth = (next: BirthInput) => {
    setBirth(next)
    setIsExample(false)
    setSelected(null)
    setPicked([])
    setPlaying(false)
    setOffset(0)
    setDialog(null)
  }
  const showExample = () => {
    setBirth(EXAMPLE_BIRTH)
    setIsExample(true)
    setPlaying(false)
    setOffset(0)
    setDialog(null)
  }
  const jump = (utcMs: number) => {
    setPlaying(false)
    setOffset(utcMs - birthMs)
  }
  const navigate = (next: ViewId, nextStep?: number) => {
    setView(next)
    if (nextStep) setStep(nextStep)
    window.scrollTo({ top: 0 })
  }
  const share = () => {
    const url = `${window.location.origin}${window.location.pathname}#t=${encodeShare(birth)}`
    copyText(url).then((copied) => setToast(copied
      ? 'Lien copié : il contient les données de naissance.'
      : 'Copie impossible : autorisez l’accès au presse-papiers.'))
  }
  const openExport = () => {
    setPlaying(false)
    setDialog('export')
  }
  /** The whole chart for the export: the displayed moment is read with the natal houses, like transits. */
  const buildExportData = (options: ExportOptions) => {
    const moment = options.withMoment ? { chart: computeChart(currentMs, place, settings, natal.houses), offsetMinutes: offsetAt(currentMs) } : null
    const events = options.months > 0
      ? findEvents(currentMs, Math.min(currentMs + options.months * 30.4375 * 86400000, MAX_UTC_MS), {
        place, system: settings.houseSystem, bodies: PLANET_IDS.filter((id) => id !== 'moon'), angles: false, natal,
        aspects: settings.aspects.filter((a) => ASPECTS.find((x) => x.id === a)?.major), natalTargets: [...PLANET_IDS, 'asc', 'mc'],
      })
      : undefined
    return buildExport({
      birth, resolved, natal, settings, bodies: prefs.bodies, moment, events, offsetAt, generatedAt: new Date(), maxLevel: options.maxLevel,
      withPrompt: options.withPrompt, profile: prefs.dominance.config, withDominance: options.withDominance,
    })
  }
  const saveCurrent = () => setSaved((list) => [...list, { id: newChartId(), birth }])
  const select = (id: string | null) => setSelected((current) => (id === current ? null : id))

  const bodies = prefs.bodies
  const aspects = wheelChart.aspects
  // The analysis reads the wheel chart: it is the natal chart unless the whole chart is recomputed for another moment.
  const analysisMoment = wheelChart === natal ? null : formatLocal(currentMs, offsetAt(currentMs))
  const birthLocal = formatLocal(birthMs, resolved.offsetMinutes)

  const docked = DOCKED_VIEWS.includes(view)
  const timeBar = (
    <TimeBar
      docked={docked} birthMs={birthMs} currentMs={currentMs} travel={travel} mode={mode} onMode={setMode}
      zone={birth.zone} longitude={birth.lon} offsetAt={offsetAt} unit={unit} onUnit={setUnit}
      scaleIndex={scaleIndex} onScaleIndex={setScaleIndex}
    />
  )

  return (
    <div className="app">
      <header className="header">
        <div className="header__brand">
          <svg viewBox="0 0 32 32" aria-hidden="true" className="header__logo"><use href="#logo" /></svg>
          <h1>Carte du ciel</h1>
        </div>
        <button type="button" className="header__birth" onClick={() => { setEditingBirth(true); setDialog('birth') }} title="Modifier les données de naissance">
          <strong>{isExample ? 'Exemple' : birth.name || 'Thème'}</strong>
          <span>{birth.timeUnknown ? `${birth.date} (heure inconnue)` : birthLocal} · {birth.placeLabel}</span>
        </button>
        <div className="header__actions">
          <button type="button" className="button button--primary" onClick={() => { setEditingBirth(false); setDialog('birth') }}>Nouveau thème</button>
          <button type="button" className="button" onClick={() => setDialog('saved')}>Enregistrés{saved.length ? ` (${saved.length})` : ''}</button>
          <button type="button" className="button" onClick={share}>Partager</button>
          <button type="button" className="button" onClick={openExport} title="Exporter toutes les données du thème (Markdown ou JSON) pour une analyse ultérieure">Exporter</button>
          <button type="button" className="button" onClick={() => setDialog('settings')}>Réglages</button>
        </div>
      </header>

      <nav className="tabs" aria-label="Vues">
        {TABS.map((tab) => (
          <button key={tab.id} type="button" className="tabs__tab" aria-current={view === tab.id ? 'page' : undefined} title={tab.hint} onClick={() => navigate(tab.id)}>
            {tab.label}
          </button>
        ))}
      </nav>

      {isExample && view !== 'learn' && (
        <p className="notice notice--banner">
          Thème d’exemple (Paris, 1er janvier 2000 à midi).{' '}
          <button type="button" className="link-button" onClick={() => { setEditingBirth(false); setDialog('birth') }}>Saisir une naissance</button>
        </p>
      )}

      <main className="main">
        {view === 'explorer' && (
          <ExplorerView
            chart={moving} wheelChart={wheelChart} transit={transit} aspects={aspects} crossAspects={crossAspects}
            bodies={bodies} layers={prefs.layers} onLayers={(layers) => setPrefs((current) => ({ ...current, layers }))}
            latitudeScale={prefs.latitudeScale} orientation={prefs.wheelOrientation}
            timeUnknown={birth.timeUnknown} step={step} onStep={setStep} selected={selected} onSelect={select} timeBar={timeBar}
          />
        )}
        {view === 'chart' && (
          <ChartView
            wheelChart={wheelChart} transit={transit} aspects={aspects} crossAspects={crossAspects} bodies={bodies}
            orientation={prefs.wheelOrientation} timeUnknown={birth.timeUnknown} selected={selected} onSelect={select} timeBar={timeBar}
          />
        )}
        {view === 'aspects' && (
          <AspectsView
            chart={wheelChart} bodies={bodies} orientation={prefs.wheelOrientation} timeUnknown={birth.timeUnknown} transitMode={transitMode}
            picked={picked} onPick={setPicked} timeBar={timeBar}
          />
        )}
        {view === 'solar' && <SolarView chart={moving} bodies={bodies} selected={selected} timeBar={timeBar} />}
        {view === 'analysis' && (
          <AnalysisView
            chart={wheelChart} timeUnknown={birth.timeUnknown} profile={prefs.dominance.config} momentLabel={analysisMoment}
            onSelect={(id) => { setSelected(id); navigate('chart') }}
          />
        )}
        {view === 'dominance' && (
          <DominanceView
            chart={wheelChart} timeUnknown={birth.timeUnknown} momentLabel={analysisMoment} orientation={prefs.wheelOrientation}
            prefs={prefs.dominance} onPrefs={(dominance) => setPrefs((current) => ({ ...current, dominance }))} onToast={setToast}
          />
        )}
        {view === 'evolution' && (
          <EvolutionView
            natal={natal} birthMs={birthMs} currentMs={evolutionMs} place={place} settings={settings} bodies={bodies}
            mode={mode} offsetAt={offsetAt} onJump={jump} onRecast={(utcMs) => { setMode('recast'); jump(utcMs) }}
          />
        )}
        {view === 'learn' && <LearnView chart={natal} birth={birth} onNavigate={navigate} />}
      </main>

      {!docked && view !== 'learn' && timeBar}

      <footer className="footer">
        <span>Éphémérides : Astronomy Engine · Lieux : GeoNames (CC BY 4.0) · Fonds de carte : Natural Earth</span>
        <span>Calculs effectués dans le navigateur, aucune donnée transmise.</span>
      </footer>

      {dialog === 'birth' && (
        <BirthDialog open initial={birthFormStart(birth, editingBirth, isExample)} onSubmit={openBirth} onClose={() => setDialog(null)} onExample={showExample} />
      )}
      {dialog === 'export' && (
        <ExportDialog
          build={buildExportData} name={birth.name} localDate={birth.date} momentLabel={travel.offsetMs === 0 ? null : formatLocal(currentMs, offsetAt(currentMs))}
          dominanceLabel={prefs.dominance.config.label} onToast={setToast} onClose={() => setDialog(null)}
        />
      )}
      {dialog === 'settings' && <SettingsDialog prefs={prefs} onChange={setPrefs} onClose={() => setDialog(null)} />}
      {dialog === 'saved' && (
        <SavedDialog
          saved={saved} current={birth} onOpen={openBirth} onSave={saveCurrent}
          onDelete={(id) => setSaved((list) => list.filter((s) => s.id !== id))} onClose={() => setDialog(null)}
        />
      )}
      <LevelsHelp />
      {toast && <div key={toast} ref={showOverDialogs} popover="manual" className="toast" role="status">{toast}</div>}
      <svg width="0" height="0" className="sr-only" aria-hidden="true">
        <symbol id="logo" viewBox="0 0 32 32">
          <circle cx="16" cy="16" r="13" fill="none" stroke="currentColor" strokeWidth="2" />
          <circle cx="16" cy="16" r="7" fill="none" stroke="currentColor" strokeWidth="1.2" opacity="0.6" />
          <path d="M3 16h26M16 3v26" stroke="currentColor" strokeWidth="1" opacity="0.5" />
          <circle cx="25" cy="10" r="2.4" fill="currentColor" />
        </symbol>
      </svg>
    </div>
  )
}
