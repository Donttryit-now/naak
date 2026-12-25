import Link from "next/link";
import type { ContentArticleSectionViewModel } from "../types";
import styles from "./content-article-section.module.css";

interface ContentArticleSectionProps {
  article: ContentArticleSectionViewModel;
}

const RELATED_LINKS = [
  { href: "/about", label: "About & Contact" },
  { href: "/silver-guide", label: "Silver Guide" },
  { href: "/jewellery-care", label: "Jewellery Care" },
  { href: "/policies/shipping", label: "Shipping & Delivery" },
  { href: "/policies/returns", label: "Returns & Refunds" },
  { href: "/policies/privacy", label: "Privacy Policy" },
  { href: "/policies/terms", label: "Terms of Service" },
] as const;

export function ContentArticleSection({ article }: ContentArticleSectionProps) {
  const relatedLinks = article.relatedLinks ?? RELATED_LINKS;
  return (
    <article className={styles.wrapper}>
      <div className={styles.inner}>
        <header className={styles.header}>
          <p className={styles.eyebrow}>{article.eyebrow}</p>
          <h1 className={styles.title}>{article.title}</h1>
          <p className={styles.subtitle}>{article.subtitle}</p>
          <p className={styles.updated}>Last updated: {article.lastUpdated}</p>
        </header>

        {article.heroImageSrc ? (
          <figure className={styles.heroFigure}>
            <img
              src={article.heroImageSrc}
              alt={article.heroImageAlt ?? article.title}
              className={styles.heroImage}
              fetchPriority="high"
            />
          </figure>
        ) : null}

        <div className={styles.body}>
          {article.paragraphs.length > 0 ? (
            <div className={styles.leadGroup}>
              {article.paragraphs.map((text, idx) => (
                <p key={idx} className={styles.paragraph}>
                  {text}
                </p>
              ))}
            </div>
          ) : null}

          {article.sections.map((section) => (
            <section
              key={section.heading}
              className={styles.section}
              aria-labelledby={`sec-${section.heading
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, "-")}`}
            >
              <h2
                id={`sec-${section.heading
                  .toLowerCase()
                  .replace(/[^a-z0-9]+/g, "-")}`}
                className={styles.sectionHeading}
              >
                {section.heading}
              </h2>
              {section.paragraphs.map((p, idx) => (
                <p key={idx} className={styles.paragraph}>
                  {p}
                </p>
              ))}
              {section.bullets && section.bullets.length > 0 ? (
                <ul className={styles.list}>
                  {section.bullets.map((bullet, idx) => (
                    <li key={idx} className={styles.listItem}>
                      {bullet}
                    </li>
                  ))}
                </ul>
              ) : null}
              {section.imageSrc ? (
                <figure className={styles.sectionFigure}>
                  <img
                    src={section.imageSrc}
                    alt={section.imageAlt ?? section.heading}
                    loading="lazy"
                    className={styles.sectionImage}
                  />
                </figure>
              ) : null}
            </section>
          ))}
        </div>

        {article.showContactCard !== false ? (
          <section className={styles.contactCard} aria-label="Showroom and grievance contact">
            <h2 className={styles.contactHeading}>
              Shri Gaajanmaa Silver — Showroom &amp; Grievance Contact
            </h2>
            <div className={styles.contactGrid}>
              <div>
                <p className={styles.contactLabel}>Legal / Trade Name</p>
                <p className={styles.contactValue}>
                  Shri Gaajanmaa Silver
                  <br />
                  Exclusive Silver Showroom (Wholesale &amp; Retail)
                </p>
              </div>
              <div>
                <p className={styles.contactLabel}>Proprietor / Grievance Officer</p>
                <p className={styles.contactValue}>Manveer Singh Dewal</p>
              </div>
              <div>
                <p className={styles.contactLabel}>Showroom Address</p>
                <p className={styles.contactValue}>
                  # 10-168, Beside Kumar Shirts, Main Road,
                  <br />
                  Gopalapatnam, Visakhapatnam - 530027,
                  <br />
                  Andhra Pradesh, India
                </p>
              </div>
              <div>
                <p className={styles.contactLabel}>Phone &amp; Support</p>
                <p className={styles.contactValue}>
                  Cell:{" "}
                  <a href="tel:+919381427180" className={styles.contactLink}>
                    +91 93814 27180
                  </a>
                  <br />
                  Alt:{" "}
                  <a href="tel:+919182631432" className={styles.contactLink}>
                    +91 91826 31432
                  </a>
                  <br />
                  Shop:{" "}
                  <a href="tel:+917601052297" className={styles.contactLink}>
                    +91 76010 52297
                  </a>
                </p>
              </div>
              <div>
                <p className={styles.contactLabel}>Email</p>
                <p className={styles.contactValue}>
                  <a
                    href="mailto:care@shrigaajanmaasilver.com"
                    className={styles.contactLink}
                  >
                    care@shrigaajanmaasilver.com
                  </a>
                </p>
              </div>
              <div>
                <p className={styles.contactLabel}>Social</p>
                <p className={styles.contactValue}>
                  Instagram: @shreegajanmasilverpalace054
                </p>
              </div>
            </div>
          </section>
        ) : null}

        <nav className={styles.relatedNav} aria-label="Information pages">
          {relatedLinks.map((item) => (
            <Link key={item.href} href={item.href} className={styles.relatedLink}>
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
    </article>
  );
}

