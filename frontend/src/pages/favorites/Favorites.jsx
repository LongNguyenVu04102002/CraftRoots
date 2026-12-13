import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { Heart } from "lucide-react";

import { useAuth } from "../../contexts/AuthContext";
import { useFavorites } from "../../contexts/FavoriteContext";
import { favoriteService } from "../../services/favoriteService";
import { getPortalNavigation } from "../../utils/portalNavigation";
import FavoriteButton from "../../components/FavoriteButton";
import api from "../../services/api";

const TYPES = {
  ALL: "Tất cả",
  VILLAGE: "Làng nghề",
  CRAFT: "Nghề thủ công",
  ARTIFACT: "Hiện vật",
};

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
  const { user, checkingAuth } = useAuth();

  const { favorites, ready, error, retry } = useFavorites();

  const [resolved, setResolved] = useState({ source: null, items: [] });
  const items = resolved.source === favorites ? resolved.items : [];
  const [type, setType] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reload, setReload] = useState(0);

  const { homePath, villagePath } = getPortalNavigation(user?.role);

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
            error.response?.data?.message ||
              error.message ||
              "Không thể tải nội dung yêu thích",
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
        return `${homePath}/crafts/${slug}`;

      case "ARTIFACT":
        return `/artifacts/${slug}`;

      default:
        return "/user";
    }
  };

  if (checkingAuth) {
    return <p>Đang kiểm tra tài khoản...</p>;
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
          <h1>Danh sách yêu thích</h1>
          <p>Lưu giữ những giá trị di sản bạn quan tâm.</p>
        </div>
      </div>

      {!user && (
        <p className="favorites-guest-note">
          Danh sách được lưu trên trình duyệt này.{" "}
          <Link to="/login">Đăng nhập</Link> để đồng bộ trên nhiều thiết bị.
        </p>
      )}

      <div className="favorites-filters">
        {Object.entries(TYPES).map(([key, label]) => {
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
            Thử lại
          </button>
        </div>
      ) : !ready || loading || resolved.source !== favorites ? (
        <p>Đang tải danh sách yêu thích...</p>
      ) : filtered.length === 0 ? (
        <div className="favorites-empty">
          <Heart size={48} />
          <h3>Chưa có nội dung yêu thích</h3>
          <p>Khám phá và lưu lại nội dung bạn quan tâm.</p>

          <Link to="/crafts" className="btn-primary">
            Khám phá ngay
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
                <span>{TYPES[item.targetType]}</span>

                <h3>{item.name || "Nội dung không còn công khai"}</h3>

                {item.slug && <Link to={getPath(item)}>Xem chi tiết →</Link>}
              </div>

              <FavoriteButton type={item.targetType} id={item.targetId} />
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
