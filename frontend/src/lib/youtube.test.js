// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { EXIDX } from './exercises.js'
import { setLang } from './i18n.js'
import { youtubeId, youtubeLinks, youtubeSearchUrl } from './youtube.js'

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

describe('YouTube exercise links', () => {
  it('accepts only known hosts and complete video IDs', () => {
    for (const url of ['https://youtu.be/99QhMQoxmOk', 'youtube.com/watch?v=99QhMQoxmOk', 'https://m.youtube.com/shorts/99QhMQoxmOk', 'https://www.youtube-nocookie.com/embed/99QhMQoxmOk']) {
      expect(youtubeId(url)).toBe('99QhMQoxmOk')
    }
    for (const url of ['https://youtube.com.evil.test/watch?v=99QhMQoxmOk', 'javascript:alert(1)', 'https://user@youtube.com/watch?v=99QhMQoxmOk', 'https://youtube.com:8443/watch?v=99QhMQoxmOk', 'https://youtube.com/playlist?list=99QhMQoxmOk', 'https://youtu.be/x', null]) expect(youtubeId(url)).toBeNull()
  })
  it('extracts and deduplicates video references without treating other links as embeds', () => {
    expect(youtubeLinks('Squat: https://www.youtube.com/watch?v=99QhMQoxmOk; same: https://youtu.be/99QhMQoxmOk\nOther: https://example.org')).toEqual(['https://youtu.be/99QhMQoxmOk'])
  })
})
