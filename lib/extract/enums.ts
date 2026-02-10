import { normalizeText } from '../textNormalize';

const wordNumbers: Record<string, string> = {
  jedna: '1', jeden: '1', dve: '2', dva: '2', tri: '3', ctyri: '4', pet: '5'
};

function replaceWordNumbers(text: string): string {
  let out = text;
  for (const [w, n] of Object.entries(wordNumbers)) {
    out = out.replace(new RegExp(`\\b${w}\\b`, 'g'), n);
  }
  return out;
}

export function extractEnum(paramName: string, values: string[], text: string): { value?: string; confidence: number; evidence: string } {
  const normalizedText = replaceWordNumbers(normalizeText(text));
  const matches: string[] = [];
  let evidence = '';

  for (const rawValue of values) {
    const valueNorm = replaceWordNumbers(normalizeText(rawValue));
    const re = new RegExp(`\\b${valueNorm.replace(/[.*+?^${}()|[\\]\\]/g, '\\\\$&')}\\b`, 'i');
    const m = normalizedText.match(re);
    if (m) {
      matches.push(rawValue);
      evidence ||= m[0];
    }
  }

  const p = normalizeText(paramName);
  if (p.includes('zpusob otevirani')) {
    const hasDoor = normalizedText.includes('dvirka');
    const hasDrawer = normalizedText.includes('zasuvky') || normalizedText.includes('zasuvka');
    if (hasDoor && hasDrawer) {
      return { value: 'Dvířka i zásuvky', confidence: 0.95, evidence: 'dvířka + zásuvky' };
    }
  }

  if (matches.length === 0) return { confidence: 0, evidence: '' };
  return {
    value: Array.from(new Set(matches)).join('|'),
    confidence: matches.length > 1 ? 0.95 : 0.5,
    evidence
  };
}
