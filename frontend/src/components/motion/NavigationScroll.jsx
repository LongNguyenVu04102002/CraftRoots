import { useEffect } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

// Chỉ những Link / Navigate yêu cầu cuộn mới tác động đến scroll.
// Dùng location.key để xử lý cả khi bấm lại URL hiện tại.
export const FOOTER_SCROLL_STATE = { pageTop: "smooth" };
export const IMMEDIATE_SCROLL_STATE = { pageTop: "instant" };

export function scrollToPageTop(behavior = "smooth") {
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  const mode = reduced ? "instant" : behavior;
  const content = document.querySelector(".main-content, .admin-main");
  if (content && /^(auto|scroll|overlay)$/.test(window.getComputedStyle(content).overflowY)) {
    content.scrollTo({ top: 0, behavior: mode });
  }
  window.scrollTo({ top: 0, behavior: mode });
}

export default function NavigationScroll() {
  const { key, state } = useLocation();
  const navigationType = useNavigationType();
  const behavior = state?.pageTop;

  useEffect(() => {
    // Không can thiệp Back/Forward của trình duyệt, filter hoặc pagination thông thường.
    if (navigationType === "POP" || !["smooth", "instant"].includes(behavior)) return;
    const frame = window.requestAnimationFrame(() => scrollToPageTop(behavior));
    return () => window.cancelAnimationFrame(frame);
  }, [key, behavior, navigationType]);
  return null;
}
