import { describe, expect, it } from 'vitest'
import { maskProfanity } from './profanity'

describe('maskProfanity', () => {
  it('masks whole words, keeps accents and case of the rest', () => {
    expect(maskProfanity('vai tomar no cu, otário!')).toBe('vai tomar no **, ******!')
    expect(maskProfanity('Porra mano')).toBe('***** mano')
    expect(maskProfanity('seu FDP')).toBe('seu ***')
  })
  it('keeps words that only contain a bad word', () => {
    expect(maskProfanity('cuidado com a curva')).toBe('cuidado com a curva')
    expect(maskProfanity('shitake ok')).toBe('shitake ok')
  })
})
