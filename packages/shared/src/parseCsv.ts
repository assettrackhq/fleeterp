/** RFC 4180 rows with quoted cells, doubled quotes and either line ending. */
export const parseCsv = (text: string): string[][] => {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let isQuoted = false;

  const finishCell = () => {
    row.push(cell);
    cell = '';
  };
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];

    if (isQuoted) {
      if (character === '"') {
        if (text[index + 1] === '"') {
          cell += '"';
          index += 1;
        } else {
          isQuoted = false;
        }
      } else {
        cell += character;
      }
      continue;
    }

    if (character === '"') {
      isQuoted = true;
    } else if (character === ',') {
      finishCell();
    } else if (character === '\n') {
      finishCell();
      rows.push(row);
      row = [];
      cell = '';
      cell = '';
    } else if (character !== '\r') {
      cell += character;
    }
  }

  if (cell !== '' || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  return rows.filter((entry) => entry.some((value) => value !== ''));
};
