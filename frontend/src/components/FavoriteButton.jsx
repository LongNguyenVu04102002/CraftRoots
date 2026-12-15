import { apiErrorInfo, useApiErrorState } from "../i18n/apiErrors";
import { useTranslation } from "react-i18next";
import { useState } from "react";
import { Heart } from "lucide-react";
import { useFavorites } from "../contexts/FavoriteContext";

export default function FavoriteButton({ type, id }) {
  const { t } = useTranslation("common");
  const { allowed, ready, busy, isFavorite, toggleFavorite } = useFavorites();

  const [error, setError] = useApiErrorState("");

  // ADMIN không sử dụng chức năng yêu thích
  if (!allowed || !id) return null;

  const active = isFavorite(type, id);

  const handleClick = async () => {
    setError("");

    try {
      await toggleFavorite(type, id);
    } catch (error) {
      setError(apiErrorInfo(error, "", "common:favorite.failed"));
    }
  };

  return (
    <div className="favorite-action">
      <button
        type="button"
        className={`favorite-btn ${active ? "active" : ""}`}
        disabled={!ready || busy}
        aria-pressed={active}
        aria-label={t(active ? "favorite.remove" : "favorite.add")}
        title={t(active ? "favorite.remove" : "favorite.add")}
        onClick={handleClick}
      >
        <Heart size={21} fill={active ? "currentColor" : "none"} />
      </button>

      {error && (
        <small className="favorite-error" role="alert">
          {error}
        </small>
      )}
    </div>
  );
}
