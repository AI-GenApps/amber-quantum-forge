export function addScore(currentScore: number, earnedPoints: number): number {
  const points = earnedPoints > 0 ? earnedPoints : 0;
  return currentScore + points;
}
