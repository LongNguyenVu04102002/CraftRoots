import { useTranslation } from "react-i18next";
import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { getMyArtisanApplication } from "../services/artisanApplicationService";
import { IMMEDIATE_SCROLL_STATE } from "./motion/NavigationScroll";

// Chỉ USER truy cập route dành riêng cho ARTISAN mới cần kiểm tra API này.
// Không suy luận rằng mọi USER đều từng là nghệ nhân.
export default function RevokedArtisanRedirect() {
  const { t } = useTranslation("common");
  const [result, setResult] = useState("loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    getMyArtisanApplication().then((data) => {
      if (!active) return;
      if (data?.role !== "USER" || typeof data.isArtisanRevoked !== "boolean") {
        setResult("error");
        return;
      }
      setResult(data.isArtisanRevoked ? "revoked" : "forbidden");
    }).catch(() => {
      if (active) setResult("error");
    });
    return () => { active = false; };
  }, [attempt]);

  if (result === "revoked") {
    return <Navigate to="/artisan-application" replace state={IMMEDIATE_SCROLL_STATE} />;
  }
  if (result === "forbidden") return <Navigate to="/403" replace />;
  return (
    <section className="container route-access-check" aria-live="polite">
      {result === "loading" ? <p role="status">{t("access.checkingArtisan")}</p> : (
        <>
          <h1>{t("access.artisanFailed")}</h1>
          <p role="alert">{t("access.artisanFailedDescription")}</p>
          <div className="route-error-actions">
            <button type="button" className="route-error-primary" onClick={() => {
              setResult("loading");
              setAttempt((value) => value + 1);
            }}>{t("retry")}</button>
            <Link className="route-error-secondary" to="/user">{t("backHome")}</Link>
          </div>
        </>
      )}
    </section>
  );
}
