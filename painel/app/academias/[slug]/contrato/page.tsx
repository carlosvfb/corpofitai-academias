'use client'
// O contrato da academia com o aluno. A academia escreve o texto; o aluno lê e aceita no app, no
// primeiro acesso e de novo a cada versão nova. Só o gerente muda o texto; toda a equipe vê quem aceitou.
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useGym, useGymData, useGymPost } from '@/components/GymContext.tsx'
import PageHead, { Notices, Stat } from '@/components/PageHead.tsx'
import { canManage } from '@/lib/labels.ts'
import type { GymContract, ContractRow } from '@/lib/types.ts'
import SignedContractCell from '@/components/SignedContractCell.tsx'
import { joinAroundParty, partyLine, splitAroundParty } from '@/lib/contract-text.ts'

const MIN = 50
const MAX = 40000
const when = (ms: number) => new Date(ms).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

export default function Contrato() {
  const { id: gymId, name, role, slug } = useGym()
  const manager = canManage(role)
  const { data, error, setError, reload } = useGymData<{ contract: GymContract | null; students: ContractRow[] }>('/api/academia/contrato')
  const post = useGymPost()
  // O texto em volta do bloco fixo do CONTRATANTE: o que vem antes e o que vem depois.
  const [before, setBefore] = useState('')
  const [after, setAfter] = useState('')
  const text = joinAroundParty(before, after)
  const [dirty, setDirty] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    if (!data || dirty) return
    const parts = splitAroundParty(data.contract?.text || '')
    setBefore(parts.before); setAfter(parts.after)
  }, [data, dirty])

  const contract = data?.contract || null
  const rows = data?.students || []
  const current = (r: ContractRow) => !!contract && r.version === contract.version
  const accepted = rows.filter(current).length
  const length = (before.trim() + after.trim()).length
  const tooShort = length > 0 && length < MIN

  async function save() {
    const clearing = length === 0
    if (clearing && !window.confirm('Tirar o contrato? Os alunos deixam de ser pedidos para aceitar.')) return
    if (!clearing && contract && !window.confirm('Salvar como versão nova? Todos os alunos vão precisar aceitar de novo ao abrir o app.')) return
    setBusy(true); setError(''); setNotice('')
    try {
      const out = await post<{ contract: GymContract | null }>('/api/academia/contrato', { text })
      setDirty(false)
      await reload()
      setNotice(out.contract ? `Contrato salvo (versão ${out.contract.version}). Os alunos aceitam na próxima vez que abrirem o app.` : 'Contrato retirado.')
    } catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }

  return (
    <>
      <PageHead eyebrow={name} title="Contrato" />
      <Notices error={error} notice={notice} />
      <div className="stats">
        <Stat label="Versão em vigor" value={contract ? contract.version : '–'} />
        <Stat label="Aceitaram esta versão" value={data ? accepted : '–'} />
        <Stat label="Ainda não aceitaram" value={data && contract ? rows.length - accepted : '–'} />
      </div>
      <div className={manager ? 'grid grid-2' : 'grid'}>
        <section className="card" aria-labelledby="texto-contrato">
          <h2 id="texto-contrato" className="display">Texto do contrato</h2>
          <p className="muted" style={{ marginTop: 4 }}>
            O contrato é da academia: cole aqui o texto que o seu advogado preparou. O aluno lê e toca em &quot;Li e aceito&quot; no app antes de usar.
            Ao mudar o texto, ele vira uma versão nova e todos aceitam de novo. Cada versão fica guardada, com a data e a hora de cada aceite.
          </p>
          <p className="muted" style={{ marginTop: 8 }}>
            Escreva entre dois asteriscos, **assim**, as cláusulas que limitam direitos do aluno (multa, fidelidade, cancelamento): o app mostra esse trecho em destaque, como pede o Código de Defesa do Consumidor (art. 54, § 4º). Lembre também do direito de desistir em 7 dias de quem contrata fora da academia (art. 49).
          </p>
          <label className="muted" style={{ display: 'block', marginTop: 14, fontSize: 13 }} htmlFor="contrato-antes">Antes dos dados do aluno (título, nome da academia, CNPJ…), opcional</label>
          <textarea id="contrato-antes" className="input" readOnly={!manager}
            style={{ width: '100%', minHeight: 110, height: 'auto', padding: 14, marginTop: 6, lineHeight: 1.5, resize: 'vertical', fontFamily: 'inherit' }}
            maxLength={MAX} value={before} placeholder={manager ? 'CONTRATO DE PRESTAÇÃO DE SERVIÇOS\nCONTRATADA: Academia …, CNPJ …' : ''}
            onChange={e => { setBefore(e.target.value); setDirty(true); setNotice('') }} />
          <div aria-label="Dados do aluno, fixos no contrato" style={{ margin: '10px 0', padding: '12px 14px', borderRadius: 10, border: '1px dashed var(--brand)', background: 'color-mix(in srgb, var(--brand) 8%, transparent)', lineHeight: 1.5 }}>
            <div style={{ fontSize: 11, letterSpacing: '.08em', textTransform: 'uppercase', color: 'var(--brand)', fontWeight: 700, marginBottom: 4 }}>Fixo: dados de cada aluno, preenchidos sozinhos</div>
            {partyLine({ name: 'João da Silva Teste', cpf: '00000000000', street: 'Rua Modelo', number: '200', city: 'Brasília', state: 'DF', cep: '70000000', phone: '(61) 90000-0000', email: 'joao@example.com' })}
            <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>Este bloco sempre aparece no contrato, no app e no impresso, com o nome, CPF, endereço, telefone e e-mail do cadastro do aluno. Ele não pode ser tirado: escreva antes ou depois dele.</div>
          </div>
          <label className="muted" style={{ display: 'block', fontSize: 13 }} htmlFor="contrato-depois">Depois dos dados do aluno (as cláusulas)</label>
          <textarea id="contrato-depois" className="input" readOnly={!manager}
            style={{ width: '100%', minHeight: 380, height: 'auto', padding: 14, marginTop: 6, lineHeight: 1.5, resize: 'vertical', fontFamily: 'inherit' }}
            maxLength={MAX} value={after} placeholder={manager ? 'As partes acima firmam o presente contrato…\n\nCLÁUSULA 1ª – DO OBJETO…' : 'A academia ainda não tem contrato.'}
            onChange={e => { setAfter(e.target.value); setDirty(true); setNotice('') }} />
          {manager && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 12, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-primary" disabled={busy || !dirty || tooShort} onClick={save}>{busy ? 'Salvando…' : 'Salvar contrato'}</button>
              <span className="muted">{length.toLocaleString('pt-BR')} letras{tooShort ? ` (mínimo ${MIN})` : ''}</span>
            </div>
          )}
          {contract && <p className="muted" style={{ marginTop: 10 }}>Versão {contract.version}, de {when(contract.updatedAt)}.</p>}
          {contract && <Link className="btn" style={{ marginTop: 10, alignSelf: 'flex-start' }} href={`/academias/${slug}/contrato/imprimir`}>Imprimir contrato</Link>}
        </section>
        <section className="card" aria-labelledby="aceites">
          <h2 id="aceites" className="display">Aceites</h2>
          {!contract && <p className="muted">Sem contrato no sistema, nenhum aluno precisa aceitar nada no app. Contratos assinados em papel podem ser guardados aqui mesmo assim.</p>}
          {data && rows.length === 0 && <p className="empty">Nenhum aluno ativo.</p>}
          {data && (
            <ul className="rows">
              {rows.map(r => (
                <li key={r.id} className="row">
                  <div className="grow"><strong>{r.name}</strong>{r.minor && <span className="badge badge-warn" style={{ marginLeft: 8 }}>Menor{r.guardianName ? ` · ${r.guardianName}` : ''}</span>}<div className="sub">{r.email} · Dados de saúde: {r.health === 'granted' ? 'autorizados' : r.health === 'denied' ? 'não autorizados' : 'sem resposta'}</div></div>
                  {contract && (current(r)
                    ? <span className="badge badge-ok">Aceitou em {when(r.at)}</span>
                    : r.version
                      ? <span className="badge badge-warn">Aceitou a versão {r.version}</span>
                      : <span className="badge badge-bad">Ainda não aceitou</span>)}
                  {r.version > 0 && <Link className="btn btn-sm btn-ghost" href={`/academias/${slug}/contrato/comprovante?aluno=${encodeURIComponent(r.id)}`}>Comprovante</Link>}
                  <SignedContractCell gymId={gymId} studentId={r.id} studentName={r.name} signed={r.signed || null} onError={setError} onDone={async msg => { setError(''); setNotice(msg); await reload() }} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  )
}
