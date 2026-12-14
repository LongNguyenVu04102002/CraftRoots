import { useLocalizedHeritage } from "../../i18n/heritageData";
import { apiErrorInfo, useApiErrorState } from "../../i18n/apiErrors";
import { useTranslation, Trans } from "react-i18next";
import uiI18n from "../../i18n/index.js";
import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { Heart } from "lucide-react";

import { useAuth } from "../../contexts/AuthContext";
import { useFavorites } from "../../contexts/FavoriteContext";
import { favoriteService } from "../../services/favoriteService";
import { getPortalNavigation } from "../../utils/portalNavigation";
import FavoriteButton from "../../components/FavoriteButton";
import api from "../../services/api";

const TYPES = () => ({
  ALL: uiI18n.t("favorites:favorites.all"),
  VILLAGE: uiI18n.t("navbar:villages"),
  CRAFT: uiI18n.t("navbar:crafts"),
  ARTIFACT: uiI18n.t("navbar:artifacts"),
});

const getKey = (item) => `${item.targetType}:${item.targetId}`;

const getImageUrl = (value) => {
  if (!value) return "";

  if (/^https?:\/\//i.test(value)) {
    return value;
  }

  if (/^\/?uploads\//i.test(value)) {
    const origin = new URL(api.defaults.baseURL, window.location.origin).origin;

    return `${origin}/${value.replace(/^\/+/, "")}`;
  }

  return "";
};

export default function Favorites() {
  const { t: tUI } = useTranslation(["favorites", "common", "auth", "navbar"]);

  const { user, checkingAuth } = useAuth();

  const { favorites, ready, error, retry } = useFavorites();

  const [resolved, setResolved] = useState({ source: null, items: [] });
  const items = useLocalizedHeritage(resolved.source === favorites ? resolved.items : []);
  const [type, setType] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useApiErrorState("");
  const [reload, setReload] = useState(0);

  const { homePath, villagePath, craftPath, artifactPath } = getPortalNavigation(user?.role);

  // ======================================
  // I. LẤY THÔNG TIN NỘI DUNG YÊU THÍCH
  // ======================================

  useEffect(() => {
    if (!ready) return;

    let active = true;

    setLoading(true);
    setLoadError("");

    favoriteService
      .resolve(favorites)
      .then((data) => {
        if (active) setResolved({ source: favorites, items: data });
      })
      .catch((error) => {
        if (active)
          setLoadError(
            apiErrorInfo(error, "", "favorites:favorites.unableToLoadFavorites"),
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [favorites, ready, reload]);

  // ======================================
  // II. BỘ LỌC
  // ======================================

  const itemMap = new Map(items.map((item) => [getKey(item), item]));

  const filtered = favorites
    .filter((item) => type === "ALL" || item.targetType === type)
    .map((item) => ({
      ...item,
      ...itemMap.get(getKey(item)),
    }));

  const getPath = (item) => {
    const slug = encodeURIComponent(item.slug);

    switch (item.targetType) {
      case "VILLAGE":
        return `${villagePath}/${slug}`;

      case "CRAFT":
        return `${craftPath}/${slug}`;

      case "ARTIFACT":
        return `${artifactPath}/${slug}`;

      default:
        return homePath;
    }
  };

  if (checkingAuth) {
    return <p>{tUI("favorites:favorites.checkingAccount")}</p>;
  }

  if (user?.role === "ADMIN") {
    return <Navigate to="/403" replace />;
  }

  // ======================================
  // III. GIAO DIỆN
  // ======================================

  return (
    <div className="container page-wrap favorites-page">
      <div className="favorites-heading">
        <Heart size={30} />

        <div>
          <h1>{tUI("common:accountLinks.favorites")}</h1>
          <p>{tUI("favorites:favorites.saveTheHeritageYouCareAbout")}</p>
        </div>
      </div>

      {!user && (
        <p className="favorites-guest-note">
          <Trans ns="favorites" i18nKey="guestNotice" components={{ login: <Link to="/login" /> }} />
        </p>
      )}

      <div className="favorites-filters">
        {Object.entries(TYPES()).map(([key, label]) => {
          const count =
            key === "ALL"
              ? favorites.length
              : favorites.filter((item) => item.targetType === key).length;

          return (
            <button
              type="button"
              key={key}
              className={type === key ? "active" : ""}
              onClick={() => setType(key)}
            >
              {label} ({count})
            </button>
          );
        })}
      </div>

      {error || loadError ? (
        <div className="favorites-empty">
          <p>{error || loadError}</p>

          <button
            type="button"
            className="btn-outline"
            onClick={() => {
              if (error) retry();
              else setReload((prev) => prev + 1);
            }}
          >
            {tUI("common:retry")}
          </button>
        </div>
      ) : !ready || loading || resolved.source !== favorites ? (
        <p>{tUI("favorites:favorites.loadingFavorites")}</p>
      ) : filtered.length === 0 ? (
        <div className="favorites-empty">
          <Heart size={48} />
          <h3>{tUI("favorites:favorites.noFavoritesYet")}</h3>
          <p>{tUI("favorites:favorites.discoverAndSaveTheContentThatInterestsYou")}</p>

          <Link to="/crafts" className="btn-primary">
            {tUI("favorites:favorites.exploreNow")}
          </Link>
        </div>
      ) : (
        <div className="favorites-list">
          {filtered.map((item) => (
            <article className="favorites-card" key={getKey(item)}>
              {item.image && (
                <img
                  src={getImageUrl(item.image)}
                  alt={item.name}
                  loading="lazy"
                />
              )}

              <div className="favorites-card-body">
                <span>{TYPES()[item.targetType]}</span>

                <h3>{item.name || uiI18n.t("favorites:favorites.contentIsNoLongerPublic")}</h3>

                {item.slug && <Link to={getPath(item)}>{uiI18n.t("favorites:favorites.viewDetails")}</Link>}
              </div>

              <FavoriteButton type={item.targetType} id={item.targetId} />
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
