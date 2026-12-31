// Shared with the page, so this file imports nothing.

const PROPOSAL = /<understanding>([\s\S]*?)<\/understanding>/g;

/** Entries she proposes for the shared understanding file. An unfinished one does not count. */
export const proposalsIn = (answer: string): string[] =>
  [...answer.matchAll(PROPOSAL)].map((match) => match[1]!.trim()).filter(Boolean);

/** Her reply as a person should read it. */
export const withoutMarks = (answer: string): string => answer.replace(/<\/?understanding>/g, '');
