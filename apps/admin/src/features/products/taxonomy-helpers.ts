export const GENDER_OPTIONS = [
  { slug: "women", label: "Women" },
  { slug: "men", label: "Men" },
  { slug: "kids", label: "Kids" },
] as const;

export const OCCASION_OPTIONS = [
  { slug: "marriages", label: "Marriages" },
  { slug: "housewarming", label: "Housewarming" },
  { slug: "festivals", label: "Festivals" },
] as const;

const MANAGED_GENDER_SLUGS = new Set<string>(GENDER_OPTIONS.map((g) => g.slug));
const MANAGED_OCCASION_SLUGS = new Set<string>([
  "marriages",
  "marriage",
  "wedding",
  "weddings",
  "housewarming",
  "festivals",
  "festival",
  "festive",
]);

const GENDER_LABEL_BY_SLUG: Record<string, string> = {
  women: "Women",
  men: "Men",
  kids: "Kids",
};

const OCCASION_LABEL_BY_SLUG: Record<string, string> = {
  marriages: "Marriages",
  housewarming: "Housewarming",
  festivals: "Festivals",
};

/**
 * Merges selected gender & occasion slugs into a product's existing `attributes`
 * object without dropping unrelated attributes (`plating`, `stoneType`, etc.)
 * or non-managed occasion tags (such as `"Daily"` or `"Office"`).
 */
export function buildMergedAttributes(
  existingAttrs: Record<string, unknown> | undefined,
  selectedGenders: readonly string[],
  selectedOccasions: readonly string[]
): Record<string, unknown> {
  const next: Record<string, unknown> = existingAttrs
    ? structuredClone(existingAttrs)
    : {};

  const preservedOccasions: string[] = [];
  if (Array.isArray(next.occasion)) {
    for (const raw of next.occasion) {
      if (typeof raw !== "string") continue;
      const lower = raw.trim().toLowerCase();
      if (!lower) continue;
      if (MANAGED_GENDER_SLUGS.has(lower)) continue;
      if (MANAGED_OCCASION_SLUGS.has(lower)) continue;
      if (!preservedOccasions.includes(raw.trim())) {
        preservedOccasions.push(raw.trim());
      }
    }
  }

  const nextGenders = selectedGenders
    .map((s) => GENDER_LABEL_BY_SLUG[s.toLowerCase()])
    .filter((v): v is string => Boolean(v));

  const nextOccasions = [
    ...preservedOccasions,
    ...selectedOccasions
      .map((s) => OCCASION_LABEL_BY_SLUG[s.toLowerCase()])
      .filter((v): v is string => Boolean(v)),
  ];

  if (nextGenders.length > 0) {
    next.gender = nextGenders;
  } else {
    delete next.gender;
  }

  if (nextOccasions.length > 0) {
    next.occasion = nextOccasions;
  } else {
    delete next.occasion;
  }

  return next;
}
