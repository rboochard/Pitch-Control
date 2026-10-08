export function sortBenchPlayersFirst<T extends { id: string }>(
  players: T[],
  slotIds: readonly string[],
  assignments: Record<string, string | null>,
  compareWithinGroup: (a: T, b: T) => number,
): T[] {
  const assignedPlayerIds = new Set(
    slotIds
      .map((slotId) => assignments[slotId])
      .filter((playerId): playerId is string => typeof playerId === 'string' && playerId.length > 0),
  );

  return [...players].sort((a, b) =>
    Number(assignedPlayerIds.has(a.id)) - Number(assignedPlayerIds.has(b.id)) ||
    compareWithinGroup(a, b),
  );
}
