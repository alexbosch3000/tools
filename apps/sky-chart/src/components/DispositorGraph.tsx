// Dispositor graph: an arrow from each planet to the ruler of its sign, loops on the top row, then the chains below.
import { useId, useMemo } from 'react'
import { BODIES } from '../astro/zodiac'
import { describeDispositors } from '../content/dominance'
import type { Dispositors } from '../dominance/dispositors'
import { dispositorLayout } from '../dominance/graphLayout'

interface Props {
  dispositors: Dispositors
  selected: string
  onSelect: (id: string) => void
}

export function DispositorGraph({ dispositors, selected, onSelect }: Props) {
  const layout = useMemo(() => dispositorLayout(dispositors), [dispositors])
  const lines = useMemo(() => describeDispositors(dispositors), [dispositors])
  const uid = useId()
  const marker = (kind: 'chain' | 'cycle') => `${uid}-${kind}`
  return (
    <section className="panel dispositor-graph" aria-labelledby={`${uid}-title`}>
      <div className="card__header">
        <h3 id={`${uid}-title`}>Dispositeurs</h3>
        <span className="muted">Maîtrises {dispositors.system === 'modern' ? 'modernes' : 'traditionnelles'}</span>
      </div>
      <p className="legend-note">
        Chaque flèche va d’une planète au maître du signe où elle se trouve. Les chaînes remontent jusqu’à une boucle, en haut, dessinée en couleur.
      </p>
      <div className="dispositor-graph__canvas">
        <svg viewBox={`0 0 ${layout.width} ${layout.height}`} role="group" aria-label="Graphe des dispositeurs">
          <defs>
            {(['chain', 'cycle'] as const).map((kind) => (
              <marker key={kind} id={marker(kind)} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M0,1 L9,5 L0,9 z" className={`dispositor-graph__head is-${kind}`} />
              </marker>
            ))}
          </defs>
          {layout.edges.map((e) => (
            <path key={e.from} d={e.path} className={`dispositor-graph__edge is-${e.kind}`}
              markerEnd={`url(#${marker(e.kind === 'chain' ? 'chain' : 'cycle')})`} />
          ))}
          {layout.nodes.map((n) => {
            const body = BODIES[n.id]
            const isFinal = dispositors.final === n.id
            const label = `${body.name}${n.cycle === null ? `, disposée par ${BODIES[dispositors.of[n.id]].name}` : ', dans une boucle'}${isFinal ? ', dispositeur final' : ''}`
            return (
              <g key={n.id} className={`dispositor-graph__node${n.cycle === null ? '' : ' is-cycle'}`}
                role="button" tabIndex={0} aria-label={label} aria-pressed={selected === n.id}
                onClick={() => onSelect(n.id)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(n.id) } }}>
                <title>{label}</title>
                {isFinal && <circle cx={n.x} cy={n.y} r={layout.radius + 5} className="dispositor-graph__final" />}
                <circle cx={n.x} cy={n.y} r={layout.radius} className="dispositor-graph__disc" />
                <text x={n.x} y={n.y} className="dispositor-graph__glyph" fill={body.color}>{body.glyph}</text>
                <text x={n.x} y={n.y + layout.radius + 13} className="dispositor-graph__name">{body.name}</text>
              </g>
            )
          })}
        </svg>
      </div>
      <ul className="dispositor-graph__text">
        {lines.map((line) => <li key={line}>{line}</li>)}
      </ul>
    </section>
  )
}
