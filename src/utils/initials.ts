// Iniciais para avatar: "Maria da Silva" → "MS", "lucas@email.com" → "L".
// Ignora palavras curtas como "da" e "de"; texto vazio vira "?".
export function initials(text: string, maxLetters = 2): string {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const meaningfulWords = words.filter((word) => word.length > 2);
  const chosen = (meaningfulWords.length > 0 ? meaningfulWords : words).slice(0, maxLetters);
  const letters = chosen.map((word) => word.charAt(0).toLocaleUpperCase('pt-BR')).join('');
  return letters || '?';
}
