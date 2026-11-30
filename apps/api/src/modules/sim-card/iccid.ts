/**
 * Serial and ICCID derivation for a receive batch.
 *
 * The carrier sells a contiguous range: a prefix, a start number and a
 * quantity. Everything else about the batch — the end number, each SIM's serial
 * and each SIM's ICCID — falls out of those three, which is why none of them is
 * typed in. The legacy system derives the same values in the browser
 * (`BatchSimSection`, `BatchMultipleInput`); deriving them on the server is
 * what makes the stock rows match the paperwork.
 */

/**
 * The trailing digit of an ICCID is a Luhn checksum. Verified against both
 * ICCIDs quoted in the audit — `8967503100071522157` and `8967503100071482261`
 * — which is the only part of the derivation the documented samples confirm
 * outright.
 */
export const luhnCheckDigit = (digits: string): string => {
  let sum = 0;

  for (const [index, character] of [...digits].reverse().entries()) {
    const digit = Number(character);
    // Every second digit from the right of the *check digit* position, which is
    // one past the end of the body, so the doubling starts on index 0 here.
    const weighted = index % 2 === 0 ? digit * 2 : digit;

    sum += weighted > 9 ? weighted - 9 : weighted;
  }

  return String((10 - (sum % 10)) % 10);
};

/**
 * The numeric part of a serial, zero-padded to the width it was written with.
 *
 * `1007152215` + 299 is `1007152514`, which is the end number the audited batch
 * shows — the padding matters because a start of `0000012` must not turn into
 * `13` on the second card.
 */
const serialAt = (startNumber: string, offset: number): string => {
  const start = Number.parseInt(startNumber, 10);

  if (Number.isNaN(start)) {
    throw new Error(`Batch start number "${startNumber}" is not a number`);
  }

  return String(start + offset).padStart(startNumber.length, '0');
};

export type BatchRange = {
  prefix: string;
  startNumber: string;
  quantity: number;
  iccidPrefix: string;
};

export type BatchSim = {
  sequence: number;
  serialNumber: string;
  iccid: string;
};

/** The last serial in the range — what the carrier's delivery note quotes. */
export const batchEndNumber = ({
  prefix,
  startNumber,
  quantity,
}: Pick<BatchRange, 'prefix' | 'startNumber' | 'quantity'>): string =>
  `${prefix}${serialAt(startNumber, Math.max(quantity, 1) - 1)}`;

/**
 * One row per SIM in the range.
 *
 * note: the audit states the ICCID as the carrier prefix, the serial and a
 * check digit, and its two sample ICCIDs agree with that shape and with the
 * checksum but not digit-for-digit with the sample serial. The
 * prefix is therefore a column on the batch rather than a constant here: if the
 * range turns out to be written differently, it is data to correct, not code.
 */
export const expandBatch = ({
  prefix,
  startNumber,
  quantity,
  iccidPrefix,
}: BatchRange): BatchSim[] =>
  Array.from({ length: quantity }, (_unused, offset) => {
    const serial = serialAt(startNumber, offset);
    const body = `${iccidPrefix}${serial}`;

    return {
      sequence: offset + 1,
      serialNumber: `${prefix}${serial}`,
      iccid: `${body}${luhnCheckDigit(body)}`,
    };
  });
