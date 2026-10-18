# Soccer Lineup Builder

An offline-first Android app for building youth soccer rosters and match lineups.

## Run & Operate

- `pnpm --filter @workspace/soccer-lineup run dev` — run the Expo app
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- Roster and lineup data are stored locally with AsyncStorage. The core app needs no backend or internet connection.

## Stack

- Expo SDK 57, React Native, Expo Router, TypeScript
- Local persistence: AsyncStorage
- Shared app state: React context

## Where things live

- `artifacts/soccer-lineup/app/(tabs)/index.tsx` — formation picker and lineup board
- `artifacts/soccer-lineup/app/(tabs)/roster.tsx` — local roster, search, and player list
- `artifacts/soccer-lineup/data/squad.ts` — positions, ratings, formations, and auto-fill scoring
- `artifacts/soccer-lineup/store/SquadContext.tsx` — local persistence and shared squad state
- `artifacts/soccer-lineup/components/PlayerEditor.tsx` — player details, positions, and ratings

## Architecture decisions

- Attribute scores use a 1–99 scale; “unsure” remains unscored and is excluded from averages.
- Auto-fill prioritizes coach-approved positions and player preferences, then uses position-weighted ratings.

## Product

- Create rosters, track goalkeeper eligibility, position preferences, coach-approved positions, and player attributes.
- Build manual or auto-filled elevens in common 11-a-side formations.

## User preferences

- Keep roster, player ratings, formations, and lineup data usable offline.

## Gotchas

- Only players marked as goalkeepers can fill the goalkeeper slot.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
- Use `docs/ui-pattern-guide.md` for the named UI patterns, stable references, and rules for keeping new screens consistent
