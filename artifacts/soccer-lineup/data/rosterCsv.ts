import {
  CATEGORY_LABELS,
  POSITION_OPTIONS,
  RATING_ATTRIBUTES,
  createPlayer,
  type AttributeKey,
  type Player,
  type PositionCode,
  type RatingCategory,
} from '@/data/squad';

interface CsvColumn {
  header: string;
  field?: 'id' | 'identityId' | 'firstName' | 'lastName' | 'nickname' | 'jerseyNumber'
    | 'leftFoot' | 'rightFoot' | 'yearsExperience' | 'goalkeeper'
    | 'preferredPositions' | 'coachPositions' | 'primaryPosition';
  rating?: AttributeKey;
}

const PLAYER_COLUMNS: CsvColumn[] = [
  { header: 'ID', field: 'id' },
  { header: 'Identity ID', field: 'identityId' },
  { header: 'First Name', field: 'firstName' },
  { header: 'Last Name', field: 'lastName' },
  { header: 'Nickname', field: 'nickname' },
  { header: 'Jersey Number', field: 'jerseyNumber' },
  { header: 'Years Experience', field: 'yearsExperience' },
  { header: 'Left Foot', field: 'leftFoot' },
  { header: 'Right Foot', field: 'rightFoot' },
  { header: 'Goalkeeper Eligible', field: 'goalkeeper' },
  { header: 'Player Preferred Positions', field: 'preferredPositions' },
  { header: 'Coach Approved Positions', field: 'coachPositions' },
  { header: 'Primary Position', field: 'primaryPosition' },
];

const RATING_COLUMNS: CsvColumn[] = (
  Object.keys(RATING_ATTRIBUTES) as RatingCategory[]
).flatMap((category) =>
  RATING_ATTRIBUTES[category].map(({ key, label }) => ({
    header: `${CATEGORY_LABELS[category]}: ${label}`,
    rating: key,
  })),
);

const CSV_COLUMNS = [...PLAYER_COLUMNS, ...RATING_COLUMNS];
export const ROSTER_CSV_HEADERS = CSV_COLUMNS.map(({ header }) => header);
const VALID_POSITIONS = new Set(POSITION_OPTIONS.map(({ code }) => code));

function escapeCell(value: string): string {
  const safeValue = /^[\u0000-\u0020\uFEFF]*[=+\-@]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safeValue)
    ? `"${safeValue.replaceAll('"', '""')}"`
    : safeValue;
}

export function exportRosterCsv(players: Player[]): string {
  const rows = players.map((player) =>
    CSV_COLUMNS.map(({ field, rating }) => {
      if (field === 'preferredPositions' || field === 'coachPositions') {
        return escapeCell(player[field].join('|'));
      }
      if (field === 'goalkeeper' || field === 'leftFoot' || field === 'rightFoot') {
        return player[field] ? 'true' : 'false';
      }
      if (field) return escapeCell(String(player[field] ?? ''));
      if (rating) return player.ratings[rating] === null ? 'unsure' : String(player.ratings[rating]);
      return '';
    }).join(','),
  );
  return `\uFEFF${ROSTER_CSV_HEADERS.map(escapeCell).join(',')}\r\n${rows.join('\r\n')}\r\n`;
}

function parseRecords(csv: string): string[][] {
  if (csv.length > 5 * 1024 * 1024) {
    throw new Error('The roster CSV is too large (maximum 5 MB).');
  }
  const input = csv.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let index = 0; index < input.length; index += 1) {
    const character = input[index];
    if (inQuotes) {
      if (character === '"') {
        if (input[index + 1] === '"') {
          cell += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += character;
      }
      if (cell.length > 2000) throw new Error('The CSV contains a cell that is too long.');
      continue;
    }
    if (character === '"') {
      if (cell.length) throw new Error('The CSV has a quote in an unquoted value.');
      inQuotes = true;
    } else if (character === ',') {
      row.push(cell);
      cell = '';
    } else if (character === '\n' || character === '\r') {
      row.push(cell);
      cell = '';
      if (row.some((value) => value.trim() !== '')) {
        if (row.length > 250) throw new Error('The roster CSV contains too many columns.');
        rows.push(row);
        if (rows.length > 1001) {
          throw new Error('The roster CSV contains too many rows (maximum 1,000 players).');
        }
      }
      row = [];
      if (character === '\r' && input[index + 1] === '\n') index += 1;
    } else {
      cell += character;
    }
    if (cell.length > 2000) throw new Error('The CSV contains a cell that is too long.');
  }
  if (inQuotes) throw new Error('The CSV ends inside a quoted value.');
  row.push(cell);
  if (row.some((value) => value.trim() !== '')) {
    if (row.length > 250) throw new Error('The roster CSV contains too many columns.');
    rows.push(row);
  }
  if (rows.length > 1001) {
    throw new Error('The roster CSV contains too many rows (maximum 1,000 players).');
  }
  return rows;
}

