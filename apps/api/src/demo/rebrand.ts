import type { PGlite } from '@electric-sql/pglite';

import { DEMO_ACCOUNT } from './credentials';

/**
 * The seed is the legacy tenant's world — a tracking company in Papua New Guinea, kina,
 * +675 numbers, Digicel — because that is what the business will recognise on
 * cut-over. The public demo is Harbour Telematics, a fictional tracker and
 * vehicle-camera integrator in Warsaw, in US dollars, so the snapshot is
 * rewritten after seeding, in every text and JSON column, numbering patterns
 * included (the next number is derived from the last one with the same prefix,
 * so both move together).
 *
 * ASCII only: printed documents use the PDF standard Helvetica, which has no
 * glyph for "ł" or "ś".
 */

// Longest and most specific first: "Lae, Morobe" is an address, "Morobe" alone
// is a company name.
const PHRASES: [from: string, to: string][] = [
  ['Acme Tracking Ltd', 'Harbour Telematics'],
  ['www.acme-tracking.example', 'www.harbourtelematics.example'],
  ['acme-tracking.example', 'harbourtelematics.example'],
  ['Acme Tracking', 'Harbour Telematics'],
  ['acme-tracking', 'harbourtelematics'],
  ['TP-', 'HT-'],
  ['"currencyCode": "PGK"', '"currencyCode": "USD"'],
  ['RECURRING TRACKING CHARGE', 'RECURRING VEHICLE MONITORING CHARGE'],
  ['MONTHLY TRACKING SUBSCRIPTION', 'MONTHLY VEHICLE MONITORING'],
  ['MONTHLY CAMERA SUBSCRIPTION', 'MONTHLY CAMERA MONITORING'],
  ['ANNUAL TRACKING SUBSCRIPTION', 'ANNUAL VEHICLE MONITORING'],
  // Town, province → city, voivodeship.
  ['Port Moresby, NCD', '00-850 Warsaw, Masovia'],
  ['Lae, Morobe', 'Lodz, Lodzkie'],
  ['Mount Hagen, Western Highlands', 'Krakow, Lesser Poland'],
  ['Madang, Madang', 'Gdansk, Pomerania'],
  ['Kokopo, East New Britain', 'Poznan, Greater Poland'],
  ['Tabubil, Western', 'Wroclaw, Lower Silesia'],
  ['Goroka, Eastern Highlands', 'Lublin, Lublin'],
  ['Wewak, East Sepik', 'Gdynia, Pomerania'],
  ['Port Moresby', 'Warsaw'],
  ['Mount Hagen', 'Krakow'],
  ['Pacific/Port_Moresby', 'Europe/Warsaw'],
  ['en-PG', 'en-US'],
  // Lots and sections are how PNG addresses read; streets are how Warsaw's do.
  ['Section 21, Allotment 7, Waigani Drive', 'ul. Prosta 20'],
  ['Section 24, Allotment 8', 'ul. Marszalkowska 24'],
  ['Allotment 12, Section 40', 'ul. Wolska 40'],
  ['Section 51, Allotment 3', 'Al. Jerozolimskie 51'],
  ['Lot 8, Main Street', 'ul. Grojecka 8'],
  ['Portion 1573', 'ul. Pulawska 157'],
  ['Portion 402', 'ul. Prosta 40'],
  ['Pty Ltd', 'Sp. z o.o.'],
  ['Oktedimine', 'Belchatow Mine'],
  ['Demo Bank PNG', 'Demo Bank Polska'],
  // The tax keeps its 10% (the seeded totals were computed at it) and loses
  // its PNG name; apps/web/demoBuild.ts renames it in the code the same way.
  ['VAT (GST 10%)', 'Tax (10%)'],
  ['VAT (GST)', 'Tax'],
];

// Company name prefixes, which also start the customers' e-mail slugs
// ("ops@morobefisheries…"), so their lower case matches without a right
// word boundary.
const SLUG_WORDS: [from: string, to: string][] = [
  ['Highlands', 'Mazovia'],
  ['Pacific', 'Baltic'],
  ['Momase', 'Vistula'],
  ['Niugini', 'Polonia'],
  ['Ramu', 'Praga'],
  ['Sepik', 'Mokotow'],
  ['Bougainville', 'Ursus'],
  ['Kokoda', 'Bielany'],
  ['Morobe', 'Wilanow'],
];

