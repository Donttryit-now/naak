import { ProductCardGrid } from "../../catalogue";
import type { BestSellerProductViewModel } from "../../catalogue";
import { getAllCatalogueProducts } from "../../catalogue/server";
import Link from "next/link";

interface SearchResultsSectionProps {
  query: string;
}

export async function SearchResultsSection({
  query,
}: SearchResultsSectionProps) {
  const allProducts: BestSellerProductViewModel[] =
    await getAllCatalogueProducts();
  const normalized = query.trim().toLowerCase();

  const filtered = normalized
    ? allProducts.filter((product) => {
        const haystack =
          `${product.name} ${product.slug} ${(product.categories ?? []).join(" ")} ${(product.tags ?? []).join(" ")}`.toLowerCase();
        return haystack.includes(normalized);
      })
    : allProducts;

  return (
    <section
      style={{
        maxWidth: "var(--bestsellers-max-width, 1520.8px)",
        marginInline: "auto",
        padding: "40px 48px 64px",
        fontFamily: "var(--font-family-sans)",
      }}
      aria-labelledby="search-results-heading"
    >
      <div style={{ marginBottom: 28 }}>
        <h1
          id="search-results-heading"
          style={{
            margin: "0 0 8px",
            fontSize: 36,
            fontWeight: 400,
            color: "var(--color-text-primary)",
          }}
        >
          {normalized ? `Search results for "${query.trim()}"` : "Search Catalogue"}
        </h1>
        <p style={{ margin: 0, fontSize: 14, color: "var(--color-text-muted)" }}>
          {filtered.length} {filtered.length === 1 ? "piece" : "pieces"} found
        </p>
      </div>

      {filtered.length > 0 ? (
        <ProductCardGrid products={filtered} />
      ) : (
        <div
          style={{
            padding: "56px 24px",
            textAlign: "center",
            border: "1px solid var(--color-border-subtle)",
          }}
        >
          <p style={{ margin: "0 0 16px", fontSize: 16 }}>
            No pieces matched your search.
          </p>
          <Link
            href="/collections/all"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              height: 44,
              padding: "0 24px",
              border: "1px solid var(--color-text-primary)",
              color: "var(--color-text-primary)",
              textDecoration: "none",
              fontSize: 14,
            }}
          >
            Browse All Jewellery
          </Link>
        </div>
      )}
    </section>
  );
}