function normalizeHeader(value: string): string {
  return value.replace(/^\uFEFF/, '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function normalizePosition(value: string, rowNumber: number): PositionCode[] {
  if (!value.trim()) return [];
  const positions = value
    .split(/[|;]/)
    .map((position) => position.trim().toUpperCase())
    .filter(Boolean);
  for (const position of positions) {
    if (!VALID_POSITIONS.has(position as PositionCode)) {
      throw new Error(`Row ${rowNumber} has an unknown position: ${position}.`);
    }
  }
  return [...new Set(positions)] as PositionCode[];
}

function parseBoolean(value: string, rowNumber: number, fieldName: string): boolean {
  const normalized = value.trim().toLowerCase();
  if (['true', 'yes', 'y', '1'].includes(normalized)) return true;
  if (['false', 'no', 'n', '0', ''].includes(normalized)) return false;
  throw new Error(`Row ${rowNumber} must use true or false for ${fieldName}.`);
}

function parseExperience(value: string, rowNumber: number): number | null {
  const normalized = value.trim();
  if (!normalized) return null;
  const years = Number(normalized);
  if (!Number.isInteger(years) || years < 0 || years > 99) {
    throw new Error(`Row ${rowNumber} has invalid experience. Use a whole number from 0 to 99.`);
  }
  return years;
}

function parseRating(value: string, header: string, rowNumber: number): number | null {
  const normalized = value.trim().toLowerCase();
  if (!normalized || ['unsure', 'unknown', '?', '—', '-'].includes(normalized)) return null;
  const score = Number(normalized);
  if (!Number.isInteger(score) || score < 1 || score > 99) {
    throw new Error(`Row ${rowNumber} has an invalid rating for “${header}”. Use 1–99 or unsure.`);
  }
  return score;
}

export function parseRosterCsv(csv: string): Player[] {
  const records = parseRecords(csv);
  if (records.length < 2) throw new Error('The CSV has headers but no player rows.');

  const headers = records[0].map(normalizeHeader);
  if (headers.some((header) => !header)) throw new Error('The CSV contains an empty column header.');
  const duplicateHeaders = headers.find((header, index) => headers.indexOf(header) !== index);
  if (duplicateHeaders) throw new Error(`The CSV repeats the “${records[0][headers.indexOf(duplicateHeaders)]}” header.`);
  const headerIndexes = new Map(headers.map((header, index) => [header, index]));
  const fieldAliases: Record<NonNullable<CsvColumn['field']>, string[]> = {
    id: ['id', 'playerid'],
    identityId: ['identityid', 'playeridentityid', 'linkedplayerid'],
    firstName: ['firstname', 'first'],
    lastName: ['lastname', 'last', 'surname'],
    nickname: ['nickname', 'nameused'],
    jerseyNumber: ['jerseynumber', 'jersey', 'number', 'shirtnumber'],
    yearsExperience: ['yearsexperience', 'experience', 'experienceyears'],
    leftFoot: ['leftfoot', 'leftfooted', 'preferredleftfoot'],
    rightFoot: ['rightfoot', 'rightfooted', 'preferredrightfoot'],
    goalkeeper: ['goalkeepereligible', 'goalkeeper', 'isgoalkeeper', 'gkeligible'],
    preferredPositions: ['playerpreferredpositions', 'preferredpositions', 'playerpositions'],
    coachPositions: ['coachapprovedpositions', 'coachpositions', 'approvedpositions'],
    primaryPosition: ['primaryposition', 'mainposition'],
  };
  const fieldIndexes = new Map<NonNullable<CsvColumn['field']>, number>();
  for (const [field, aliases] of Object.entries(fieldAliases) as [
    NonNullable<CsvColumn['field']>,
    string[],
  ][]) {
    const index = aliases.map((alias) => headerIndexes.get(alias)).find((candidate) => candidate !== undefined);
    if (index !== undefined) fieldIndexes.set(field, index);
  }
  if (!fieldIndexes.has('firstName')) {
    throw new Error('The CSV needs a “First Name” column. Export a roster first to get the full header template.');
  }

  const ratingIndexes = new Map<AttributeKey, number>();
  const normalizedRatingHeaders = new Map<string, AttributeKey>();
  for (const category of Object.keys(RATING_ATTRIBUTES) as RatingCategory[]) {
    for (const { key, label } of RATING_ATTRIBUTES[category]) {
      normalizedRatingHeaders.set(normalizeHeader(key), key);
      normalizedRatingHeaders.set(normalizeHeader(label), key);
      normalizedRatingHeaders.set(
        normalizeHeader(`${CATEGORY_LABELS[category]} ${label}`),
        key,
      );
    }
  }
  headers.forEach((header, index) => {
    const key = normalizedRatingHeaders.get(header);
    if (key) ratingIndexes.set(key, index);
  });

  const readField = (record: string[], field: NonNullable<CsvColumn['field']>) => {
    const index = fieldIndexes.get(field);
    return index === undefined ? '' : (record[index] ?? '').trim();
  };
  const ids = new Set<string>();
  const jerseyNumbers = new Set<string>();

  return records.slice(1).map((record, index) => {
    const rowNumber = index + 2;
    const player = createPlayer(readField(record, 'id') || undefined);
    player.identityId = readField(record, 'identityId') || player.id;
    player.firstName = readField(record, 'firstName');
    player.lastName = readField(record, 'lastName');
    player.nickname = readField(record, 'nickname');
    player.jerseyNumber = readField(record, 'jerseyNumber');
    player.yearsExperience = parseExperience(readField(record, 'yearsExperience'), rowNumber);
    player.leftFoot = parseBoolean(readField(record, 'leftFoot'), rowNumber, 'left foot');
    player.rightFoot = parseBoolean(readField(record, 'rightFoot'), rowNumber, 'right foot');
    player.goalkeeper = parseBoolean(readField(record, 'goalkeeper'), rowNumber, 'goalkeeper eligibility');
    const primaryPositions = normalizePosition(readField(record, 'primaryPosition'), rowNumber);
    if (primaryPositions.length > 1) throw new Error(`Row ${rowNumber} must have only one primary position.`);
    player.primaryPosition = primaryPositions[0] ?? null;
    if (player.primaryPosition === 'GK') player.goalkeeper = true;
    player.preferredPositions = normalizePosition(
      readField(record, 'preferredPositions'),
      rowNumber,
    );
    player.coachPositions = normalizePosition(
      readField(record, 'coachPositions'),
      rowNumber,
    );

    if (!player.firstName) throw new Error(`Row ${rowNumber} is missing a first name.`);
    if (player.jerseyNumber && !/^\d{1,2}$/.test(player.jerseyNumber)) {
      throw new Error(`Row ${rowNumber} has an invalid jersey number. Use 0–99.`);
    }
    if (ids.has(player.id)) throw new Error(`Row ${rowNumber} repeats a player ID.`);
    ids.add(player.id);
    if (player.jerseyNumber && jerseyNumbers.has(player.jerseyNumber)) {
      throw new Error(`Jersey number ${player.jerseyNumber} is used more than once in the CSV.`);
    }
    if (player.jerseyNumber) jerseyNumbers.add(player.jerseyNumber);

    for (const [key, columnIndex] of ratingIndexes) {
      player.ratings[key] = parseRating(
        record[columnIndex] ?? '',
        records[0][columnIndex],
        rowNumber,
      );
    }
    return player;
  });
}