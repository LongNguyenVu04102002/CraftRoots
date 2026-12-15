import { useEffect, useRef, useState } from "react";
import "../../styles/content-motion.css";

// Giữ nội dung luôn đọc được nếu trình duyệt không hỗ trợ observer.
export default function ScrollReveal({
  as: Tag = "div",
  variant = "section",
  className = "",
  children,
  ...props
}) {
  const elementRef = useRef(null);
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    const element = elementRef.current;
    if (!element || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setEntered(true);
          observer.disconnect();
        }
      },
      { threshold: 0, rootMargin: "0px 0px -32px 0px" },
    );

    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <Tag
      {...props}
      ref={elementRef}
      className={`${className} cr-scroll-reveal cr-scroll-${variant}${entered ? " cr-scroll-enter" : ""}`.trim()}
    >
      {children}
    </Tag>
  );
}
