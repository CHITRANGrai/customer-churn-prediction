import { useMemo, useState } from 'react'
import raw from '../churn_data.csv?raw'
import { parseCsv, pct } from './csv.ts'
import { Choices, Heat, Kpis, Meters, Panel, Pills, Reading, Shell, Stacks, Grid, bandLabel, binEdges, inBin, points, topStack, type GridRow } from './desk.tsx'

type Customer = {
  id: string
  tenure: string
  contract: string
  monthly_charges: string
  support_tickets: string
  internet: string
  churn: string
}

const rows: Customer[] = parseCsv(raw).map((row, index) => ({
  id: String(index),
  tenure: row.tenure,
  contract: row.contract,
  monthly_charges: row.monthly_charges,
  support_tickets: row.support_tickets,
  internet: row.internet,
  churn: row.churn,
}))
const contracts = ['Month-to-month', 'One year', 'Two year']
const internets = ['Fiber', 'DSL', 'None']
const ticketBands = ['0', '1', '2', '3+']
const tenureEdges = binEdges(rows.map((row) => Number(row.tenure)), 6)
const chargeEdges = binEdges(rows.map((row) => Number(row.monthly_charges)), 6)
const baseLeave = rows.filter((row) => row.churn === '1').length
const baseRate = baseLeave / rows.length
const models = [
  { name: 'Logistic regression', roc: 0.807, f1: 0.604, recall: 0.53 },
  { name: 'Random forest', roc: 0.8, f1: 0.571, recall: 0.487 },
]
const drivers = [
  ['Tenure', 0.43],
  ['Monthly charges', 0.24],
  ['Support tickets', 0.141],
  ['Two-year contract', 0.092],
  ['One-year contract', 0.064],
  ['Fiber', 0.033],
] as const

function ticketBand(value: string) {
  const count = Number(value)
  return count >= 3 ? '3+' : String(count)
}

function stack(group: typeof rows) {
  const leave = group.filter((row) => row.churn === '1').length
  return { stay: group.length - leave, leave }
}

