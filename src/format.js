export function formatDate(iso) {
  const d = new Date(`${iso}T12:00:00`);
  const day = d.getDate();
  const suffix = day % 10 === 1 && day !== 11 ? 'st' : day % 10 === 2 && day !== 12 ? 'nd' : day % 10 === 3 && day !== 13 ? 'rd' : 'th';
  const part = (o) => d.toLocaleDateString('en-GB', o);
  return `${part({ weekday: 'long' })}, ${day}${suffix} ${part({ month: 'long' })} ${d.getFullYear()}`;
}
