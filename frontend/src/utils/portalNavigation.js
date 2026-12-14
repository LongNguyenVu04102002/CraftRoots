// Nguồn đường dẫn dùng chung cho Navbar, Footer và URL cũ.
export const ARTISAN_APPLICATION_LABEL = "Hồ sơ đăng ký nghệ nhân";

export function getPortalNavigation(role) {
  const homePath = "/";
  const accountLinks =
    role === "ARTISAN"
      ? [
          {
            key: "artisan-dashboard",
            label: "Dashboard nghệ nhân",
            to: "/artisan/dashboard",
          },
          {
            key: "artisan-profile",
            label: "Hồ sơ nghệ nhân",
            to: "/artisan/artisan-profile",
          },
          {
            key: "profile",
            label: "Hồ sơ cá nhân",
            to: "/artisan/personal-profile",
          },
          { key: "favorites", label: "Danh sách yêu thích", to: "/favorites" },
        ]
      : role === "ADMIN"
        ? [
            { key: "admin", label: "Trang quản trị", to: "/admin/dashboard" },
            { key: "profile", label: "Hồ sơ cá nhân", to: "/profile" },
          ]
        : role === "USER"
          ? [
              { key: "profile", label: "Hồ sơ cá nhân", to: "/profile" },
              {
                key: "artisan-application",
                label: ARTISAN_APPLICATION_LABEL,
                to: "/artisan-application",
              },
              {
                key: "favorites",
                label: "Danh sách yêu thích",
                to: "/favorites",
              },
            ]
          : [
              {
                key: "artisan-application",
                label: ARTISAN_APPLICATION_LABEL,
                to: "/login",
              },
              { key: "profile", label: "Hồ sơ cá nhân", to: "/login" },
            ];
  return {
    homePath,
    villagePath: "/villages",
    craftPath: "/crafts",
    artifactPath: "/artifacts",
    contactPath: "/contact",
    accountLinks,
  };
}

export function getLegacyArtisanDestination(role) {
  if (role === "ADMIN") return "/admin/dashboard";
  if (role === "ARTISAN") return "/artisan/application";
  if (role === "USER") return "/artisan-application";
  return "/login";
}
