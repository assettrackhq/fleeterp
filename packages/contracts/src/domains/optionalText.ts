import { z } from 'zod';

/**
 * Empty inputs come back from a form as '', not as null. Storing both means two
 * ways to say "not set", so the boundary normalises them to one.
 */
export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((value) =>
      value === null || value === undefined || value === '' ? null : value,
    );
