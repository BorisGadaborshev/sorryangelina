import { describe, expect, it } from 'vitest';
import { textHasProfanity } from '../src/services/ContentModeration';

describe('local profanity fallback', () => {
  it('allows ordinary room names and words that only look similar', () => {
    expect(textHasProfanity('спринт 42')).toBe(false);
    expect(textHasProfanity('Ангелина')).toBe(false);
    expect(textHasProfanity('анализ ретро')).toBe(false);
    expect(textHasProfanity('ананас')).toBe(false);
    expect(textHasProfanity('колебание')).toBe(false);
    expect(textHasProfanity('мандарин')).toBe(false);
  });

  it('blocks a profane token and a word that starts with a banned stem', () => {
    expect(textHasProfanity('ну и блять')).toBe(true);
    expect(textHasProfanity('хуйло')).toBe(true);
  });
});
