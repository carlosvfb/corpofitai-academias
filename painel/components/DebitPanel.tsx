'use client'
// Mensalidade no cartão (Mercado Pago) na página de Alunos: a conta da academia, a situação do
// débito de cada aluno, e o cartão digitado pela recepção. Ao abrir, consulta o Mercado Pago para
// trazer as cobranças novas; as notificações do Mercado Pago também atualizam sozinhas.
import { useCallback, useEffect, useRef, useState } from 'react'
import { useGymData, useGymPost } from '@/components/GymContext.tsx'
import DeskCardForm from '@/components/DeskCardForm.tsx'
import { formatBRL } from '@/lib/money.ts'
import { SUB_BADGE, SUB_LABEL, debitActions, debitLine, type MpConnection, type StudentDebit } from '@/lib/mp.ts'

type Data = { connection: MpConnection; students: StudentDebit[] }
const ACTION_LABEL = { pause: 'Pausar', reactivate: 'Reativar', cancel: 'Cancelar débito' } as const

export function useDebits() {
  const debits = useGymData<Data>('/api/academia/assinaturas')
  const post = useGymPost()
  const synced = useRef(false)
  const [syncing, setSyncing] = useState(false)
  const sync = useCallback(async () => {
    setSyncing(true)
    try { await post('/api/academia/assinaturas/sincronizar', {}); await debits.reload() } catch { /* sem conta conectada: nada a consultar */ } finally { setSyncing(false) }
  }, [post, debits])
  useEffect(() => {
    if (synced.current || !debits.data?.connection.connected) return
    synced.current = true
    sync()
  }, [debits.data, sync])
  const byStudent = new Map((debits.data?.students ?? []).map(d => [d.studentId, d]))
  return { ...debits, byStudent, sync, syncing }
}

export function MpBar({ connection, syncing, onSync, onError }: { connection?: MpConnection; syncing: boolean; onSync: () => void; onError: (m: string) => void }) {
  const mp = useGymData<MpConnection & { canConnect: boolean }>('/api/academia/mercadopago')
  const post = useGymPost()
  const conn = mp.data || connection
  const [back] = useState(() => (typeof window === 'undefined' ? '' : new URLSearchParams(window.location.search).get('mp') || ''))
  if (!conn) return null
  async function connect() {
    try { const r = await post<{ url: string }>('/api/academia/mercadopago/conectar', {}); window.location.href = r.url } catch (e) { onError((e as Error).message) }
  }
  async function disconnect() {
    if (!window.confirm('Desconectar a conta do Mercado Pago? Os débitos já ativos continuam no Mercado Pago, mas o sistema para de ver as cobranças até conectar de novo.')) return
    try { await post('/api/academia/mercadopago/desconectar', {}); await mp.reload() } catch (e) { onError((e as Error).message) }
  }
  if (!conn.configured) return <div className="notice">Mensalidade no cartão: o Mercado Pago ainda não foi configurado no servidor.</div>
  return (
    <>
    {back === 'conectado' && conn.connected && <div className="notice notice-ok">Conta do Mercado Pago conectada. Agora é só cadastrar o cartão de cada aluno.</div>}
    {back === 'erro' && <div className="notice notice-error">Não deu para conectar a conta do Mercado Pago. Tente de novo.</div>}
    <div className="card mp-bar" aria-label="Mercado Pago">
      <div className="grow">
        <strong>Mensalidade no cartão (Mercado Pago)</strong>
        <div className="sub muted">{conn.connected ? `Conta da academia conectada${conn.sellerId ? ` (${conn.sellerId})` : ''}. O dinheiro cai direto nela.` : conn.needsReauth ? 'A conexão venceu. Conecte de novo para continuar cobrando.' : 'Conecte a conta do Mercado Pago da academia para cobrar a mensalidade no cartão.'}</div>
      </div>
      {conn.connected && <button className="btn btn-sm" onClick={onSync} disabled={syncing}>{syncing ? 'Consultando…' : 'Atualizar pagamentos'}</button>}
      {mp.data?.canConnect && (conn.connected
        ? <button className="btn btn-sm btn-ghost" onClick={disconnect}>Desconectar</button>
        : <button className="btn btn-sm btn-primary" onClick={connect}>Conectar Mercado Pago</button>)}
    </div>
    </>
  )
}

