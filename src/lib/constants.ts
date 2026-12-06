export const MAX_PLAYERS = 24;

export function getSeasonYear(): number {
  const now = new Date();
  return now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear();
}
