export type PollDefinition = { question: string; options: string[]; multiple: boolean; closesAt: number };

export function parsePoll(value: unknown): PollDefinition | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const poll = value as Record<string, unknown>;
  if (typeof poll.question !== "string" || !poll.question.trim() || poll.question.length > 300 ||
    !Array.isArray(poll.options) || poll.options.length < 2 || poll.options.length > 4 ||
    !poll.options.every((option) => typeof option === "string" && option.trim() && option.length <= 100) ||
    typeof poll.multiple !== "boolean" || typeof poll.closesAt !== "number" || !Number.isSafeInteger(poll.closesAt)) return null;
  return { question: poll.question.trim(), options: poll.options.map((option: string) => option.trim()), multiple: poll.multiple, closesAt: poll.closesAt };
}

export function validChoices(value: unknown, poll: PollDefinition): value is number[] {
  return Array.isArray(value) && value.length > 0 && value.length <= poll.options.length &&
    (poll.multiple || value.length === 1) && new Set(value).size === value.length &&
    value.every((index) => Number.isInteger(index) && index >= 0 && index < poll.options.length);
}

export function pollResults(poll: PollDefinition, ballots: { userId: string; choices: unknown }[], viewerId?: string) {
  const valid = ballots.filter((ballot) => validChoices(ballot.choices, poll));
  const counts = poll.options.map((_, index) => valid.filter((ballot) => (ballot.choices as number[]).includes(index)).length);
  const own = valid.find((ballot) => ballot.userId === viewerId);
  const showResults = Boolean(own) || poll.closesAt <= Date.now();
  return { ...poll, votes: showResults ? counts : counts.map(() => 0), voted: own ? own.choices as number[] : [], voters: valid.length };
}
