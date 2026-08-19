/** Visual identity for each service: monogram tile tint + glyph. */
export const SERVICE_META: Record<string, { tint: string; glyph: string }> = {
  youtube: { tint: '#E8362D', glyph: 'Y' },
  canva: { tint: '#00C4CC', glyph: 'C' },
  adobe: { tint: '#EB1000', glyph: 'A' },
  chatgpt: { tint: '#10A37F', glyph: 'G' },
  microsoft365: { tint: '#D83B01', glyph: 'M' },
  linkedin: { tint: '#0A66C2', glyph: 'in' },
  duolingo: { tint: '#58CC02', glyph: 'D' },
}

export function serviceMeta(key: string): { tint: string; glyph: string } {
  return SERVICE_META[key] ?? { tint: '#71717A', glyph: '•' }
}
