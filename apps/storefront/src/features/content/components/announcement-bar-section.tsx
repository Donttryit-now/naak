import Link from "next/link";
import type { AnnouncementBarViewModel } from "../types";
import styles from "./announcement-bar-section.module.css";

interface AnnouncementBarSectionProps {
  data: AnnouncementBarViewModel | null;
}

export function AnnouncementBarSection({ data }: AnnouncementBarSectionProps) {
  if (!data || !data.text.trim()) {
    return null;
  }

  return (
    <aside className={styles.bar} aria-label="Store announcement">
      {data.href ? (
        <Link href={data.href} className={styles.link}>
          {data.text}
        </Link>
      ) : (
        <span>{data.text}</span>
      )}
    </aside>
  );
}
