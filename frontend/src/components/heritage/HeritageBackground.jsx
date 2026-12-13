// Chỉ phân loại những route công khai hiện có. Không thay đổi phân quyền.
export function getHeritageTheme(pathname = "") {
  const path = pathname.replace(/\/+$/, "").toLowerCase();
  if (/^\/(user|artisan|adminuser)$/.test(path)) return "home";
  if (/^\/(?:(?:user|artisan|adminuser)\/)?crafts(?:\/[^/]+)?$/.test(path)) return "craft";
  if (/^\/(?:user|artisan|adminuser)\/villages(?:\/[^/]+)?$/.test(path)) return "village";
  if (/^\/artifacts(?:\/[^/]+)?$/.test(path)) return "artifact";
  if (path === "/contact") return "contact";
  return null;
}

// Một lớp nền dùng chung; theme được truyền qua CSS variables từ MainLayout.
export default function HeritageBackground() {
  return <div className="heritage-background" aria-hidden="true" />;
}
