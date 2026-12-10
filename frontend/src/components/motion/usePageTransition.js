import { useLayoutEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import "../../styles/navigation-motion.css";

// Chỉ thay đổi độ mờ khi URL đổi pathname; không gắn key vào Outlet.
export default function usePageTransition({ skip = false } = {}) {
  const ref = useRef(null);
  const { pathname } = useLocation();
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node || skip || window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return;
    // Dùng animation native để chuyển cảnh không cần remount React.
    if (typeof node.animate !== "function") return;
    const animation = node.animate([{ opacity: 0.84 }, { opacity: 1 }], {
      duration: 200,
      easing: "ease-out",
    });
    return () => animation.cancel();
  }, [pathname, skip]);
  return ref;
}
