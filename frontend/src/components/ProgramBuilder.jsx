// The professor builds a student's whole week in one place (gym apps): days like "Treino A, Peito
// e tríceps", the weekdays each one is on, and its exercises with sets and reps. Saving turns it
// into the student's routines and week (lib/program-builder.js → POST /api/trainer/ops); the
// student then trains it alone. Gym-only screen, so its words are plain pt-BR.
import { useState } from 'react'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { weekOrder, weekStartOf, exerciseNameText } from '../lib/format.js'
import { EXIDX } from '../lib/exercises.js'
import { pickedExerciseConfig } from '../lib/history.js'
import { sendOps, getMember, trainerError, weekdayName, exName } from '../lib/trainer-api.js'
import { TEMPLATES, fromTemplate, fromPlans, blankDay, toOps, chunks, problemOf, setsOf, repsOf, withSets, withReps } from '../lib/program-builder.js'
import { exercisePicker, confirmSheet } from '../sheets.jsx'
import { Button, Stepper, TextField } from './ui.jsx'
import Icon from './Icon.jsx'

const move = (list, i, dir) => {
  const j = i + dir
  if (j < 0 || j >= list.length) return list
  const out = [...list];[out[i], out[j]] = [out[j], out[i]]
  return out
}

function ExerciseLine({ slot, i, count, customEx, onChange, onMove, onRemove }) {
  const reps = !slot.mode || slot.mode === 'reps'
  return <div className="pb-ex">
    <div className="pb-ex-top">
      <span className="pb-ex-n">{i + 1}. {exName(slot.id, customEx)}</span>
      <button type="button" className="tr-x" disabled={i === 0} onClick={() => onMove(-1)} aria-label="Subir"><Icon name="chevronUp" /></button>
      <button type="button" className="tr-x" disabled={i === count - 1} onClick={() => onMove(1)} aria-label="Descer"><Icon name="chevronDown" /></button>
      <button type="button" className="tr-x" onClick={onRemove} aria-label={'Tirar ' + exName(slot.id, customEx)}><Icon name="xmark" /></button>
    </div>
    <div className="pb-ex-cfg">
      <Stepper value={setsOf(slot)} min={1} max={10} decimal={false} label="Séries" ariaLabel="Séries" onChange={v => onChange(withSets(slot, v))} />
      {reps
        ? <Stepper value={repsOf(slot)} min={1} max={50} decimal={false} label="Repetições" ariaLabel="Repetições" onChange={v => onChange(withReps(slot, v))} />
        : <span className="muted small">{slot.mode === 'time' ? `${slot.sec || 45} s por série` : 'Por distância'}</span>}
    </div>
  </div>
}

function DayCard({ day, n, order, customEx, onChange, onRemove, onAdd }) {
  const set = patch => onChange({ ...day, ...patch })
  const toggle = wd => set({ days: day.days.includes(wd) ? day.days.filter(x => x !== wd) : [...day.days, wd].sort((a, b) => a - b) })
  return <div className="tr-card pb-day">
    <div className="pb-day-top">
      <span className="pb-day-badge">{String.fromCharCode(65 + (n % 26))}</span>
      <TextField value={day.name} maxLength={80} onChange={e => set({ name: e.target.value })} aria-label="Nome do treino" placeholder="Ex.: Treino A, Peito e tríceps" />
    </div>
    <div className="pb-label">Dias da semana</div>
    <div className="pb-chips" role="group" aria-label="Dias da semana">
      {order.map(wd => <button key={wd} type="button" className={'pb-chip' + (day.days.includes(wd) ? ' on' : '')} aria-pressed={day.days.includes(wd)} onClick={() => toggle(wd)}>{weekdayName(wd).slice(0, 3)}</button>)}
    </div>
    <div className="pb-label">Exercícios {day.ex.length ? `(${day.ex.length})` : ''}</div>
    {!day.ex.length && <p className="tr-empty">Nenhum exercício ainda.</p>}
    {day.ex.map((slot, i) => <ExerciseLine key={i + ':' + slot.id} slot={slot} i={i} count={day.ex.length} customEx={customEx}
      onChange={s => set({ ex: day.ex.map((x, j) => (j === i ? s : x)) })}
      onMove={dir => set({ ex: move(day.ex, i, dir) })}
      onRemove={() => set({ ex: day.ex.filter((_, j) => j !== i) })} />)}
    <div className="pb-day-actions">
      <Button size="sm" icon="plus" onClick={onAdd}>Adicionar exercício</Button>
      <Button size="sm" variant="danger" icon="trash" onClick={onRemove}>Excluir dia</Button>
    </div>
  </div>
}

