import { useCallback, useLayoutEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import "../../styles/navigation-motion.css";

// Giữ modal trong DOM cho tới khi hiệu ứng đóng hoàn thành.
// ref trỏ vào dialog native hoặc overlay tự render (không phải nội dung form).
export default function useModalExit(ref) {
  const pending = useRef(null);
  const { pathname } = useLocation();
  useLayoutEffect(() => () => {
    pending.current?.cancel();
  }, [pathname]);

  return useCallback((onClosed) => {
    if (pending.current) return;
    const node = ref.current;
    if (!node || !node.isConnected || (node.tagName === "DIALOG" && !node.open) ||
        window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) {
      onClosed();
      return;
    }
    const events = ["click", "pointerdown", "mousedown", "keydown", "submit", "cancel"];
    function block(event) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
    let timer;
    function cleanup() {
      clearTimeout(timer);
      node.removeEventListener("animationend", onEnd);
      events.forEach((event) => node.removeEventListener(event, block, true));
      node.removeAttribute("data-cr-modal-exit");
      pending.current = null;
    }
    function finish() {
      if (!pending.current) return;
      // Đóng native dialog trước khi bỏ class để không lóe sáng.
      if (node.tagName === "DIALOG" && node.open) node.close();
      cleanup();
      onClosed();
    }
    function onEnd(event) {
      if (event.target === node && !event.pseudoElement &&
          ["crModalExit", "crOverlayExit"].includes(event.animationName)) finish();
    }
    pending.current = { cancel: cleanup };
    events.forEach((event) => node.addEventListener(event, block, true));
    node.addEventListener("animationend", onEnd);
    node.setAttribute("data-cr-modal-exit", "true");
    // Dự phòng khi animationend không được phát (CSS bị ghi đè, tab nền...).
    timer = setTimeout(finish, 230);
  }, [ref]);
}
