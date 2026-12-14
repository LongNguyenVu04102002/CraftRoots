import { useEffect } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

// Chỉ những Link / Navigate yêu cầu cuộn mới tác động đến scroll.
// Dùng location.key để xử lý cả khi bấm lại URL hiện tại.
export const SMOOTH_SCROLL_STATE = { pageTop: "smooth" };
// Alias giữ tương thích với các Link Footer đã có.
export const FOOTER_SCROLL_STATE = SMOOTH_SCROLL_STATE;
export const IMMEDIATE_SCROLL_STATE = { pageTop: "instant" };

// Chỉ cuộn vùng nội dung chính, không đụng đến drawer, sidebar hay bảng.
export function getContentElement(admin) {
  return document.querySelector(
    admin === true ? ".admin-main" : admin === false ? ".main-content" : ".main-content, .admin-main"
  );
}

export function getContentScroller(element) {
  if (!element || element.scrollHeight <= element.clientHeight) return null;
  return /^(auto|scroll|overlay)$/.test(window.getComputedStyle(element).overflowY)
    ? element
    : null;
}

export function scrollToPageTop(behavior = "smooth", admin) {
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  const mode = reduced ? "instant" : behavior;
  const content = getContentScroller(getContentElement(admin));
  content?.scrollTo({ top: 0, behavior: mode });
  window.scrollTo({ top: 0, behavior: mode });
}

export default function NavigationScroll() {
  const { key, state } = useLocation();
  const navigationType = useNavigationType();
  const behavior = state?.pageTop;

  useEffect(() => {
    // Không can thiệp Back/Forward của trình duyệt, filter hoặc pagination thông thường.
    if (navigationType === "POP" || !["smooth", "instant"].includes(behavior)) return;
    // Sau khi route render và drawer đã đóng (body không còn bị khóa cuộn).
    const frame = window.requestAnimationFrame(() => scrollToPageTop(behavior));
    return () => window.cancelAnimationFrame(frame);
  }, [key, behavior, navigationType]);
  return null;
}
