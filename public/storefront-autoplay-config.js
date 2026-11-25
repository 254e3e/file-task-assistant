export function autoplayConfig(value) {
  const enabled = value?.enabled !== false;
  const seconds = Number(value?.seconds ?? 5);
  return { enabled, seconds: Number.isFinite(seconds) ? Math.min(60, Math.max(1, seconds)) : 5 };
}
export function nextSlidePosition(position, maximum, step) {
  return maximum <= 2 || position >= maximum - 2 ? 0 : Math.min(maximum, position + step);
}