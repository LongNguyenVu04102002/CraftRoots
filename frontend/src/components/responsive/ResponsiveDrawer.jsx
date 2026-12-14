import { useTranslation } from "react-i18next";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { X } from "lucide-react";
import { Link } from "react-router-dom";
import { SMOOTH_SCROLL_STATE } from "../motion/NavigationScroll";

const MOBILE_QUERY = "(max-width: 1023px)";
function subscribe(callback) {
  const query = window.matchMedia(MOBILE_QUERY);
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}
function getSnapshot() {
  return window.matchMedia(MOBILE_QUERY).matches;
}
// Public Navbar needs more room for five bilingual links and account actions.
// Keep the existing 1023px breakpoint for the admin sidebar.
const PUBLIC_MOBILE_QUERY = "(max-width: 1119px)";
function subscribePublic(callback) {
  const query = window.matchMedia(PUBLIC_MOBILE_QUERY);
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}
function getPublicSnapshot() {
  return window.matchMedia(PUBLIC_MOBILE_QUERY).matches;
}
export function usePublicMobileNavigation() {
  return useSyncExternalStore(subscribePublic, getPublicSnapshot, () => false);
}
export function useMobileNavigation() {
  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}

// Native dialog: focus stays in the drawer, Escape and backdrop close it.
export default function ResponsiveDrawer({ id, title, titleTo, open, onClose, children, variant = "public" }) {
  const { t } = useTranslation("common");
  const dialogRef = useRef(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return;
    const previousOverflow = document.body.style.overflow;
    if (!dialog.open) dialog.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      if (dialog.open) dialog.close();
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      id={id}
      className={`cr-responsive-drawer cr-drawer-${variant}`}
      aria-labelledby={`${id}-title`}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div className="cr-drawer-content">
        <header className="cr-drawer-header">
          <strong id={`${id}-title`}>
            {titleTo ? (
              <Link className="cr-drawer-title-link" to={titleTo} state={SMOOTH_SCROLL_STATE} onClick={onClose}>
                {title}
              </Link>
            ) : title}
          </strong>
          <button type="button" className="cr-mobile-menu-button" aria-label={t("closeMenu")} onClick={onClose} autoFocus><X size={22} /></button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
