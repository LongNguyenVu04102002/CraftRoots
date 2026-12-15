import { useTranslation } from "react-i18next";
import { apiErrorInfo, translateApiError } from "../i18n/apiErrors";
import { createContext, useContext, useEffect, useRef, useState } from "react";

import { useAuth } from "./AuthContext";
import { favoriteService } from "../services/favoriteService";

const FavoriteContext = createContext(null);

const STORAGE_KEY = "craftroots_guest_favorites";
const EMPTY = [];

// ========================================
// I. HÀM DÙNG CHUNG
// ========================================

// Kiểm tra hai nội dung có giống nhau không
const isSame = (a, b) =>
  a.targetType === b.targetType && a.targetId === b.targetId;

// Lấy danh sách Guest từ localStorage
function readGuestFavorites() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const items = JSON.parse(raw || "[]");

    if (!Array.isArray(items)) return [];

    const valid = items.filter(
      (item) =>
        ["VILLAGE", "CRAFT", "ARTIFACT"].includes(item?.targetType) &&
        typeof item.targetId === "string" &&
        /^[a-f0-9]{24}$/i.test(item.targetId),
    );
    return [...new Map(valid.map((item) => {
      const normalized = {
        targetType: item.targetType,
        targetId: item.targetId.toLowerCase(),
      };
      return [`${normalized.targetType}:${normalized.targetId}`, normalized];
    })).values()].slice(0, 100);
  } catch {
    return [];
  }
}

// Lưu danh sách Guest
function saveGuestFavorites(items) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

// ========================================
// II. FAVORITE PROVIDER
// ========================================

export function FavoriteProvider({ children }) {
  useTranslation("errors");
  const { user, checkingAuth, authError } = useAuth();

  const [state, setState] = useState({
    scope: null,
    items: [],
    loading: true,
    error: "",
  });

  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);

  const requestRef = useRef(null);

  // Xác định danh sách đang thuộc về ai
  const userId = user?._id ?? user?.id;

  const scope =
    checkingAuth || authError
      ? "checking"
      : user?.role === "ADMIN"
        ? "admin"
        : userId
          ? `user:${userId}`
          : "guest";

  const allowed = scope !== "checking" && scope !== "admin";

  const favorites = state.scope === scope ? state.items : EMPTY;

  const ready =
    allowed && state.scope === scope && !state.loading && !state.error;

  // ======================================
  // III. KHỞI TẠO VÀ ĐỒNG BỘ
  // ======================================

  useEffect(() => {
    const request = { busy: false };

    requestRef.current = request;

    setBusy(false);

    setState({
      scope,
      items: [],
      loading: true,
      error: "",
    });

    const loadFavorites = async () => {
      if (!allowed) return;

      try {
        let items;

        if (scope === "guest") {
          // Guest: lấy từ trình duyệt
          items = readGuestFavorites();
        } else {
          // USER / ARTISAN
          const guestItems = readGuestFavorites();

          if (guestItems.length) {
            // Gộp dữ liệu Guest vào MongoDB
            items = await favoriteService.merge(guestItems);

            if (requestRef.current !== request) {
              return;
            }

            // Chỉ xóa dữ liệu đã gửi sau khi API thành công
            const remaining = readGuestFavorites().filter(
              (item) => !guestItems.some((old) => isSame(item, old)),
            );

            saveGuestFavorites(remaining);
          } else {
            // Không có dữ liệu Guest
            items = await favoriteService.getAll();
          }
        }

        if (requestRef.current === request) {
          setState({
            scope,
            items,
            loading: false,
            error: "",
          });
        }
      } catch (error) {
        if (requestRef.current === request) {
          setState({
            scope,
            items: [],
            loading: false,
            error: apiErrorInfo(error, "", "favorites:favorites.unableToLoadFavorites"),
          });
        }
      }
    };

    loadFavorites();

    return () => {
      requestRef.current = null;
    };
  }, [scope, allowed, revision]);

  // ======================================
  // IV. KIỂM TRA ĐÃ YÊU THÍCH CHƯA
  // ======================================

  const isFavorite = (type, id) =>
    favorites.some((item) =>
      isSame(item, {
        targetType: type,
        targetId: String(id).toLowerCase(),
      }),
    );

  // ======================================
  // V. THÊM / BỎ YÊU THÍCH
  // ======================================

  const toggleFavorite = async (type, id) => {
    const request = requestRef.current;

    if (!ready || !request || request.busy) return;

    request.busy = true;
    setBusy(true);

    try {
      const item = {
        targetType: type,
        targetId: String(id).toLowerCase(),
      };

      let items;

      if (scope === "guest") {
        const current = readGuestFavorites();

        const exists = current.some((old) => isSame(old, item));

        if (!exists && current.length >= 100) {
          throw Object.assign(new Error("Danh sách yêu thích của khách đã đầy"), { code: "FAVORITE_GUEST_LIMIT" });
        }

        items = exists
          ? current.filter((old) => !isSame(old, item))
          : [item, ...current];

        saveGuestFavorites(items);
      } else {
        // USER / ARTISAN: gọi Backend
        items = isFavorite(type, id)
          ? await favoriteService.remove(type, id)
          : await favoriteService.add(type, id);
      }

      // Không sử dụng response của tài khoản cũ
      if (requestRef.current === request) {
        setState({
          scope,
          items,
          loading: false,
          error: "",
        });
      }
    } finally {
      if (requestRef.current === request) {
        request.busy = false;
        setBusy(false);
      }
    }
  };

  // ======================================
  // VI. CUNG CẤP CONTEXT
  // ======================================

  return (
    <FavoriteContext.Provider
      value={{
        favorites,
        allowed,
        ready,
        busy,
        error: authError || (state.scope === scope ? translateApiError(state.error) : ""),
        isFavorite,
        toggleFavorite,
        retry: () => setRevision((prev) => prev + 1),
      }}
    >
      {children}
    </FavoriteContext.Provider>
  );
}

// ========================================
// III. CUSTOM HOOK
// ========================================

export function useFavorites() {
  const context = useContext(FavoriteContext);

  if (!context) {
    throw new Error("useFavorites phải nằm trong FavoriteProvider");
  }

  return context;
}
