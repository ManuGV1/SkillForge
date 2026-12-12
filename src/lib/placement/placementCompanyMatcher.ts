import { SUPPORTED_RESEARCH_COMPANIES } from "./placementCompanyConfigs";
import { PlacementQuestion } from "./placementTypes";

const EXTRA_COMPANY_ALIASES: Array<{ canonical: string; aliases: string[] }> = [
  { canonical: "Amazon", aliases: ["amazon", "amzn", "amazon wow", "amazon sde"] },
  { canonical: "Microsoft", aliases: ["microsoft", "msft"] },
  { canonical: "Accenture", aliases: ["accenture", "acn", "accenture ase", "accenture fse"] },
  { canonical: "Wipro", aliases: ["wipro", "wipro nlth", "wipro elite", "wipro turbo"] },
];

/**
 * Resolves a company filter string (canonical name, logo code, slug, or alias)
 * into a normalized list of matching terms for that company.
 */
export function resolveCompanyMatchTerms(companyFilter: string): string[] {
  const q = companyFilter.trim().toLowerCase();
  if (!q || q === "all") return [];

  // 1. Check the 13 supported research companies
  const researchMatch = SUPPORTED_RESEARCH_COMPANIES.find(
    (c) =>
      c.id.toLowerCase() === q ||
      c.name.toLowerCase() === q ||
      c.aliases.some((a) => a.toLowerCase() === q)
  );
  if (researchMatch) {
    return Array.from(
      new Set([
        researchMatch.name.toLowerCase(),
        researchMatch.id.toLowerCase(),
        ...researchMatch.aliases.map((a) => a.toLowerCase()),
      ])
    );
  }

  // 2. Check extra tracks (Amazon, Microsoft, Accenture, Wipro)
  const extraMatch = EXTRA_COMPANY_ALIASES.find(
    (c) =>
      c.canonical.toLowerCase() === q ||
      c.aliases.some((a) => a.toLowerCase() === q)
  );
  if (extraMatch) {
    return Array.from(
      new Set([extraMatch.canonical.toLowerCase(), ...extraMatch.aliases])
    );
  }

  return [q];
}

/**
 * Checks whether a question's `companies` array matches the selected company filter.
 * Uses exact, prefix-word, and safe substring (>= 4 chars) matching so short codes
 * like "cts" or "acn" never falsely match unrelated words.
 */
export function matchesCompanyFilter(
  questionCompanies: string[] | undefined,
  companyFilter: string
): boolean {
  if (!companyFilter || companyFilter === "all") return true;
  if (!Array.isArray(questionCompanies) || questionCompanies.length === 0) {
    return false;
  }

  const terms = resolveCompanyMatchTerms(companyFilter);
  if (terms.length === 0) return true;

  return questionCompanies.some((rawTag) => {
    const tag = rawTag.trim().toLowerCase();
    if (!tag) return false;

    return terms.some((term) => {
      if (tag === term) return true;
      if (tag.startsWith(`${term} `) || tag.startsWith(`${term}-`) || tag.startsWith(`${term}/`)) {
        return true;
      }
      if (term.length >= 4 && tag.includes(term)) {
        return true;
      }
      return false;
    });
  });
}

/**
 * Ensures only active, admin-approved questions are visible to students.
 */
export function isApprovedActiveQuestion(q: PlacementQuestion): boolean {
  return q.isApproved !== false && q.isActive !== false;
}
