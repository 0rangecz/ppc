export const normalizeText = (input: string): string =>
  input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/×/g, 'x')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

export const normalizeHeader = (input: string): string => normalizeText(input).replace(/\s+/g, '_');
