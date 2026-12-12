export function automaticShipping(country, current) {
  if (!country) return current;
  return ['united arab emirates','uae','ae'].includes(country.trim().toLowerCase()) ? (current === 'international' ? 'delivery' : current) : 'international';
}
