import type { Professional } from './order';

export function normalizeForSearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
}

// Busca por nome sem acento nem maiúsculas; melhor avaliados primeiro.
export function searchProfessionals(
  professionals: readonly Professional[],
  query: string,
): Professional[] {
  const term = normalizeForSearch(query);
  return professionals
    .filter((professional) => term === '' || normalizeForSearch(professional.name).includes(term))
    .sort((a, b) => b.rating - a.rating || b.reviewsCount - a.reviewsCount);
}
