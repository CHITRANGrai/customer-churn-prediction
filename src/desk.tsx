import { useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { pct } from './csv.ts'

export function points(current: number, base: number) {
  const delta = (current - base) * 100
  if (Math.abs(delta) < 0.05) return 'in line with the full file'
  return `${Math.abs(delta).toFixed(1)} points ${delta > 0 ? 'above' : 'below'} the full file`
}

export function binEdges(values: number[], count: number) {
  const min = Math.min(...values)
  const max = Math.max(...values)
  const step = (max - min) / count || 1
  return Array.from({ length: count + 1 }, (_, index) => (index === count ? max : min + index * step))
}

export function inBin(value: number, edges: number[], index: number | null) {
  if (index === null) return true
  const last = edges.length - 2
  const start = edges[index]
  const end = edges[index + 1]
  return index === last ? value >= start && value <= end : value >= start && value < end
}

export function Shell({
  mark,
  title,
  lede,
  facts,
  caution,
  pinText,
  onReset,
  onPin,
  pinLabel,
  powerBi,
  children,
}: {
  mark: string
  title: string
  lede: string
  facts: string[]
  caution: string
  pinText: string | null
  onReset: () => void
  onPin: () => void
  pinLabel: string
  powerBi: string
  children: ReactNode
}) {
  return (
    <div className="app">
      <aside className="side">
        <p className="mark">{mark}</p>
        <strong>{title}</strong>
        <p>{lede}</p>
        <ul>
          {facts.map((fact) => <li key={fact}>{fact}</li>)}
        </ul>
        <p className="caution">{caution}</p>
        {pinText && <p className="pin">{pinText}</p>}
        <button className="solid" type="button" onClick={onPin}>{pinLabel}</button>
        <button type="button" onClick={onReset}>Reset view</button>
        <a className="powerbi" href={powerBi} target="_blank" rel="noreferrer">Power BI project</a>
      </aside>
      <div className="stage">{children}</div>
    </div>
  )
}

export function Pills({ items }: { items: { label: string; clear: () => void }[] }) {
  if (!items.length) return <p className="pills empty">No filters. Click a cell, a bar, or a bin.</p>
  return (
    <div className="pills">
      {items.map((item) => (
        <button key={item.label} type="button" onClick={item.clear}>{item.label} ×</button>
      ))}
    </div>
  )
}

export function Kpis({ items }: { items: { label: string; value: string; hint: string }[] }) {
  return (
    <section className="kpis">
      {items.map((item) => (
        <article key={item.label}>
          <span>{item.label}</span>
          <b>{item.value}</b>
          <small>{item.hint}</small>
        </article>
      ))}
    </section>
  )
}

export function Panel({ title, hint, children, wide }: { title: string; hint?: string; children: ReactNode; wide?: boolean }) {
  return (
    <section className={wide ? 'panel wide' : 'panel'}>
      <header>
        <h2>{title}</h2>
        {hint && <p>{hint}</p>}
      </header>
      {children}
    </section>
  )
}

export function Choices({ options, value, onChange }: { options: { id: string; label: string }[]; value: string; onChange: (id: string) => void }) {
  return (
    <div className="choices">
      {options.map((option) => (
        <button key={option.id} type="button" className={value === option.id ? 'on' : ''} aria-pressed={value === option.id} onClick={() => onChange(option.id)}>{option.label}</button>
      ))}
    </div>
  )
}

type Stack = { id: string; label: string; stay: number; leave: number }

export function Stacks({ items, active, onPick, leaveName, stayName }: { items: Stack[]; active: string; onPick: (id: string) => void; leaveName: string; stayName: string }) {
  const max = Math.max(...items.map((item) => item.stay + item.leave), 1)
  return (
    <div className="meters">
      <p className="legend"><i className="stay" /> {stayName} <i className="leave" /> {leaveName}</p>
      {items.map((item) => {
        const total = item.stay + item.leave
        const rate = total ? item.leave / total : 0
        return (
          <button key={item.id} type="button" className={active === item.id ? 'meter on' : 'meter'} aria-pressed={active === item.id} onClick={() => onPick(active === item.id ? 'All' : item.id)} title={`${item.leave.toLocaleString()} ${leaveName}, ${item.stay.toLocaleString()} ${stayName}`}>
            <span>{item.label}</span>
            <span className="mix">
              <span className="stay" style={{ width: `${(item.stay / max) * 100}%` }} />
              <span className="leave" style={{ width: `${(item.leave / max) * 100}%` }} />
            </span>
            <b>{total ? `${pct(rate)} · ${total.toLocaleString()}` : '—'}</b>
          </button>
        )
      })}
    </div>
  )
}

export function Meters({ items, active, onPick, ceiling }: { items: { id: string; label: string; value: number; text: string }[]; active?: string; onPick?: (id: string) => void; ceiling?: number }) {
  const cap = ceiling ?? Math.max(...items.map((item) => item.value), 0.001)
  return (
    <div className="meters">
      {items.map((item) => {
        const className = active === item.id ? 'meter on' : 'meter'
        const body = (
          <>
            <span>{item.label}</span>
            <span className="mix one"><span className="leave" style={{ width: `${(item.value / cap) * 100}%` }} /></span>
            <b>{item.text}</b>
          </>
        )
        if (!onPick) return <div key={item.id} className={className}>{body}</div>
        return (
          <button key={item.id} type="button" className={className} aria-pressed={active === item.id} onClick={() => onPick(active === item.id ? 'All' : item.id)}>{body}</button>
        )
      })}
    </div>
  )
}

export function Heat({
  rowLabels,
  colLabels,
  cells,
  active,
  head,
  onPick,
}: {
  rowLabels: string[]
  colLabels: string[]
  cells: { row: string; col: string; text: string; title: string; level: number; count: number }[]
  active: string
  head: string
  onPick: (row: string, col: string) => void
}) {
  const lookup = new Map(cells.map((cell) => [`${cell.row}|${cell.col}`, cell]))
  return (
    <div className="heat-wrap">
      <div className="heat" style={{ '--cols': colLabels.length, '--head': head } as CSSProperties}>
        <span />
        {colLabels.map((col) => <span key={col} className="heat-h">{col}</span>)}
        {rowLabels.flatMap((row) => [
          <span key={`${row}-h`} className="heat-h row">{row}</span>,
          ...colLabels.map((col) => {
            const cell = lookup.get(`${row}|${col}`)
            const key = `${row}|${col}`
            const level = cell?.level ?? 0
            return (
              <button key={key} type="button" className={active === key ? `cell on${level > 0.62 ? ' hot' : ''}` : `cell${level > 0.62 ? ' hot' : ''}`} style={{ '--a': String(level) } as CSSProperties} title={cell?.title ?? 'No rows'} aria-pressed={active === key} onClick={() => onPick(row, col)}>
                <b>{cell && cell.count ? cell.text : '—'}</b>
                <small>{cell?.count.toLocaleString() ?? 0}</small>
              </button>
            )
          }),
        ])}
      </div>
    </div>
  )
}

export type GridRow = { id: string; cells: Record<string, string>; detail: string }

export function Grid({ columns, rows, picked, onPick, toneKey }: { columns: { key: string; label: string }[]; rows: GridRow[]; picked: string | null; onPick: (id: string) => void; toneKey?: string }) {
  const [query, setQuery] = useState('')
  const [sortKey, setSortKey] = useState(columns[0]?.key ?? '')
  const [dir, setDir] = useState<1 | -1>(1)
  const [page, setPage] = useState(0)
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    const matched = q ? rows.filter((row) => Object.values(row.cells).join(' ').toLowerCase().includes(q)) : rows
    return matched.slice().sort((a, b) => {
      const left = a.cells[sortKey] ?? ''
      const right = b.cells[sortKey] ?? ''
      const ln = Number(left.replace(/[$,]/g, ''))
      const rn = Number(right.replace(/[$,]/g, ''))
      if (left !== '' && right !== '' && Number.isFinite(ln) && Number.isFinite(rn)) return (ln - rn) * dir
      return left.localeCompare(right) * dir
    })
  }, [dir, query, rows, sortKey])
  const pageCount = Math.max(1, Math.ceil(shown.length / 10))
  const safePage = Math.min(page, pageCount - 1)
  const slice = shown.slice(safePage * 10, safePage * 10 + 10)
  const chosen = rows.find((row) => row.id === picked)

  return (
    <div>
      <div className="table-tools">
        <input value={query} onChange={(event) => { setQuery(event.target.value); setPage(0) }} placeholder="Search these rows" aria-label="Search rows" />
        <span>{shown.length.toLocaleString()} match{shown.length === 1 ? '' : 'es'}</span>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column.key}>
                  <button type="button" onClick={() => { if (sortKey === column.key) setDir(dir === 1 ? -1 : 1); else { setSortKey(column.key); setDir(1) } }}>
                    {column.label}{sortKey === column.key ? (dir === 1 ? ' ↑' : ' ↓') : ''}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {slice.map((row) => (
              <tr key={row.id} className={picked === row.id ? 'on' : ''} onClick={() => onPick(picked === row.id ? '' : row.id)}>
                {columns.map((column) => <td key={column.key} className={column.key === toneKey ? (row.cells[column.key] === 'Yes' ? 'bad' : 'ok') : ''}>{row.cells[column.key]}</td>)}
              </tr>
            ))}
            {!slice.length && <tr><td colSpan={columns.length}>Nothing in this view matches that search.</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="pager">
        <button type="button" onClick={() => setPage(Math.max(0, safePage - 1))} disabled={safePage === 0}>Previous</button>
        <span>Page {safePage + 1} of {pageCount}</span>
        <button type="button" onClick={() => setPage(Math.min(pageCount - 1, safePage + 1))} disabled={safePage >= pageCount - 1}>Next</button>
      </div>
      {chosen && <p className="detail">{chosen.detail}</p>}
    </div>
  )
}

export function Reading({ text }: { text: string }) {
  return <section className="reading"><h2>What this view shows</h2><p>{text}</p></section>
}

export function bandLabel(edges: number[], index: number, money = false) {
  const start = edges[index]
  const end = edges[index + 1]
  const format = (value: number) => (money ? `$${Math.round(value).toLocaleString('en-US')}` : `${Math.round(value)}`)
  return `${format(start)}–${format(end)}`
}

export function topStack(items: Stack[]) {
  return items.filter((item) => item.stay + item.leave > 0).sort((a, b) => (b.leave / (b.stay + b.leave)) - (a.leave / (a.stay + a.leave)))[0]
}
