// src/utils/parseId.ts
export function parseId(raw: string | string[] | undefined): number | null {
  if (raw === undefined || raw === null) return null;
 
  // useLocalSearchParams peut retourner string[] dans certains cas
  const str = Array.isArray(raw) ? raw[0] : raw;
 
  // Cas invalides
  if (!str || str.trim() === '' || str === 'undefined' || str === 'null') {
    return null;
  }
 
  const n = parseInt(str, 10);
 
  // NaN ou id négatif/zéro invalide
  if (isNaN(n) || n <= 0) return null;
 
  return n;
}