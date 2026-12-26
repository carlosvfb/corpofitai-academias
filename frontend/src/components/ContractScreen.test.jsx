// @vitest-environment happy-dom
// The gym's contract: the student reads it to the end, ticks agreement and accepts; a contract the
// gym changed meanwhile is shown again; a failed check never locks the student out.
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const m = vi.hoisted(() => ({ api: null, signOut: null }))
vi.mock('../lib/api.js', () => ({ api: (...a) => m.api(...a) }))
vi.mock('../store/useStore.js', () => {
  const st = () => ({ signOut: (...a) => m.signOut(...a) })
  const useStore = sel => (sel ? sel(st()) : st())
  useStore.getState = st
  return { useStore }
})

import ContractScreen from './ContractScreen.jsx'
import { loadContract, acceptContract } from '../lib/gym-contract.js'

const contract = { pending: true, version: 2, text: 'Contrato da Alfa. O aluno declara estar apto a treinar e aceita as regras.', gymName: 'Alfa' }
let root, host
const mount = async el => { host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host); await act(async () => root.render(el)) }
const button = re => [...host.querySelectorAll('button')].find(b => re.test(b.textContent))
const click = async b => act(async () => { b.click() })

describe('the contract helpers', () => {
  it('reads a pending contract, and treats a failure as nothing to block on', async () => {
    expect(await loadContract(async () => ({ pending: true, version: 1, text: 'x'.repeat(60) }), 'alfa')).toMatchObject({ pending: true, version: 1 })
    expect(await loadContract(async () => ({ pending: false }), 'alfa')).toEqual({ pending: false })
    expect(await loadContract(async () => { throw new Error('offline') }, 'alfa')).toBe(null)
    expect(await loadContract(async () => ({ pending: true, version: 'x', text: '' }), 'alfa')).toEqual({ pending: false })
  })
  it('accepts, and says when the gym changed the text meanwhile', async () => {
    const calls = []
    expect(await acceptContract(async (...a) => { calls.push(a); return { ok: true } }, 'alfa', 2)).toBe('ok')
    expect(calls[0][0]).toBe('/api/academia/meu-contrato/aceitar?gym=alfa')
    expect(JSON.parse(calls[0][1].body)).toEqual({ version: 2 })
    expect(await acceptContract(async () => { throw Object.assign(new Error('x'), { status: 409 }) }, 'alfa', 2)).toBe('stale')
    expect(await acceptContract(async () => { throw new Error('x') }, 'alfa', 2)).toBe('error')
  })
})

describe('ContractScreen', () => {
  beforeEach(() => { m.api = vi.fn(async () => ({ ok: true })); m.signOut = vi.fn() })
  afterEach(() => { act(() => root.unmount()); host.remove() })

  it('shows the gym and the text, and accepts once agreed', async () => {
    const onAccepted = vi.fn()
    await mount(<ContractScreen contract={contract} slug="alfa" onAccepted={onAccepted} onReplaced={() => {}} />)
    expect(host.textContent).toContain('Contrato de Alfa')
    expect(host.textContent).toContain('apto a treinar')
    const accept = button(/Li e aceito/)
    expect(accept.disabled).toBe(true)
    await click(host.querySelector('[role="checkbox"]'))
    expect(accept.disabled).toBe(false)
    await click(accept)
    expect(m.api).toHaveBeenCalledWith('/api/academia/meu-contrato/aceitar?gym=alfa', expect.objectContaining({ method: 'POST' }))
    expect(onAccepted).toHaveBeenCalled()
  })

  it('shows the new version when the gym changed the contract meanwhile', async () => {
    const fresh = { ...contract, version: 3, text: contract.text + ' Novo.' }
    m.api = vi.fn(async path => {
      if (path.includes('aceitar')) throw Object.assign(new Error('stale'), { status: 409 })
      return fresh
    })
    const onReplaced = vi.fn()
    await mount(<ContractScreen contract={contract} slug="alfa" onAccepted={() => {}} onReplaced={onReplaced} />)
    await click(host.querySelector('[role="checkbox"]'))
    await click(button(/Li e aceito/))
    expect(onReplaced).toHaveBeenCalledWith(expect.objectContaining({ version: 3 }))
    expect(host.textContent).toContain('atualizar o contrato')
  })

  it('lets the student refuse and sign out', async () => {
    await mount(<ContractScreen contract={contract} slug="alfa" onAccepted={() => {}} onReplaced={() => {}} />)
    await click(button(/Não aceito/))
    expect(m.signOut).toHaveBeenCalled()
  })
})
