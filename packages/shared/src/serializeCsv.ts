const quote = (value: string): string =>
  /[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;

export const serializeCsv = (rows: string[][]): string =>
  `${rows.map((row) => row.map(quote).join(',')).join('\r\n')}\r\n`;
