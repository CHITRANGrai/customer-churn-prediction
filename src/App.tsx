import { useMemo, useState } from 'react'
import raw from '../churn_data.csv?raw'
import { parseCsv, pct, type Row } from './csv.ts'

const rows = parseCsv(raw)
const models = [
  { name: 'Logistic regression', accuracy: 0.77, precision: 0.703, recall: 0.53, f1: 0.604, roc: 0.807 },
  { name: 'Random forest', accuracy: 0.758, precision: 0.692, recall: 0.487, f1: 0.571, roc: 0.8 },
]
const drivers = [
  ['Tenure', 0.43],
  ['Monthly charges', 0.24],
  ['Support tickets', 0.141],
  ['Two-year contract', 0.092],
  ['One-year contract', 0.064],
  ['Fiber', 0.033],
] as const

type Metric = 'roc' | 'f1' | 'recall'

function keyOf(row: Row, index: number) {
  return `${index}-${row.tenure}-${row.contract}-${row.monthly_charges}-${row.internet}`
}

export default function App() {
  const [contract, setContract] = useState('All')
  const [internet, setInternet] = useState('All')
  const [metric, setMetric] = useState<Metric>('roc')
  const [picked, setPicked] = useState<string | null>(null)
  const contracts = ['All', ...new Set(rows.map((row) => row.contract))]
  const internets = ['All', ...new Set(rows.map((row) => row.internet))]

  const internetRows = useMemo(
    () => rows.filter((row) => internet === 'All' || row.internet === internet),
    [internet],
  )
  const filtered = useMemo(
    () => internetRows.filter((row) => contract === 'All' || row.contract === contract),
    [contract, internetRows],
  )
  const churned = filtered.filter((row) => row.churn === '1').length
  const rate = churned / Math.max(filtered.length, 1)
  const byContract = contracts.filter((name) => name !== 'All').map((name) => {
    const group = internetRows.filter((row) => row.contract === name)
    const left = group.filter((row) => row.churn === '1').length
    return { name, count: group.length, rate: group.length ? left / group.length : 0 }
  })
  const maxRate = Math.max(...byContract.map((item) => item.rate), 0.001)
  const chosen = filtered.slice(0, 8).find((row, index) => keyOf(row, index) === picked)

  return (
    <>
      <header className="top">
        <div>
          <p className="eyebrow">Synthetic telecom-style rows</p>
          <strong>Customer Churn Prediction</strong>
        </div>
        <span>Click a contract, an internet type, or a row. The rate follows the slice you pick.</span>
      </header>
      <main>
        <section className="kpis">
          <article><b>{filtered.length.toLocaleString()}</b><span>Customers in view</span></article>
          <article><b>{pct(rate)}</b><span>Churn in this slice</span></article>
          <article><b>0.807</b><span>Logistic regression ROC-AUC</span></article>
          <article><b>0.800</b><span>Random forest ROC-AUC</span></article>
        </section>
        <section className="grid">
          <div className="card">
            <h2>Churn by contract</h2>
            <div className="chips">
              {contracts.map((name) => (
                <button key={name} className={contract === name ? 'on' : ''} type="button" onClick={() => { setContract(name); setPicked(null) }}>{name}</button>
              ))}
            </div>
            <div className="chips">
              {internets.map((name) => (
                <button key={name} className={internet === name ? 'on' : ''} type="button" onClick={() => { setInternet(name); setPicked(null) }}>{name}</button>
              ))}
            </div>
            <div className="bars">
              {byContract.map((item) => (
                <button key={item.name} className={contract === item.name ? 'bar on' : 'bar'} type="button" onClick={() => { setContract(contract === item.name ? 'All' : item.name); setPicked(null) }}>
                  <span>{item.name}</span>
                  <span className="track"><span style={{ width: `${(item.rate / maxRate) * 100}%` }} /></span>
                  <b>{item.count ? pct(item.rate) : '—'}</b>
                </button>
              ))}
            </div>
            <p className="muted">{churned.toLocaleString()} churned in this view. Labels were generated from these fields, so the rate is not a real-world cause.</p>
          </div>
          <div className="card">
            <h2>Held-out model scores</h2>
            <div className="chips">
              {([['roc', 'ROC-AUC'], ['f1', 'F1'], ['recall', 'Recall']] as const).map(([key, label]) => (
                <button key={key} className={metric === key ? 'on' : ''} type="button" onClick={() => setMetric(key)}>{label}</button>
              ))}
            </div>
            <div className="bars">
              {models.map((model) => (
                <div className="bar static" key={model.name}>
                  <span>{model.name}</span>
                  <span className="track"><span style={{ width: `${model[metric] * 100}%` }} /></span>
                  <b>{model[metric].toFixed(3)}</b>
                </div>
              ))}
            </div>
            <h2>What the forest leaned on</h2>
            <div className="bars">
              {drivers.map(([label, value]) => (
                <div className="bar static" key={label}>
                  <span>{label}</span>
                  <span className="track"><span style={{ width: `${(value / 0.43) * 100}%` }} /></span>
                  <b>{value.toFixed(3)}</b>
                </div>
              ))}
            </div>
          </div>
        </section>
        <section className="card">
          <h2>Rows in this view</h2>
          <table>
            <thead><tr><th>Tenure</th><th>Contract</th><th>Monthly</th><th>Tickets</th><th>Internet</th><th>Churn</th></tr></thead>
            <tbody>
              {filtered.slice(0, 8).map((row, index) => {
                const key = keyOf(row, index)
                return (
                  <tr key={key} className={picked === key ? 'on' : ''} onClick={() => setPicked(picked === key ? null : key)}>
                    <td>{row.tenure}</td><td>{row.contract}</td><td>{row.monthly_charges}</td><td>{row.support_tickets}</td><td>{row.internet}</td>
                    <td className={row.churn === '1' ? 'bad' : 'ok'}>{row.churn === '1' ? 'Yes' : 'No'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          <p className="muted">Showing {Math.min(8, filtered.length)} of {filtered.length.toLocaleString()}. Click a row to read it.</p>
          {chosen && (
            <p className="detail">
              Tenure {chosen.tenure} months, {chosen.contract}, {chosen.internet}, {chosen.support_tickets} support tickets, monthly charge {chosen.monthly_charges}. Churn label: {chosen.churn === '1' ? 'yes' : 'no'}.
            </p>
          )}
        </section>
      </main>
    </>
  )
}
