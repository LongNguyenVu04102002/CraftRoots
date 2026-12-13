import { useEffect, useRef } from "react";
import "../../styles/detail-motion.css";

// Đo riêng vùng nội dung chi tiết (không tính footer); không setState mỗi lần cuộn.
export default function ScrollProgress({ targetRef }) {
  const barRef = useRef(null);
  useEffect(() => {
    const target = targetRef.current;
    const bar = barRef.current;
    if (!target || !bar) return;
    let frame = 0;
    function update() {
      frame = 0;
      const rect = target.getBoundingClientRect();
      const viewport = window.innerHeight;
      const distance = rect.height - viewport;
      const progress = distance > 0 ? Math.max(0, Math.min(1, -rect.top / distance)) : 0;
      bar.style.transform = `scaleX(${progress})`;
      bar.style.visibility = distance > 0 ? "visible" : "hidden";
    }
    function schedule() {
      if (!frame) frame = window.requestAnimationFrame(update);
    }
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(schedule) : null;
    observer?.observe(target);
    // Fallback khi ảnh tải xong hoặc accordion thay đổi chiều cao.
    target.addEventListener("load", schedule, true);
    target.addEventListener("transitionend", schedule);
    schedule();
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      target.removeEventListener("load", schedule, true);
      target.removeEventListener("transitionend", schedule);
      observer?.disconnect();
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [targetRef]);
  return <div ref={barRef} className="cr-reading-progress" aria-hidden="true" />;
}
