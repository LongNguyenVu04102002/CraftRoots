import { useTranslation } from "react-i18next";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { X } from "lucide-react";

const MOBILE_QUERY = "(max-width: 1023px)";
function subscribe(callback) {
  const query = window.matchMedia(MOBILE_QUERY);
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}
function getSnapshot() {
  return window.matchMedia(MOBILE_QUERY).matches;
}
export function useMobileNavigation() {
  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}

// Native dialog: focus stays in the drawer, Escape and backdrop close it.
export default function ResponsiveDrawer({ id, title, open, onClose, children, variant = "public" }) {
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
          <strong id={`${id}-title`}>{title}</strong>
          <button type="button" className="cr-mobile-menu-button" aria-label={t("closeMenu")} onClick={onClose} autoFocus><X size={22} /></button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
