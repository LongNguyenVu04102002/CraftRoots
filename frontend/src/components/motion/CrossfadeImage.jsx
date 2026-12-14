import { useTranslation } from "react-i18next";
import { useCallback, useEffect, useState } from "react";
import "../../styles/detail-motion.css";

const FADE_MS = 300;

// Hai layer có key theo URL: giữ ảnh đã tải phía sau, chỉ hiện ảnh mới sau onLoad.
function ImageLayer({ src, alt, active, settled, onReady, imageClassName, fallback }) {
  const [status, setStatus] = useState("loading");
  useEffect(() => {
    if (!active || settled || status !== "ready") return;
    const delay = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches
      ? 0 : FADE_MS;
    const timer = window.setTimeout(() => onReady(src, alt), delay);
    return () => window.clearTimeout(timer);
  }, [active, settled, status, src, alt, onReady]);

  const visible = status !== "loading";
  return (
    <div
      className={`cr-crossfade-layer${visible ? " is-visible" : ""}${active && !settled && status === "ready" ? " is-entering" : ""}`}
      aria-hidden={!active || undefined}
    >
      {status === "failed" ? fallback : (
        <img
          src={src}
          alt={active ? alt : ""}
          className={imageClassName}
          loading="eager"
          onLoad={() => setStatus("ready")}
          onError={() => setStatus("failed")}
        />
      )}
    </div>
  );
}

export default function CrossfadeImage({ src, alt, imageClassName = "", fallback }) {
  const { t } = useTranslation("common");
  const [shown, setShown] = useState(null);
  const onReady = useCallback((url, label) => setShown({ src: url, alt: label }), []);
  const previous = src && shown && shown.src !== src ? shown : null;
  const layers = src ? [
    ...(previous ? [{ ...previous, active: false, settled: true }] : []),
    { src, alt, active: true, settled: shown?.src === src },
  ] : [];

  return (
    <div className="cr-crossfade">
      {!src ? fallback : !previous && (
        <div className="cr-crossfade-loading" aria-hidden="true">{t("loadingImage")}</div>
      )}
      {layers.map((layer) => (
        <ImageLayer key={layer.src} {...layer} onReady={onReady}
          imageClassName={imageClassName} fallback={fallback} />
      ))}
    </div>
  );
}
