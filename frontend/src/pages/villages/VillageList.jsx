import { useLocalizedHeritage } from "../../i18n/heritageData";
import { useTranslation } from "react-i18next";
import FavoriteButton from "../../components/FavoriteButton";
import { plainRichText } from "../../components/richtext/richText";
import ResponsiveFilter from "../../components/responsive/ResponsiveFilter";
// TRANG DANH SÁCH LÀNG NGHỀ
// Hiển thị, tìm kiếm và lọc các làng nghề công khai.
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Search, RotateCcw } from "lucide-react";
import { villageService } from "../../services/villageService";
import { regionService } from "../../services/regionService";
import { locationService } from "../../services/locationService";
import SkeletonCardGrid from "../../components/motion/SkeletonCardGrid";
import PublicListPagination, {
  DEFAULT_PAGE_SIZE,
} from "../../components/PublicListPagination";
import { useAuth } from "../../contexts/AuthContext";
export default function VillageList({ villagePath = "/villages" }) {
  const { user } = useAuth();
  const artisanMode = user?.role === "ARTISAN";
  const { t: tUI } = useTranslation(["public", "common", "auth", "navbar"]);

  const [searchParams, setSearchParams] = useSearchParams();
  const [rawVillages, setVillages] = useState([]);
  const villages = useLocalizedHeritage(rawVillages);
  const [rawRegions, setRegions] = useState([]);
  const regions = useLocalizedHeritage(rawRegions);
  const [provinces, setProvinces] = useState([]);
  const [wards, setWards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingProvinces, setLoadingProvinces] = useState(false);
  const [loadingWards, setLoadingWards] = useState(false);
  const [requestedPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);

  const q = searchParams.get("q") || "";
  const [searchInput, setSearchInput] = useState(q);
  const [isComposing, setIsComposing] = useState(false);

  // Đồng bộ từ khóa khi điều hướng hoặc quay lại trang bằng URL.
  useEffect(() => {
    setSearchInput(q);
  }, [q]);

  // Không thay đổi URL trong lúc bộ gõ đang ghép dấu tiếng Việt.
  // Debounce trước khi cập nhật URL để tránh debounce API hai lần.
  useEffect(() => {
    if (isComposing || searchInput === q) return;

    const timer = setTimeout(() => {
      const next = new URLSearchParams(searchParams);
      if (searchInput) {
        next.set("q", searchInput);
      } else {
        next.delete("q");
      }
      setSearchParams(next, { replace: true });
      setCurrentPage(1);
    }, 300);

    return () => clearTimeout(timer);
  }, [searchInput, q, isComposing, searchParams, setSearchParams]);
  const regionId = searchParams.get("regionId") || "";
  const province = searchParams.get("province") || "";
  const commune = searchParams.get("commune") || "";
  const detailsBasePath = villagePath;
  const totalPages = Math.max(1, Math.ceil(villages.length / pageSize));
  const currentPage = Math.min(requestedPage, totalPages);
  const visibleVillages = villages.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );

  const handlePageSizeChange = (size) => {
    setPageSize(size);
    setCurrentPage(1);
  };

  useEffect(() => {
    setCurrentPage((page) => Math.min(page, totalPages));
  }, [totalPages]);

  const updateParams = (next) => {
    const merged = { q, regionId, province, commune, ...next };
    const clean = {};
    if (merged.q) clean.q = merged.q;
    if (merged.regionId) clean.regionId = merged.regionId;
    if (merged.province) clean.province = merged.province;
    if (merged.commune) clean.commune = merged.commune;
    setSearchParams(clean);
    setCurrentPage(1);
  };

  useEffect(() => {
    let cancelled = false;
    regionService
      .getPublic()
      .then((data) => {
        if (!cancelled) setRegions(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        if (!cancelled) setRegions([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoadingProvinces(true);
    locationService
      .getProvinces(regionId ? { regionId } : {})
      .then((data) => {
        if (!cancelled) setProvinces(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        if (!cancelled) setProvinces([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingProvinces(false);
      });
    return () => {
      cancelled = true;
    };
  }, [regionId]);

  useEffect(() => {
    if (!province) {
      setWards([]);
      return;
    }
    let cancelled = false;
    setLoadingWards(true);
    locationService
      .getWards({ province })
      .then((data) => {
        if (!cancelled) setWards(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        if (!cancelled) setWards([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingWards(false);
      });
    return () => {
      cancelled = true;
    };
  }, [province]);

  useEffect(() => {
    setLoading(true);

    const controller = new AbortController();

    villageService
      .getAll({
        q,
        regionId,
        province,
        commune,
        signal: controller.signal,
      })
      .then((data) => {
        if (!controller.signal.aborted) {
          setVillages(Array.isArray(data) ? data : []);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setVillages([]);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [q, regionId, province, commune]);

  return (
    <div className="heritage-list-page heritage-village-list">
      <div className="heritage-list-hero">
        <div className="container heritage-list-hero-inner">
          <div className="page-header heritage-village-heading">
            <span className="heritage-eyebrow">{tUI("public:villageList.aJourneyBackToOurRoots")}</span>
            <h1>
              {artisanMode ? (
                tUI("public:villageList.traditionalCraftVillages")
              ) : (
                <>
                  {tUI("public:villageList.mapOf")}{" "}
                  <span className="heritage-title-accent">{tUI("common:items.village")}</span>{" "}
                  {tUI("public:villageList.acrossVietnam")}
                </>
              )}
            </h1>
            <p style={{ color: "var(--text-muted)" }}>
              {artisanMode
                ? tUI("public:villageList.exploreProfilesLocationsAndHistoriesOfTraditionalCraftVillages")
                : tUI("public:villageList.discoverTheOriginsCulturalLandmarksAndDistinctiveTraditionsOfHistoric")}
            </p>
          </div>

          <div
            className="heritage-village-search"
            style={{
              position: "relative",
              display: "flex",
              alignItems: "center",
            }}
          >
            <Search
              size={18}
              style={{
                position: "absolute",
                left: "14px",
                color: "var(--text-muted)",
              }}
            />
            <input
              type="text"
              placeholder={tUI("public:villageList.searchVillageOrProvinceCityEGBatTrangHanoi")}
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onCompositionStart={() => setIsComposing(true)}
              onCompositionEnd={(e) => {
                setSearchInput(e.currentTarget.value);
                setIsComposing(false);
              }}
              style={{ width: "100%", paddingLeft: "40px" }}
            />
          </div>
        </div>
      </div>
      <div className="container heritage-list-content">
        {/* Bộ lọc giữ nguyên dữ liệu và nghiệp vụ */}
        <ResponsiveFilter active={Boolean(regionId || province || commune)}>
        <div
          className="filter-bar heritage-village-filters"
          style={{ flexWrap: "wrap" }}
        >
          <select
            aria-label={tUI("public:villageList.filterByRegion")}
            value={regionId}
            onChange={(e) =>
              updateParams({
                regionId: e.target.value,
                province: "",
                commune: "",
              })
            }
          >
            <option value="">{tUI("public:villageList.allRegions")}</option>
            {regions.map((region) => (
              <option key={region._id} value={region._id}>
                {region.name}
              </option>
            ))}
          </select>

          <select
            aria-label={tUI("public:villageList.filterByProvinceCity")}
            value={province}
            disabled={loadingProvinces}
            onChange={(e) =>
              updateParams({ province: e.target.value, commune: "" })
            }
          >
            <option value="">
              {loadingProvinces ? tUI("public:villageList.loadingProvincesCities") : tUI("public:villageList.allProvincesCities")}
            </option>
            {provinces.map((p) => (
              <option key={p.code ?? p.name} value={p.name}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            aria-label={tUI("public:villageList.filterByCommuneWard")}
            value={commune}
            disabled={!province || loadingWards}
            onChange={(e) => updateParams({ commune: e.target.value })}
          >
            <option value="">
              {!province
                ? tUI("public:villageList.selectAProvinceFirst")
                : loadingWards
                  ? tUI("public:villageList.loadingCommunesWards")
                  : tUI("public:villageList.allCommunesWards")}
            </option>
            {wards.map((w) => (
              <option key={w.code ?? w.name} value={w.name}>
                {w.name}
              </option>
            ))}
          </select>

          {(searchInput || q || regionId || province || commune) && (
            <button
              type="button"
              className="btn-outline"
              onClick={() => {
                setSearchInput("");
                setIsComposing(false);
                setSearchParams({});
                setCurrentPage(1);
              }}
            >
              <RotateCcw size={15} />{" "}{tUI("public:villageList.clearFilters")}
            </button>
          )}
        </div>
        </ResponsiveFilter>

        {loading ? (
          <SkeletonCardGrid
            count={Math.min(pageSize, 6)}
            labelKey="loadingList.village"
          />
        ) : villages.length === 0 ? (
          <div
            className="form-card"
            style={{ textAlign: "center", padding: "48px 20px" }}
          >
            <p style={{ color: "var(--text-muted)", margin: 0 }}>
              {q.trim()
                ? tUI("public:villageList.noCraftVillagesMatchTheKeywordV1V2", { v1: q.trim(), v2: regionId || province || commune ? tUI("public:villageList.andSelectedFilters") : "" })
                : regionId || province || commune
                  ? tUI("public:villageList.noVillagesMatchTheSelectedLocationFilters")
                  : tUI("public:villageList.noCraftVillagesHaveBeenPublishedYet")}
            </p>
          </div>
        ) : (
          <div
            key={`${currentPage}-${pageSize}`}
            className="cards-grid public-page-grid"
          >
            {visibleVillages.map((village) => (
              <div className="favorite-card-wrap" key={village._id || village.slug}>
                <Link
                to={`${detailsBasePath}/${village.slug}`}
                className="heritage-card"
              >
                <div className="card-thumb">
                  <img src={village.thumbnail} alt={village.name} />
                  <span className="card-badge">{village.province}</span>
                </div>
                <div className="card-body">
                  <span className="card-meta">
                    {[village.province, village.commune]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                  <h3>{village.name}</h3>
                  <p>{plainRichText(village.description) || plainRichText(village.history)}</p>
                </div>
              </Link>
                <FavoriteButton type="VILLAGE" id={village._id} />
              </div>
            ))}
          </div>
        )}
        {!loading && (
          <PublicListPagination
            page={currentPage}
            pageSize={pageSize}
            total={villages.length}
            itemLabelKey="items.village"
            onPageChange={setCurrentPage}
            onPageSizeChange={handlePageSizeChange}
          />
        )}
      </div>
    </div>
  );
}
