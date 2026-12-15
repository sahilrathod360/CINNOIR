const plotTopics = [
  {
    label: "revenge story",
    query: /\b(revenge|vengeance|vendetta)\b/i,
    synopsis: /\b(revenge|vengeance|vendetta|aveng(?:e|es|ing)|retaliat(?:e|es|ion))\b/i,
  },
  {
    label: "wrongful conviction",
    query: /\b(wrongful(?:ly)? (?:convict(?:ed|ion)|imprison(?:ed|ment))|falsely accused)\b/i,
    synopsis: /\b(wrongful(?:ly)? (?:convict(?:ed|ion)|imprison(?:ed|ment))|falsely accused|framed for|crime (?:he|she|they) didn['’]t commit)\b/i,
  },
  {
    label: "criminal investigation",
    query: /\b(detectives?|sleuths?|police procedurals?|murder investigations?)\b/i,
    synopsis: /\b(detectives?|sleuths?|homicide (?:unit|squad)|investigat(?:es?|ed|ing|ions?) (?:a |the )?(?:murder|killings?|crime|case))\b/i,
  },
  {
    label: "courtroom drama",
    query: /\b(courtrooms?|legal dramas?|court trials?)\b/i,
    synopsis: /\b(courtrooms?|court cases?|defen[cs]e (?:lawyers?|attorneys?)|prosecutors?|stands? trial|on trial)\b/i,
  },
  {
    label: "heist",
    query: /\b(heists?|bank robber(?:y|ies))\b/i,
    synopsis: /\b(heists?|bank robber(?:y|ies)|robs? (?:a |the )?bank)\b/i,
  },
  {
    label: "supernatural horror",
    query: /\b(supernatural(?: horror)?|ghosts?|haunt(?:ed|ings?)|demons?|demonic|occult|zombies?|vampires?|paranormal)\b/i,
    synopsis: /\b(supernatural|ghosts?|haunt(?:ed|ing|s)?|demons?|demonic|occult|possession|possessed|poltergeist|paranormal|zombies?|vampires?|curse[sd]?|witchcraft|spirit world)\b/i,
  },
  {
    label: "time travel or time loop",
    query: /\b(time[- ]travel|time[- ]loop|timeloop)\b/i,
    synopsis: /\b(time[- ]travel|time[- ]loop|travels? back in time|relives? the same day|temporal)\b/i,
  },
  {
    label: "survival story",
    query: /\b(survival|stranded|shipwrecked)\b/i,
    synopsis: /\b(surviv(?:e|es|ing|al)|stranded|marooned|trapped in|fight to stay alive)\b/i,
  },
  {
    label: "serial killer manhunt",
    query: /\b(serial killers?|manhunt)\b/i,
    synopsis: /\b(serial killers?|manhunt|hunt(?:s|ing)? down a killer|string of murders)\b/i,
  },
  {
    label: "psychological mind game",
    query: /\b(mind[- ]bending|unreliable narrator|memory loss|amnesia|gaslight(?:ing)?)\b/i,
    synopsis: /\b(amnesia|memory loss|loses? his memory|loses? her memory|hallucinations?|paranoia|sanity|psychiatr(?:ist|ic)|mind games?)\b/i,
  },
  {
    label: "conspiracy or espionage",
    query: /\b(conspirac(?:y|ies)|espionage|cover[- ]?up)\b/i,
    synopsis: /\b(conspirac(?:y|ies)|espionage|cover[- ]?up|whistleblower|double agent|cia|intelligence agency)\b/i,
  },
];

// null rejects a candidate. An empty string means no positive plot request.
export function compilePlotFilter(request: string) {
  // Only interpret connectors between recognized topics. An "or" between
  // languages elsewhere in the request must not relax the plot constraints.
  const mentions = plotTopics
    .flatMap((topic) => {
      const match = topic.query.exec(request);
      return match ? [{ topic, start: match.index, end: match.index + match[0].length }] : [];
    })
    .sort((a, b) => a.start - b.start);
  const required: (typeof plotTopics)[] = [];
  const excluded: typeof plotTopics = [];
  let negative = false;
  for (const [index, mention] of mentions.entries()) {
    const between = request.slice(mentions[index - 1]?.end ?? 0, mention.start);
    const alternative = /\bor\b/i.test(between);
    negative =
      /\b(no|without|avoid|exclude|excluding|not|except)\b(?!\s+only\b)/i.test(between) ||
      (negative && /^(?:\s|,|and|or)+$/i.test(between));
    if (negative) excluded.push(mention.topic);
    else if (alternative && required.length) required[required.length - 1].push(mention.topic);
    else required.push([mention.topic]);
  }
  return (synopsis?: string): string | null => {
    const summary = synopsis?.trim() ?? "";
    if (mentions.length && (!summary || /^No (?:official )?synopsis\b/i.test(summary))) return null;
    if (excluded.some((topic) => topic.synopsis.test(summary))) return null;
    const matches = required.map((group) => group.find((topic) => topic.synopsis.test(summary)));
    if (matches.some((match) => !match)) return null;
    return matches.map((match) => match?.label).join(" and ");
  };
}