// Whole words, in Title, lower and UPPER case alike: vehicle plates and batch
// names are upper case.
const WORDS: [from: string, to: string][] = [
  // Towns on their own (asset locations, divisions, plates).
  ['Lae', 'Lodz'],
  ['Madang', 'Gdansk'],
  ['Kokopo', 'Poznan'],
  ['Tabubil', 'Wroclaw'],
  ['Goroka', 'Lublin'],
  ['Wewak', 'Gdynia'],
  ['POM', 'WAW'],
  ['NCD', 'Masovia'],
  ['PNG', 'Poland'],
  ['BSP', 'PKO'],
  // Carriers.
  ['Digicel', 'Orange'],
  ['Vodafone', 'Play'],
  // People.
  ['John', 'Jan'],
  ['Mary', 'Maria'],
  ['Peter', 'Piotr'],
  ['Grace', 'Agnieszka'],
  ['Steven', 'Tomasz'],
  ['Paul', 'Pawel'],
  ['Rachel', 'Katarzyna'],
  ['Michael', 'Michal'],
  ['Esther', 'Ewa'],
  ['Mark', 'Marek'],
  ['Awabu', 'Kowalski'],
  ['Kaupa', 'Nowak'],
  ['Sialis', 'Wisniewski'],
  ['Tovue', 'Wojcik'],
  ['Wari', 'Kaminski'],
  ['Nanau', 'Lewandowski'],
  ['Bogan', 'Zielinski'],
  ['Kiap', 'Szymanski'],
  ['Mendi', 'Wozniak'],
  ['Kila', 'Dabrowski'],
  ['kina', 'US dollars'],
];

// +675 numbers become Warsaw ones of the same length: landlines on 22,
// mobiles on 5xx. The ICCID's country code moves from 675 to 48 as well.
// Prices written into names ("MONTHLY K72") are in kina, K for short.
const PATTERNS: [pattern: string, replacement: string][] = [
  ['\\mGST\\M', 'Tax'],
  ['\\mPGK\\M', 'USD'],
  ['\\mK(\\d)', '$\\1'],
  ['^675(7\\d{7})$', '485\\1'],
  ['^675\\d(\\d{7})$', '4822\\1'],
  ['^8967503', '8948003'],
  ['"89675031"', '"89480031"'],
  ['^89675031$', '89480031'],
];

// What must not survive, whatever table it hides in.
const FORBIDDEN =
  '(assettrack|\\mAsset Track\\M|acme|en-PG|\\mGST\\M|\\mK\\d|\\mTP-|PGK|\\mkina\\M|^675|\\+675|8967503|Moresby|\\mNCD\\M|Morobe|\\mLae\\M|Hagen|Madang|Kokopo|Tabubil|Goroka|Wewak|Sepik|Britain|Highlands|Digicel|Papua|\\mPNG\\M|Niugini|Momase|\\mRamu\\M|Bougainville|Kokoda|Portion|Allotment|Oktedi|\\mPOM\\M|\\mBSP\\M|Awabu|Kaupa|Sialis|Tovue|Pty)';

const variants = (from: string, to: string): [string, string][] =>
  from === from.toUpperCase()
    ? [
        [from, to],
        [from.toLowerCase(), to.toLowerCase()],
      ]
    : [
        [from, to],
        [from.toLowerCase(), to.toLowerCase()],
        [from.toUpperCase(), to.toUpperCase()],
      ];

const TEXT_COLUMNS = `
  select c.table_name, c.column_name, c.data_type
  from information_schema.columns c
  join information_schema.tables t
    on t.table_schema = c.table_schema and t.table_name = c.table_name
  where c.table_schema = 'public'
    and t.table_type = 'BASE TABLE'
    and c.data_type in ('text', 'character varying', 'jsonb', 'json')
    and c.is_generated = 'NEVER'`;

const quote = (identifier: string) => `"${identifier.replaceAll('"', '""')}"`;
const literal = (value: string) => `'${value.replaceAll("'", "''")}'`;
const escapeRegex = (value: string) =>
  value.replaceAll(/[.*+?^${}()|[\]\\]/g, '\\$&');