export default function ProgramBuilder({ member, plans: initial, customEx, close, done }) {
  const toast = useUI(s => s.toast)
  const S = useStore(s => s.S)
  const [plans, setPlans] = useState(initial || { routines: [], week: {} })
  const [days, setDays] = useState(() => fromPlans(initial))
  const [busy, setBusy] = useState(false)
  const order = weekOrder(weekStartOf(plans.weekStart != null ? { weekStart: plans.weekStart } : S))
  const problem = problemOf(days)
  const editing = (initial?.routines || []).length > 0
  const first = (member.name || '').split(' ')[0]

  const patch = (k, next) => setDays(ds => ds.map(d => (d.key === k ? next : d)))
  const addExercise = k => {
    const picker = exercisePicker((ex, quick) => {
      // Only catalogue exercises: one the professor made exists in their app, not the student's.
      if (!EXIDX[ex.id]) { toast('Use um exercício da biblioteca. Os criados por você não vão para o aluno.'); return }
      const cfg = pickedExerciseConfig(ex.id, undefined, useStore.getState().S)
      setDays(ds => ds.map(d => (d.key === k ? { ...d, ex: [...d.ex, { id: ex.id, ...cfg }] } : d)))
      toast(`"${exerciseNameText(ex)}" adicionado`)
      if (!quick) picker.close()
    }, { title: 'Adicionar exercício' })
  }
  const removeDay = d => confirmSheet({
    title: `Excluir "${d.name || 'este dia'}"?`, message: d.id != null ? `Sai do plano de ${first} quando você salvar.` : 'Ainda não foi salvo.',
    confirmText: 'Excluir', danger: true, onConfirm: () => setDays(ds => ds.filter(x => x.key !== d.key)),
  })
  const save = async () => {
    const { ops, days: withIds } = toOps(days, plans)
    setDays(withIds)
    setBusy(true)
    let suggested = 0
    try {
      for (const part of chunks(ops)) suggested += (await sendOps(member.id, part, editing ? undefined : 'Seu novo treino está pronto.')).suggested || 0
      toast(suggested ? `Enviado. ${first} decide.` : `Treino salvo para ${first}`)
      close(); done?.()
    } catch (e) {
      toast(trainerError(e))
      // Part of it may have gone through: read the plan again, so a retry edits what is there.
      const fresh = await getMember(member.id).catch(() => null)
      if (fresh?.plans) {
        const have = new Set(fresh.plans.routines.map(r => String(r.id)))
        setPlans(fresh.plans)
        setDays(ds => ds.map(d => (d.newId && have.has(String(d.newId)) ? { ...d, id: d.newId, newId: undefined } : d)))
      }
      setBusy(false)
    }
  }

  return <div className="pb">
    <h3>{editing ? `Treino de ${first}` : `Montar treino para ${first}`}</h3>
    <p className="intg-lead">Monte cada dia com os exercícios, as séries e as repetições. {first} treina sozinho pelo app, e você muda quando quiser.</p>
    {!days.length && <div className="tr-card">
      <div className="tr-card-t">Começar com um modelo</div>
      <div className="pb-chips">
        {TEMPLATES.map(tp => <button key={tp.id} type="button" className="pb-chip pb-tpl" onClick={() => setDays(fromTemplate(tp.id))}>{tp.label}</button>)}
        <button type="button" className="pb-chip pb-tpl" onClick={() => setDays([blankDay(0)])}>Em branco</button>
      </div>
      <p className="muted small">O modelo traz os nomes e os dias da semana. Depois é só pôr os exercícios.</p>
    </div>}
    {days.map((d, n) => <DayCard key={d.key} day={d} n={n} order={order} customEx={customEx}
      onChange={next => patch(d.key, next)} onRemove={() => removeDay(d)} onAdd={() => addExercise(d.key)} />)}
    {days.length > 0 && <Button icon="plus" onClick={() => setDays(ds => [...ds, blankDay(ds.length)])}>Adicionar dia de treino</Button>}
    <div style={{ height: 12 }} />
    {problem && days.length > 0 && <p className="muted small" role="status">{problem}</p>}
    <Button variant="primary" disabled={busy || !!problem} onClick={save}>{busy ? 'Salvando…' : 'Salvar treino'}</Button>
    <div style={{ height: 8 }} />
    <Button onClick={close} disabled={busy}>Cancelar</Button>
  </div>
}
