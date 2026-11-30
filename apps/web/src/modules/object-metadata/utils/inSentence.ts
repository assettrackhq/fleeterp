/**
 * A metadata label as it reads mid-sentence: "New job form", "Search SIM
 * cards…". Lowercasing the whole label would turn an acronym into a word
 * ("sim cards"), so a word written in capitals keeps them.
 */
export const inSentence = (label: string): string =>
  label.replaceAll(/\p{L}+/gu, (word) =>
    word.length > 1 && word === word.toUpperCase() ? word : word.toLowerCase(),
  );