const rewrite = (column: string): string => {
  let value = `${quote(column)}::text`;

  for (const [from, to] of PHRASES) {
    value = `replace(${value}, ${literal(from)}, ${literal(to)})`;
  }

  const words = [
    ...SLUG_WORDS.flatMap(([word, into]) =>
      variants(word, into).map(([from, to]) => ({
        from,
        to,
        slug: from === from.toLowerCase(),
      })),
    ),
    ...WORDS.flatMap(([word, into]) =>
      variants(word, into).map(([from, to]) => ({ from, to, slug: false })),
    ),
  ];

  for (const { from, to, slug } of words) {
    const pattern = `\\m${escapeRegex(from)}${slug ? '' : '\\M'}`;

    value = `regexp_replace(${value}, ${literal(pattern)}, ${literal(to)}, 'g')`;
  }

  for (const [pattern, replacement] of PATTERNS) {
    value = `regexp_replace(${value}, ${literal(pattern)}, ${literal(replacement)}, 'g')`;
  }

  return value;
};

export const rebrand = async (database: PGlite): Promise<void> => {
  const { rows } = await database.query<{
    table_name: string;
    column_name: string;
    data_type: string;
  }>(TEXT_COLUMNS);

  for (const { table_name: table, column_name: column, data_type } of rows) {
    const cast = data_type.startsWith('json') ? `::${data_type}` : '';

    await database.exec(
      `update ${quote(table)} set ${quote(column)} = (${rewrite(column)})${cast}
       where ${quote(column)} is not null
         and ${quote(column)}::text is distinct from (${rewrite(column)})`,
    );
  }

  // The company block of every printed document, stated rather than derived.
  await database.query(
    `update workspace_profile set
       address = 'ul. Prosta 20', address2 = '00-850 Warsaw, Poland',
       website = $1, contact_no = '+48 22 100 00 00',
       gst_no = 'PL5250000000', cs_email = $2,
       bank_account_name = $3, bank_name = 'Demo Bank Polska',
       bank_branch = 'Warsaw', bank_bsb = null, bank_iban = null,
       bank_swift = null,
       bank_account_number = 'PL00 1000 0000 0000 0000 0000 0000',
       currency_code = 'USD', locale = 'en-US', time_zone = 'Europe/Warsaw',
       tax_name = 'Tax', tax_rate_bps = 1000, is_tax_inclusive = false,
       document_terms = $4`,
    [
      'harbourtelematics.example',
      'accounts@harbourtelematics.example',
      DEMO_ACCOUNT.workspaceName,
      [
        'Installation outside Warsaw is charged for travel and accommodation.',
        'A 50% deposit is due before hardware is ordered or installed.',
        'Hardware carries a 12-month warranty from the date of installation.',
        'Prices are in US dollars and exclude tax at 10%.',
      ].join('\n'),
    ],
  );
  // PNG postcodes are three digits; Polish ones read NN-NNN.
  await database.exec(
    `update customer set zip = lpad(zip, 2, '0') || '-' || lpad(zip, 3, '0')
     where zip ~ '^\\d{3}$'`,
  );
  await database.query(`update "user" set name = $1 where email = $2`, [
    DEMO_ACCOUNT.name,
    DEMO_ACCOUNT.email,
  ]);

  // A demo that still says Acme Tracking or Papua New Guinea anywhere fails the build.
  const leftovers: string[] = [];

  for (const { table_name: table, column_name: column } of rows) {
    const {
      rows: [found],
    } = await database.query<{ count: number; sample: string | null }>(
      `select count(*)::int as count, min(${quote(column)}::text) as sample
       from ${quote(table)} where ${quote(column)}::text ~ $1`,
      [FORBIDDEN],
    );

    if (found !== undefined && found.count > 0) {
      leftovers.push(
        `${table}.${column} (${found.count}, e.g. ${found.sample?.slice(0, 60)})`,
      );
    }
  }

  if (leftovers.length > 0) {
    throw new Error(`The demo still says:\n  ${leftovers.join('\n  ')}`);
  }
};
