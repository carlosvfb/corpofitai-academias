// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { EXIDX } from './exercises.js'
import { setLang } from './i18n.js'
import { youtubeSearchUrl } from './youtube.js'

const query = ex => new URL(youtubeSearchUrl(ex)).searchParams.get('search_query')
const BENCH = Object.values(EXIDX).find(e => e.n === 'Barbell Bench Press' || /^barbell bench press$/i.test(e.n))

afterEach(async () => { await setLang('en') })

describe('Watch on YouTube in the app language', () => {
  it('in Portuguese, searches the Portuguese name plus a Portuguese word for good form', async () => {
    await setLang('pt-BR')
    const q = query(BENCH)
    expect(q).toMatch(/ execução correta$/)
    expect(q.toLowerCase()).not.toContain('barbell')
  })
  it('a custom exercise keeps its own name, with the word of the language', async () => {
    await setLang('pt-BR')
    expect(query({ id: 'c', n: 'Meu supino', custom: true })).toBe('Meu supino execução correta')
  })
  it('in English, it stays the English name plus "form"', () => {
    expect(query(BENCH).toLowerCase()).toBe('barbell bench press form')
  })
})
