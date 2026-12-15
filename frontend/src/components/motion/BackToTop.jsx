import { useTranslation } from "react-i18next";
import { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";
import "../../styles/navigation-motion.css";
import { getContentElement, getContentScroller, scrollToPageTop } from "./NavigationScroll";

const SHOW_AFTER = 480;

export default function BackToTop({ admin = false }) {
  const { t } = useTranslation("common");
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const content = getContentElement(admin);
    let frame = 0;
    let lastVisible;
    function update() {
      frame = 0;
      const rootTop = document.scrollingElement?.scrollTop ?? window.scrollY;
      const contentTop = getContentScroller(content)?.scrollTop ?? 0;
      const next = Math.max(rootTop, contentTop) > SHOW_AFTER;
      if (lastVisible !== next) {
        lastVisible = next;
        setVisible(next);
      }
    }
    function schedule() {
      if (!frame) frame = window.requestAnimationFrame(update);
    }
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    content?.addEventListener("scroll", schedule, { passive: true });
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      content?.removeEventListener("scroll", schedule);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [admin]);
  function goTop() {
    scrollToPageTop("smooth", admin);
  }
  return (
    <button
      type="button"
      className={`cr-back-to-top${visible ? " is-visible" : ""}${admin ? " is-admin" : ""}`}
      aria-label={t("backToTop")}
      title={t("backToTop")}
      aria-hidden={!visible}
      disabled={!visible}
      tabIndex={visible ? 0 : -1}
      onClick={goTop}
    >
      <ArrowUp size={21} aria-hidden="true" />
    </button>
  );
}
