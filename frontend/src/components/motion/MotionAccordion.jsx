import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import "../../styles/detail-motion.css";

// Giữ mặc định mở như giao diện cũ; nội dung đóng không nhận focus bàn phím.
export default function MotionAccordion({
  title, icon: Icon, defaultOpen = true, className = "", children, ...props
}) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  const buttonId = `${id}-button`;
  const panelId = `${id}-panel`;
  return (
    <section {...props} className={`cr-accordion ${className}`.trim()} data-open={open}>
      <h2 className="cr-accordion-heading">
        <button id={buttonId} type="button" className="cr-accordion-trigger"
          aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(v => !v)}>
          <span className="cr-accordion-title">
            {Icon && <Icon size={21} aria-hidden="true" />}{title}
          </span>
          <ChevronDown className="cr-accordion-chevron" size={20} aria-hidden="true" />
        </button>
      </h2>
      <div id={panelId} className="cr-accordion-body" aria-labelledby={buttonId}
        aria-hidden={!open} inert={!open}>
        <div className="cr-accordion-inner"><div className="cr-accordion-content">{children}</div></div>
      </div>
    </section>
  );
}
