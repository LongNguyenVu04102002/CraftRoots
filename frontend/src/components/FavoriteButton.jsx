import { useState } from "react";
import { Heart } from "lucide-react";
import { useFavorites } from "../contexts/FavoriteContext";

export default function FavoriteButton({ type, id }) {
  const { allowed, ready, busy, isFavorite, toggleFavorite } = useFavorites();

  const [error, setError] = useState("");

  // ADMIN không sử dụng chức năng yêu thích
  if (!allowed || !id) return null;

  const active = isFavorite(type, id);

  const handleClick = async () => {
    setError("");

    try {
      await toggleFavorite(type, id);
    } catch (error) {
      setError(error.response?.data?.message || error.message || "Thao tác thất bại");
    }
  };

  return (
    <div className="favorite-action">
      <button
        type="button"
        className={`favorite-btn ${active ? "active" : ""}`}
        disabled={!ready || busy}
        aria-pressed={active}
        aria-label={active ? "Bỏ yêu thích" : "Thêm yêu thích"}
        title={active ? "Bỏ yêu thích" : "Thêm yêu thích"}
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
