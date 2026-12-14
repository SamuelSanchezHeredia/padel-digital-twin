export type CourtPosition = [number, number, number];

const singlesFormation: CourtPosition[] = [
  [-6.1, 0.04, -3.05],
  [6.1, 0.04, 3.05],
];

const doublesFormation: CourtPosition[] = [
  [-6.2, 0.04, -3.15],
  [-8, 0.04, 2.8],
  [6.2, 0.04, 3.15],
  [8, 0.04, -2.8],
];

export function getPlayerPositions(playersCount: number): CourtPosition[] {
  // The net divides the court along X, so singles opponents occupy opposite X and Z lanes.
  if (playersCount === 2) return singlesFormation;
  if (playersCount === 4) return doublesFormation;
  return [];
}
