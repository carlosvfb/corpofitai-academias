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

import ContractScreen, { readyToSend } from './ContractScreen.jsx'
import { loadContract, acceptContract, setHealthConsent, applyHealth, rememberedHealth, guardianReady } from '../lib/gym-contract.js'
import { isOn, moduleBuilt } from '../lib/modules.js'

const contract = { pending: true, needsContract: true, needsHealth: false, version: 2, text: 'Contrato da Alfa. O aluno declara estar apto a treinar e aceita as regras.', gymName: 'Alfa' }
let root, host
const mount = async el => { host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host); await act(async () => root.render(el)) }
const button = re => [...host.querySelectorAll('button')].find(b => re.test(b.textContent))
const click = async b => act(async () => { b.click() })
const type = async (el, value) => act(async () => {
  const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype
  Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value)
  el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }))
})

describe('the contract helpers', () => {
  it('reads what is pending, and treats a failure as nothing to block on', async () => {
    expect(await loadContract(async () => ({ pending: true, version: 1, text: 'x'.repeat(60), needsContract: true, needsHealth: true, healthGranted: null }), 'alfa'))
      .toMatchObject({ pending: true, version: 1, needsContract: true, needsHealth: true, student: true })
    expect(await loadContract(async () => ({ pending: true, needsContract: false, needsHealth: true, minor: true, guardianName: 'Maria', healthGranted: null }), 'alfa'))
      .toMatchObject({ pending: true, needsContract: false, needsHealth: true, minor: true, guardianName: 'Maria' })
    expect(await loadContract(async () => ({ pending: false }), 'alfa')).toMatchObject({ pending: false, student: false })
    expect(await loadContract(async () => ({ pending: false, healthGranted: true, minor: false }), 'alfa')).toMatchObject({ pending: false, student: true, healthGranted: true })
    expect(await loadContract(async () => { throw new Error('offline') }, 'alfa')).toBe(null)
    expect((await loadContract(async () => ({ pending: true, version: 'x', text: '' }), 'alfa')).pending).toBe(false)
  })
  it('sends the version, the health choice and the guardian, and says when the gym changed the text', async () => {
    const calls = []
    expect(await acceptContract(async (...a) => { calls.push(a); return { ok: true } }, 'alfa', { version: 2, health: false, guardian: { name: 'Maria', relation: 'mae', confirm: true } })).toBe('ok')
    expect(calls[0][0]).toBe('/api/academia/meu-contrato/aceitar?gym=alfa')
    expect(JSON.parse(calls[0][1].body)).toEqual({ version: 2, health: false, guardian: { name: 'Maria', relation: 'mae', confirm: true } })
    expect(await acceptContract(async () => { throw Object.assign(new Error('x'), { status: 409 }) }, 'alfa', { version: 2 })).toBe('stale')
    expect(await acceptContract(async () => { throw Object.assign(new Error('x'), { status: 400 }) }, 'alfa', { version: 2 })).toBe('invalid')
    expect(await acceptContract(async () => { throw new Error('x') }, 'alfa', { version: 2 })).toBe('error')
    expect(await setHealthConsent(async (...a) => { calls.push(a); return { ok: true } }, 'alfa', { health: true })).toBe('ok')
    expect(calls[1][0]).toBe('/api/academia/meu-consentimento?gym=alfa')
  })
  it('keeps body and health off until the student authorises them', () => {
    applyHealth({ granted: false })
    expect(isOn({}, 'body')).toBe(false)
    expect(isOn({}, 'health')).toBe(false)
    expect(moduleBuilt('body')).toBe(false)
    expect(isOn({}, 'coach')).toBe(true)
    expect(rememberedHealth()).toMatchObject({ granted: false })
    applyHealth({ granted: true })
    expect(isOn({}, 'body')).toBe(true)
    applyHealth(null)
    expect(isOn({}, 'health')).toBe(true)
    expect(rememberedHealth()).toBe(null)
  })
  it('asks for everything before sending', () => {
    const g = { name: 'Maria', relation: 'mae', confirm: true }
    expect(guardianReady(g)).toBe(true)
    expect(guardianReady({ ...g, relation: 'tia' })).toBe(false)
    expect(readyToSend({ contract, readAll: true, agree: true })).toBe(true)
    expect(readyToSend({ contract: { ...contract, needsHealth: true }, readAll: true, agree: true, health: null })).toBe(false)
    expect(readyToSend({ contract: { ...contract, minor: true }, readAll: true, agree: true, guardian: { ...g, confirm: false } })).toBe(false)
  })
})

describe('ContractScreen', () => {
  beforeEach(() => { m.api = vi.fn(async () => ({ ok: true })); m.signOut = vi.fn() })
  afterEach(() => { act(() => root.unmount()); host.remove(); applyHealth(null) })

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

  it('asks the health question apart and switches body data off when refused', async () => {
    const onAccepted = vi.fn()
    await mount(<ContractScreen contract={{ ...contract, needsHealth: true }} slug="alfa" onAccepted={onAccepted} onReplaced={() => {}} />)
    expect(host.textContent).toContain('Dados de saúde')
    await click(host.querySelector('[role="checkbox"]'))
    expect(button(/Li e aceito/).disabled).toBe(true)
    await click(button(/^Não autorizo/))
    await click(button(/Li e aceito/))
    expect(JSON.parse(m.api.mock.calls[0][1].body)).toMatchObject({ version: 2, health: false })
    expect(onAccepted).toHaveBeenCalled()
    expect(isOn({}, 'body')).toBe(false)
  })

  it('for a minor, waits for the guardian and sends who they are', async () => {
    const minor = { pending: true, needsContract: false, needsHealth: true, minor: true, guardianName: 'Maria', gymName: 'Alfa' }
    await mount(<ContractScreen contract={minor} slug="alfa" onAccepted={() => {}} onReplaced={() => {}} />)
    expect(host.textContent).toContain('menor de idade')
    await click(button(/^Autorizo/))
    expect(button(/Continuar/).disabled).toBe(true)
    await type(host.querySelector('input'), 'Maria Souza')
    await type(host.querySelector('select'), 'mae')
    await click(host.querySelector('[role="checkbox"]'))
    expect(button(/Continuar/).disabled).toBe(false)
    await click(button(/Continuar/))
    expect(JSON.parse(m.api.mock.calls[0][1].body)).toEqual(expect.objectContaining({ health: true, guardian: { name: 'Maria Souza', relation: 'mae', confirm: true } }))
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

import { contractParts } from './ContractScreen.jsx'
describe('the contract highlights', () => {
  it('turns text between two pairs of asterisks into bold parts', () => {
    expect(contractParts('Regras. **Multa de 10%.** Fim.')).toEqual([
      { bold: false, text: 'Regras. ' }, { bold: true, text: 'Multa de 10%.' }, { bold: false, text: ' Fim.' }])
    expect(contractParts('sem destaque')).toEqual([{ bold: false, text: 'sem destaque' }])
  })
})
