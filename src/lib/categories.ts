export interface CategoryFilter {
  label: string;
  categories: string[];
}

const standardFilters: CategoryFilter[] = [
  { label: "Cloud & Fichiers", categories: ["Productivité", "Cloud", "Fichiers"] },
  { label: "Médias", categories: ["Médias", "Photos"] },
  { label: "Jeux", categories: ["Jeux"] },
  { label: "Réseau & Sécurité", categories: ["Réseau", "Sécurité"] },
  { label: "Administration", categories: ["Administration", "Web"] },
];

export function getCategoryFilters(availableCategories: Set<string>): CategoryFilter[] {
  const filters = standardFilters
    .map((filter) => ({ ...filter, categories: filter.categories.filter((category) => availableCategories.has(category)) }))
    .filter((filter) => filter.categories.length > 0);
  const grouped = new Set(standardFilters.flatMap((filter) => filter.categories));
  for (const category of availableCategories) {
    if (!grouped.has(category)) filters.push({ label: category, categories: [category] });
  }
  return filters;
}

export function matchesCategoryFilter(selectedLabel: string | null, serviceCategory: string): boolean {
  if (!selectedLabel) return true;
  const filter = standardFilters.find((candidate) => candidate.label === selectedLabel);
  return filter ? filter.categories.includes(serviceCategory) : selectedLabel === serviceCategory;
}
