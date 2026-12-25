import Link from "next/link";
import { ProfileAuthTrigger } from "../../features/auth";
import type { SiteHeaderConfig } from "../../features/content";
import { CartBagIcon, WishlistIcon } from "./header-icons";
import { HeaderSearch } from "./header-search";
import { MobileHeaderControls } from "./mobile-header-controls";
import styles from "./site-header.module.css";

interface SiteHeaderProps {
  config?: SiteHeaderConfig;
}

export function SiteHeader({ config }: SiteHeaderProps) {
  const showSearch = config?.showSearch !== false;
  const showAccount = config?.showAccount !== false;
  const showWishlist = config?.showWishlist !== false;
  const showCart = config?.showCart !== false;
  const searchPlaceholder = config?.searchPlaceholder || "Search Products...";

  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <div className={styles.searchSlot}>
          {showSearch ? <HeaderSearch placeholder={searchPlaceholder} /> : null}
        </div>

        <MobileHeaderControls />

        <nav className={styles.actions} aria-label="Account and bag">
          {showAccount ? (
            <ProfileAuthTrigger
              className={styles.actionLink}
              iconClassName={styles.actionIcon}
            />
          ) : null}
          {showWishlist ? (
            <Link href="/wishlist" className={styles.actionLink} aria-label="Wishlist">
              <WishlistIcon className={styles.actionIcon} />
            </Link>
          ) : null}
          {showCart ? (
            <Link href="/cart" className={styles.actionLink} aria-label="Cart">
              <CartBagIcon className={styles.actionIcon} />
            </Link>
          ) : null}
        </nav>
      </div>
    </header>
  );
}
