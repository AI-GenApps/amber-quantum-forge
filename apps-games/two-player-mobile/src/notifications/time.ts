export const id = 4207;
export function tomorrow(time: string, now = new Date()) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return null;
  const [hour, minute] = [Number(time.slice(0, 2)), Number(time.slice(3))];
  const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, hour, minute);
  return at.getHours() === hour && at.getMinutes() === minute ? at : null;
}