export default function App() {
  const [contract, setContract] = useState('All')
  const [internet, setInternet] = useState('All')
  const [tickets, setTickets] = useState('All')
  const [tenureBin, setTenureBin] = useState<number | null>(null)
  const [chargeBin, setChargeBin] = useState<number | null>(null)
  const [metric, setMetric] = useState<'roc' | 'f1' | 'recall'>('roc')
  const [picked, setPicked] = useState('')
  const [pin, setPin] = useState<{ name: string; rate: number; count: number } | null>(null)

  const pass = (row: (typeof rows)[number], skip: string) => (
    (skip === 'contract' || contract === 'All' || row.contract === contract) &&
    (skip === 'internet' || internet === 'All' || row.internet === internet) &&
    (skip === 'tickets' || tickets === 'All' || ticketBand(row.support_tickets) === tickets) &&
    (skip === 'tenure' || inBin(Number(row.tenure), tenureEdges, tenureBin)) &&
    (skip === 'charge' || inBin(Number(row.monthly_charges), chargeEdges, chargeBin))
  )

  const filtered = useMemo(() => rows.filter((row) => pass(row, '')), [contract, internet, tickets, tenureBin, chargeBin])
  const leave = filtered.filter((row) => row.churn === '1').length
  const rate = leave / Math.max(filtered.length, 1)
  const contractRows = rows.filter((row) => pass(row, 'contract'))
  const internetRows = rows.filter((row) => pass(row, 'internet'))
  const ticketRows = rows.filter((row) => pass(row, 'tickets'))
  const tenureRows = rows.filter((row) => pass(row, 'tenure'))
  const chargeRows = rows.filter((row) => pass(row, 'charge'))
  const matrixRows = rows.filter((row) => (
    (tickets === 'All' || ticketBand(row.support_tickets) === tickets) &&
    inBin(Number(row.tenure), tenureEdges, tenureBin) &&
    inBin(Number(row.monthly_charges), chargeEdges, chargeBin)
  ))

  const byContract = contracts.map((name) => ({ id: name, label: name, ...stack(contractRows.filter((row) => row.contract === name)) }))
  const byInternet = internets.map((name) => ({ id: name, label: name, ...stack(internetRows.filter((row) => row.internet === name)) }))
  const byTickets = ticketBands.map((name) => ({ id: name, label: name === '1' ? '1 ticket' : name === '3+' ? '3 or more' : `${name} tickets`, ...stack(ticketRows.filter((row) => ticketBand(row.support_tickets) === name)) }))
  const byTenure = tenureEdges.slice(0, -1).map((_, index) => ({
    id: String(index),
    label: `${bandLabel(tenureEdges, index)} mo`,
    ...stack(tenureRows.filter((row) => inBin(Number(row.tenure), tenureEdges, index))),
  }))
  const byCharge = chargeEdges.slice(0, -1).map((_, index) => ({
    id: String(index),
    label: bandLabel(chargeEdges, index, true),
    ...stack(chargeRows.filter((row) => inBin(Number(row.monthly_charges), chargeEdges, index))),
  }))
  const maxHeat = Math.max(...contracts.flatMap((rowName) => internets.map((colName) => {
    const group = matrixRows.filter((row) => row.contract === rowName && row.internet === colName)
    return group.length ? group.filter((row) => row.churn === '1').length / group.length : 0
  })), 0.001)
  const cells = contracts.flatMap((rowName) => internets.map((colName) => {
    const group = matrixRows.filter((row) => row.contract === rowName && row.internet === colName)
    const left = group.filter((row) => row.churn === '1').length
    const cellRate = group.length ? left / group.length : 0
    return { row: rowName, col: colName, text: pct(cellRate), title: `${left.toLocaleString()} of ${group.length.toLocaleString()} churned`, level: cellRate / maxHeat, count: group.length }
  }))
  const best = topStack(byContract)
  const gridRows: GridRow[] = filtered.map((row) => ({
    id: row.id,
    cells: {
      tenure: row.tenure,
      contract: row.contract,
      monthly: row.monthly_charges,
      tickets: row.support_tickets,
      internet: row.internet,
      churn: row.churn === '1' ? 'Yes' : 'No',
    },
    detail: `Tenure ${row.tenure} months, ${row.contract}, ${row.internet}, ${row.support_tickets} tickets, monthly charge ${row.monthly_charges}. Churn label: ${row.churn === '1' ? 'yes' : 'no'}. The label was generated from these fields.`,
  }))
  const pills = [
    contract !== 'All' ? { label: contract, clear: () => setContract('All') } : null,
    internet !== 'All' ? { label: internet, clear: () => setInternet('All') } : null,
    tickets !== 'All' ? { label: tickets === '1' ? '1 ticket' : tickets === '3+' ? '3 or more tickets' : `${tickets} tickets`, clear: () => setTickets('All') } : null,
    tenureBin !== null ? { label: `${bandLabel(tenureEdges, tenureBin)} months`, clear: () => setTenureBin(null) } : null,
    chargeBin !== null ? { label: `${bandLabel(chargeEdges, chargeBin, true)} / month`, clear: () => setChargeBin(null) } : null,
  ].filter((item) => item !== null)
  const reading = filtered.length
    ? `This view has ${filtered.length.toLocaleString()} customers and a ${pct(rate)} churn rate, ${points(rate, baseRate)} (${pct(baseRate)} on all ${rows.length.toLocaleString()}). ${best ? `${best.label} is the highest contract rate still in play, at ${pct(best.leave / (best.stay + best.leave))} (${best.leave.toLocaleString()} of ${(best.stay + best.leave).toLocaleString()}).` : ''} ${pin ? `Pinned slice “${pin.name}” was ${pct(pin.rate)} on ${pin.count.toLocaleString()} rows.` : ''}`
    : 'No rows match these filters. Clear a pill or reset the view.'

  function reset() {
    setContract('All'); setInternet('All'); setTickets('All'); setTenureBin(null); setChargeBin(null); setPicked('')
  }

  return (
    <Shell
      mark="Analyst console"
      title="Customer Churn Prediction"
      lede="Click any cell or bar. Every other chart keeps that choice, and you can pin a slice to compare it with the next one."
      facts={['5,000 synthetic rows', 'Held-out ROC-AUC 0.807 and 0.800', 'Tenure weight 0.430']}
      caution="Labels were generated from these fields. A higher rate is not a real-world cause, and the ROC-AUC is not a production result."
      pinText={pin ? `Pinned: ${pin.name} · ${pct(pin.rate)} · ${pin.count.toLocaleString()} rows` : null}
      pinLabel={pin ? 'Clear pin' : 'Pin this slice'}
      onPin={() => setPin(pin ? null : { name: pills.map((item) => item.label).join(', ') || 'Full file', rate, count: filtered.length })}
      onReset={reset}
      powerBi="https://github.com/CHITRANGrai/customer-churn-prediction/tree/main/powerbi"
    >
      <Pills items={pills} />
      <Kpis items={[
        { label: 'Customers in view', value: filtered.length.toLocaleString(), hint: `${pct(filtered.length / rows.length)} of the file` },
        { label: 'Churn in this slice', value: pct(rate), hint: points(rate, baseRate) },
        { label: 'Churned rows', value: leave.toLocaleString(), hint: `${baseLeave.toLocaleString()} in the full file` },
        { label: 'Full-file ROC-AUC', value: '0.807', hint: 'Logistic regression, held out' },
      ]} />
      <div className="layout">
        <Panel title="Contract × internet" hint="Darker means a higher churn rate. Click a cell to keep that pair.">
          <Heat rowLabels={contracts} colLabels={internets} cells={cells} active={contract !== 'All' && internet !== 'All' ? `${contract}|${internet}` : ''} head="132px" onPick={(rowName, colName) => {
            if (contract === rowName && internet === colName) { setContract('All'); setInternet('All') } else { setContract(rowName); setInternet(colName) }
            setPicked('')
          }} />
        </Panel>
        <Panel title="Held-out scores" hint="These scores are for the full file. They do not change when you filter.">
          <Choices options={[{ id: 'roc', label: 'ROC-AUC' }, { id: 'f1', label: 'F1' }, { id: 'recall', label: 'Recall' }]} value={metric} onChange={(id) => setMetric(id as 'roc' | 'f1' | 'recall')} />
          <Meters ceiling={1} items={models.map((model) => ({ id: model.name, label: model.name, value: model[metric], text: model[metric].toFixed(3) }))} />
          <h2 className="subhead">What the forest leaned on</h2>
          <Meters items={drivers.map(([label, value]) => ({ id: label, label, value, text: value.toFixed(3) }))} />
        </Panel>
        <Panel title="Tenure" hint="Bar length is the number of customers. The split is stayed versus churned.">
          <Stacks items={byTenure} active={tenureBin === null ? '' : String(tenureBin)} leaveName="churned" stayName="stayed" onPick={(id) => { setTenureBin(id === 'All' ? null : Number(id)); setPicked('') }} />
        </Panel>
        <Panel title="Monthly charge" hint="Bins are equal spans of the full file, so a bin means the same thing after you filter.">
          <Stacks items={byCharge} active={chargeBin === null ? '' : String(chargeBin)} leaveName="churned" stayName="stayed" onPick={(id) => { setChargeBin(id === 'All' ? null : Number(id)); setPicked('') }} />
        </Panel>
        <Panel title="Contract" hint="Other filters stay on. Click again to clear just this one.">
          <Stacks items={byContract} active={contract} leaveName="churned" stayName="stayed" onPick={(id) => { setContract(id); setPicked('') }} />
        </Panel>
        <Panel title="Internet and tickets">
          <Stacks items={byInternet} active={internet} leaveName="churned" stayName="stayed" onPick={(id) => { setInternet(id); setPicked('') }} />
          <Stacks items={byTickets} active={tickets} leaveName="churned" stayName="stayed" onPick={(id) => { setTickets(id); setPicked('') }} />
        </Panel>
        <Panel title="Rows in this view" wide>
          <Grid
            key={pills.map((item) => item.label).join('|') || 'all'}
            columns={[{ key: 'tenure', label: 'Tenure' }, { key: 'contract', label: 'Contract' }, { key: 'monthly', label: 'Monthly' }, { key: 'tickets', label: 'Tickets' }, { key: 'internet', label: 'Internet' }, { key: 'churn', label: 'Churn' }]}
            rows={gridRows}
            picked={picked}
            toneKey="churn"
            onPick={setPicked}
          />
        </Panel>
      </div>
      <Reading text={reading} />
    </Shell>
  )
}
