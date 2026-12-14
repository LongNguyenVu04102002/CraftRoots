import { useTranslation } from "react-i18next";
import { Navigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { getLegacyArtisanDestination } from "../utils/portalNavigation";
import { IMMEDIATE_SCROLL_STATE } from "./motion/NavigationScroll";

export default function LegacyArtisanRoute() {
  const { t } = useTranslation("common");
  const { user, checkingAuth, authError } = useAuth();
  if (checkingAuth) return <p className="container" role="status">{t("access.checkingAuth")}</p>;
  if (authError) return <p className="container" role="alert">{t("access.authFailed", { error: authError })}</p>;
  return <Navigate to={getLegacyArtisanDestination(user?.role)} replace state={IMMEDIATE_SCROLL_STATE} />;
}
