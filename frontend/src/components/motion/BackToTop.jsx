import { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";
import "../../styles/navigation-motion.css";

const SHOW_AFTER = 480;
export default function BackToTop({ admin = false }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    let frame = 0;
    let lastVisible;
    function update() {
      frame = 0;
      const next = window.scrollY > SHOW_AFTER;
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
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);
  function goTop() {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    window.scrollTo({ top: 0, behavior: reduce ? "instant" : "smooth" });
  }
  return (
    <button
      type="button"
      className={`cr-back-to-top${visible ? " is-visible" : ""}${admin ? " is-admin" : ""}`}
      aria-label="Về đầu trang"
      title="Về đầu trang"
      aria-hidden={!visible}
      disabled={!visible}
      tabIndex={visible ? 0 : -1}
      onClick={goTop}
    >
      <ArrowUp size={21} aria-hidden="true" />
    </button>
  );
}
