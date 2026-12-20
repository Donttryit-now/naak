import Link from "next/link";
import { ProfileAuthTrigger } from "../../features/auth";
import { CartBagIcon, WishlistIcon } from "./header-icons";
import { HeaderSearch } from "./header-search";
import { MobileHeaderControls } from "./mobile-header-controls";
import styles from "./site-header.module.css";

export function SiteHeader() {
  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <div className={styles.searchSlot}>
          <HeaderSearch />
        </div>

        <MobileHeaderControls />

        <nav className={styles.actions} aria-label="Account and bag">
          <ProfileAuthTrigger
            className={styles.actionLink}
            iconClassName={styles.actionIcon}
          />
          <Link href="/wishlist" className={styles.actionLink} aria-label="Wishlist">
            <WishlistIcon className={styles.actionIcon} />
          </Link>
          <Link href="/cart" className={styles.actionLink} aria-label="Cart">
            <CartBagIcon className={styles.actionIcon} />
          </Link>
        </nav>
      </div>
    </header>
  );
}
