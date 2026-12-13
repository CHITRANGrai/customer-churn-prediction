import { useEffect, useMemo, useState } from 'react'

type Fact = { id: string; keywords: string[]; text: string; required: string[]; next_step: string }
type Bank = { force_handoff: string[]; facts: Fact[] }
type Trace = {
  id: string
  question: string
  path: string[]
  intent: string
  scores: Record<string, number>
  handoff: boolean
  fact: { id: string; text: string; next_step: string } | null
  draft: string
  model: string
  checks: Record<string, boolean>
  passed: boolean
}
type Meta = { title: string; lead: string }

const HANDOFF = 'This question matches more than one recorded fact, or none. Do not guess a cause. The rows are synthetic.'

function hit(phrase: string, text: string) {
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`\\b${escaped}\\b`, 'i').test(text)
}

function classify(question: string, bank: Bank) {
  const text = question.toLowerCase()
  const scores = Object.fromEntries(bank.facts.map((fact) => [fact.id, 0]))
  if (bank.force_handoff.some((phrase) => hit(phrase, text))) {
    return { scores, intent: 'unclear', handoff: true, fact: null }
  }
  for (const fact of bank.facts) scores[fact.id] = fact.keywords.filter((phrase) => hit(phrase, text)).length
  const ranked = Object.entries(scores).sort((a, b) => b[1] - a[1])
  const [top, second] = ranked
  const handoff = !top || top[1] === 0 || second?.[1] === top[1]
  const intent = handoff ? 'unclear' : top[0]
  const fact = bank.facts.find((item) => item.id === intent) ?? null
  return { scores, intent, handoff, fact }
}

export default function App() {
  const [bank, setBank] = useState<Bank | null>(null)
  const [traces, setTraces] = useState<Trace[]>([])
  const [meta, setMeta] = useState<Meta | null>(null)
  const [text, setText] = useState('')

  useEffect(() => {
    Promise.all([
      fetch('/facts.json').then((response) => response.json()),
      fetch('/traces.json').then((response) => response.json()),
      fetch('/meta.json').then((response) => response.json()),
    ]).then(([loadedBank, loadedTraces, loadedMeta]: [Bank, Trace[], Meta]) => {
      setBank(loadedBank)
      setTraces(loadedTraces)
      setMeta(loadedMeta)
      setText(loadedTraces[0]?.question ?? '')
    }).catch(() => setBank(null))
  }, [])

  const live = useMemo(() => {
    if (!bank) return null
    const decision = classify(text, bank)
    const recorded = traces.find((row) => row.question === text) ?? null
    const path = recorded?.path ?? (decision.handoff ? ['classify', 'handoff'] : ['classify', 'retrieve', 'draft', 'check'])
    return { ...decision, recorded, path }
  }, [bank, text, traces])

  if (!bank || !live || !meta) return <p className="lead">Loading the desk...</p>
  const maxScore = Math.max(1, ...Object.values(live.scores))

  return (
    <>
      <header className="top">
        <strong>{meta.title}</strong>
        <span>One recorded fact, then a hosted note on the sample questions.</span>
      </header>
      <main className="layout">
        <section className="card">
          <h1>Ask about the table</h1>
          <p className="lead">{meta.lead} A new wording can be classified here. A hosted draft is stored only for the sample questions.</p>
          <textarea value={text} onChange={(event) => setText(event.target.value)} aria-label="Question" />
          <div className="samples">
            {traces.map((row) => (
              <button key={row.id} className={row.question === text ? 'on' : ''} type="button" onClick={() => setText(row.question)}>
                {row.id} · {row.question}
              </button>
            ))}
          </div>
        </section>
        <section className="card">
          <div className="steps">
            {live.path.map((step) => <span key={step}>{step}</span>)}
          </div>
          <h2>Classify</h2>
          <div className="bars">
            {Object.entries(live.scores).map(([intent, score]) => (
              <div className="bar" key={intent}>
                <span>{intent}</span>
                <div className="track"><span style={{ width: `${(score / maxScore) * 100}%` }} /></div>
                <b>{score}</b>
              </div>
            ))}
          </div>
          <p>{live.handoff ? 'Unclear. Hand off.' : live.intent}</p>
          <h2>Retrieved fact</h2>
          <p>{live.fact ? live.fact.text : 'No single fact. The graph does not invent one.'}</p>
          <h2>Draft{live.recorded?.model ? ` · ${live.recorded.model}` : ''}</h2>
          {live.recorded && !live.recorded.handoff ? (
            <>
              <pre>{live.recorded.draft}</pre>
              <ul>
                {Object.entries(live.recorded.checks).map(([name, ok]) => (
                  <li key={name} className={ok ? 'ok' : 'bad'}>{ok ? 'Pass' : 'Fail'} · {name}</li>
                ))}
              </ul>
            </>
          ) : live.handoff ? (
            <pre>{live.recorded?.draft || HANDOFF}</pre>
          ) : (
            <p className="muted">
              This wording is not one of the recorded questions, so there is no hosted draft for it.
              {live.fact ? ` Next step on file: ${live.fact.next_step}` : ''}
            </p>
          )}
        </section>
      </main>
    </>
  )
}