/** A situação do débito de um aluno, com os botões, para a linha da lista. */
export function DebitCell({ debit, connection, onChanged, onError, onNotice }: { debit?: StudentDebit; connection?: MpConnection; onChanged: () => Promise<void>; onError: (m: string) => void; onNotice: (m: string) => void }) {
  const post = useGymPost()
  const [open, setOpen] = useState(false)
  if (!debit || !connection?.connected) return null
  const s = debit.subscription?.status
  async function act(action: 'pause' | 'reactivate' | 'cancel') {
    if (action === 'cancel' && !window.confirm(`Cancelar o débito automático de ${debit!.name}? O cartão para de ser cobrado. Para voltar, cadastre o cartão de novo.`)) return
    try { await post('/api/academia/assinaturas/acao', { studentId: debit!.studentId, action }); await onChanged() } catch (e) { onError((e as Error).message) }
  }
  async function link() {
    try {
      const r = await post<{ initPoint: string }>('/api/academia/assinaturas', { studentId: debit!.studentId })
      await navigator.clipboard?.writeText(r.initPoint).catch(() => {})
      setOpen(false)
      onNotice(`Link de ${debit!.name} copiado. O sistema não envia nada: cole e mande para o aluno pelo WhatsApp ou e-mail. Ele abre, entra no Mercado Pago com o mesmo e-mail do cadastro (${debit!.email}) e cadastra o cartão. O débito liga sozinho quando ele terminar. ${r.initPoint}`)
      await onChanged()
    } catch (e) { onError((e as Error).message) }
  }
  const onToken = async (cardToken: string, deviceId: string) => {
    const r = await post<{ status: string }>('/api/academia/assinaturas', { studentId: debit.studentId, cardToken, deviceId })
    setOpen(false)
    onNotice(r.status === 'authorized' ? `Débito automático de ${debit.name} ativado.` : `O Mercado Pago ainda está confirmando o cartão de ${debit.name}. Toque em Atualizar pagamentos em instantes.`)
    await onChanged()
  }
  return (
    <div className="sub" style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginTop: 6 }}>
      {s && <span className={`badge ${SUB_BADGE[s]}`}>{SUB_LABEL[s]}</span>}
      <span>{debitLine(debit)}</span>
      {debitActions(debit).map(a => a === 'card'
        ? <button key={a} className="btn btn-sm btn-primary" onClick={() => setOpen(true)}>Cadastrar cartão · {formatBRL(debit.price)}</button>
        : a === 'link' ? <button key={a} className="btn btn-sm btn-ghost" onClick={link}>Copiar link para o aluno</button>
        : <button key={a} className={`btn btn-sm ${a === 'cancel' ? 'btn-danger' : ''}`} onClick={() => act(a)}>{ACTION_LABEL[a]}</button>)}
      {open && connection.publicKey && (
        <div className="overlay" role="dialog" aria-modal="true" aria-label={`Cartão de ${debit.name}`}>
          <div className="card">
            <h2 className="display">Cartão de {debit.name}</h2>
            <DeskCardForm publicKey={connection.publicKey} amountCents={debit.price} studentName={debit.name} onToken={onToken} onCancel={() => setOpen(false)} />
            <p className="muted" style={{ fontSize: 13, marginBottom: 0 }}>O cartão não foi aprovado? <button type="button" className="linklike" onClick={link}>Copie o link para o aluno</button> cadastrar o cartão no Mercado Pago, logado na conta dele.</p>
          </div>
        </div>
      )}
    </div>
  )
}
