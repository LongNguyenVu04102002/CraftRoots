import { useLocalizedHeritage } from "../../i18n/heritageData";
import { apiErrorInfo, translateApiError } from "../../i18n/apiErrors";
import { useTranslation } from "react-i18next";
import uiI18n from "../../i18n/index.js";
import FavoriteButton from "../../components/FavoriteButton";
import RichTextContent from "../../components/richtext/RichTextContent";
// TRANG CHI TIẾT NGHỀ THỦ CÔNG CÔNG KHAI
import { useEffect, useRef, useState } from "react";
import {
  Link,
  Navigate,
  useLocation,
  useParams,
} from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ImageOff,
  MapPin,
  FolderTree,
  BookOpen,
  Hammer,
  Layers3,
  ExternalLink,
  RotateCcw,
  Package,
} from "lucide-react";
import { craftService } from "../../services/craftService";
import { villageService } from "../../services/villageService";
import { artifactService } from "../../services/artifactService";
import api from "../../services/api";
import Loading from "../../components/Loading";
import ScrollReveal from "../../components/motion/ScrollReveal";
import CrossfadeImage from "../../components/motion/CrossfadeImage";
import ScrollProgress from "../../components/motion/ScrollProgress";
import MotionAccordion from "../../components/motion/MotionAccordion";

const list = (value) => (Array.isArray(value) ? value : []);
const idOf = (value) => String(value?._id ?? value ?? "");
const clean = (value) => (typeof value === "string" ? value.trim() : "");
const texts = (value) => list(value).map(clean).filter(Boolean);

// Dùng cùng địa chỉ Backend với Axios, không ghi cứng thêm một port khác.
function imageUrl(value) {
  const url = clean(value);
  if (!url) return "";
  if (/^https?:\/\//i.test(url)) return url;
  if (/^\/?uploads\//i.test(url)) {
    try {
      const base = new URL(
          api.defaults.baseURL || "/api",
          window.location.origin,
      );
      return new URL("/" + url.replace(/^\/+/, ""), base.origin).href;
    } catch {
      return "";
    }
  }
  return url.startsWith("/") && !url.startsWith("//") ? url : "";
}

function referenceUrl(value) {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}


function Photo({ url, alt, lazy = true }) {
  const { t: tUI } = useTranslation(["public", "common", "auth", "navbar"]);

  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [url]);
  if (!url || failed)
    return (
        <div className="cd-placeholder">
          <ImageOff size={28} aria-hidden="true" />
          <span>{tUI("public:craftDetail.noImageAvailable")}</span>
        </div>
    );
  return (
      <img
          className="cd-photo"
          src={url}
          alt={alt}
          loading={lazy ? "lazy" : "eager"}
          onError={() => setFailed(true)}
      />
  );
}

function Gallery({ images, name }) {
  const { t: tUI } = useTranslation(["public", "common", "auth", "navbar"]);

  const [index, setIndex] = useState(0);
  const current = Math.min(index, Math.max(images.length - 1, 0));
  const move = (delta) =>
      setIndex((current + delta + images.length) % images.length);
  return (
      <section
          className="cd-gallery"
          aria-label={tUI("public:craftDetail.craftImageGallery")}
      >
        <div className="cd-cover">
          <CrossfadeImage
              src={images[current]}
              alt={tUI("public:artifactDetail.v1ImageV2", { v1: name, v2: current + 1 })}
              imageClassName="cd-photo"
              fallback={<Photo url="" alt="" />}
          />
          {images.length > 1 && (
              <>
                <button
                    type="button"
                    className="cd-arrow cd-prev"
                    aria-label={tUI("public:craftDetail.previousImage")}
                    onClick={() => move(-1)}
                >
                  <ChevronLeft size={22} />
                </button>
                <button
                    type="button"
                    className="cd-arrow cd-next"
                    aria-label={tUI("public:craftDetail.nextImage")}
                    onClick={() => move(1)}
                >
                  <ChevronRight size={22} />
                </button>
                <span className="cd-count" aria-live="polite">
              {current + 1} / {images.length}
            </span>
              </>
          )}
        </div>
        {images.length > 1 && (
            <div className="cd-thumbs" aria-label={tUI("public:craftDetail.selectImage")}>
              {images.map((url, i) => (
                  <button
                      type="button"
                      key={url}
                      className="cd-thumb"
                      aria-label={uiI18n.t("public:artifactDetail.viewImageV1", { v1: i + 1 })}
                      aria-pressed={i === current}
                      onClick={() => setIndex(i)}
                  >
                    <Photo url={url} alt="" />
                  </button>
              ))}
            </div>
        )}
      </section>
  );
}

function TextSection({ title, icon: Icon, value }) {
  const { t: tUI } = useTranslation(["public", "common", "auth", "navbar"]);

  return (
      <MotionAccordion className="cd-panel" title={title} icon={Icon}>
        {clean(value) ? (
            <RichTextContent className="cd-prose" value={value} />
        ) : (
            <p className="cd-empty">{tUI("public:craftDetail.informationIsBeingUpdated")}</p>
        )}
      </MotionAccordion>
  );
}

function TagSection({ title, icon: Icon, values, craftPath, filterKey }) {
  const { t: tUI } = useTranslation(["public", "common", "auth", "navbar"]);

  const items = [...new Set(texts(values))];
  const label = filterKey === "material" ? tUI("public:craftDetail.material") : tUI("public:craftDetail.tool");
  return (
      <section className="cd-panel">
        <h2>
          <Icon size={20} aria-hidden="true" />
          {title}
        </h2>
        {items.length ? (
            <>
              <p className="cd-tag-hint">
                {tUI("public:craftDetail.selectA")}{" "}{label}{" "}{tUI("public:craftDetail.toDiscoverCraftsThatUseIt")}
              </p>
              <ul className="cd-tags">
                {items.map((value) => (
                    <li key={value}>
                      <Link
                          className="cd-tag-link"
                          to={`${craftPath}?${filterKey}=${encodeURIComponent(value)}`}
                          aria-label={uiI18n.t("public:craftDetail.viewCraftsUsingThisV1V2", { v1: label, v2: value })}
                          title={uiI18n.t("public:craftDetail.viewCraftsUsingV1", { v1: value })}
                      >
                        <span>{value}</span>
                        <ArrowRight size={13} aria-hidden="true" />
                      </Link>
                    </li>
                ))}
              </ul>
            </>
        ) : (
            <p className="cd-empty">{tUI("public:craftDetail.informationIsBeingUpdated")}</p>
        )}
      </section>
  );
}

// Chỉ lấy hiện vật công khai thuộc đúng nghề đang xem (không so sánh tên).
function selectRelatedArtifacts(rows, craftId) {
  if (!craftId) return [];
  return list(rows).filter(
      (item) => item && item.isPublished === true &&
          item.isDeleted !== true &&
          idOf(item.craftId) === craftId &&
          (clean(item.slug) || idOf(item._id)),
  );
}

// Tải riêng để lỗi API hiện vật không làm hỏng trang chi tiết nghề.
function RelatedArtifacts({ craftId, craftName, artifactPath = "/artifacts" }) {
  const { t: tUI, i18n } = useTranslation(["public", "common"]);
  const [rawArtifacts, setRawArtifacts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [reload, setReload] = useState(0);
  const artifacts = useLocalizedHeritage(rawArtifacts);
  const heading = tUI("public:craftDetail.relatedArtifacts", {
    defaultValue: (i18n.resolvedLanguage || i18n.language || "vi").startsWith("en")
        ? "Related artifacts"
        : "Hiện vật liên quan",
  });

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setFailed(false);
    setRawArtifacts([]);
    async function loadArtifacts() {
      try {
        const rows = craftId ? await artifactService.getPublic() : [];
        if (!cancelled) setRawArtifacts(selectRelatedArtifacts(rows, craftId));
      } catch {
        if (!cancelled) setFailed(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadArtifacts();
    return () => { cancelled = true; };
  }, [craftId, reload]);

  return (
      <section className="cd-panel" aria-busy={loading}>
        <h2><Package size={21} aria-hidden="true" /> {heading}</h2>
        {loading ? (
            <p className="cd-empty" role="status">
              {tUI("public:artifactList.loadingData")}
            </p>
        ) : failed ? (
            <>
              <p className="cd-empty" role="status">
                {tUI("public:artifactDetail.unableToLoadDataPleaseTryAgain")}
              </p>
              <button type="button" className="btn-outline"
                      style={{ marginTop: 12 }} onClick={() => setReload((n) => n + 1)}>
                {tUI("common:retry")}
              </button>
            </>
        ) : artifacts.length ? (
            <>
              <div className="cd-villages">
                {artifacts.slice(0, 3).map((item) => (
                    <Link key={idOf(item._id) || item.slug} className="cd-village"
                          to={`${artifactPath}/${encodeURIComponent(item.slug || idOf(item._id))}`}>
                      <div className="cd-village-photo">
                        <Photo url={imageUrl(item.thumbnail) || list(item.images).map(imageUrl).find(Boolean) || ""}
                               alt={item.name} />
                      </div>
                      <div className="cd-village-content">
                        <strong>{item.name}</strong>
                        {item.period && <span>{item.period}</span>}
                      </div>
                      <ArrowRight size={17} aria-hidden="true" />
                    </Link>
                ))}
              </div>
              <Link className="cd-link"
                    style={{ display: "inline-flex", alignItems: "center", gap: 6, marginTop: 14, fontSize: ".88rem", fontWeight: 600 }}
                    to={`${artifactPath}?${new URLSearchParams({ craftId })}`}>
                {tUI("public:artifactList.viewAllArtifacts")}
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </>
        ) : (
            <p className="cd-empty">
              {tUI("public:artifactList.noArtifactsAreAvailableForTheCraftV1Yet", { v1: craftName })}
            </p>
        )}
      </section>
  );
}

// Đường dẫn chi tiết và breadcrumb dùng chung cho mọi vai trò.
export default function CraftDetail({
                                      craftPath = "/crafts",
                                      villagePath = "/villages",
                                      artifactPath = "/artifacts",
                                    }) {
  const { t: tUI } = useTranslation(["public", "common", "auth", "navbar"]);

  const { slug } = useParams();
  const location = useLocation();
  const pageRef = useRef(null);
  const [reload, setReload] = useState(0);
  const [rawResult, setResult] = useState(null);
  const result = useLocalizedHeritage(rawResult);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setResult(null);
    setError(null);
    window.scrollTo({ top: 0, behavior: "instant" });
    async function load() {
      try {
        const [craft, directories, villageResult] = await Promise.all([
          craftService.getDetail(slug),
          craftService.getPublicDirectories(),
          villageService
              .getAll()
              .then((data) => ({ data }))
              .catch(() => ({ failed: true })),
        ]);
        if (cancelled) return;
        const active = list(directories).filter(
            (d) => d && d.isActive !== false && idOf(d),
        );
        const roots = new Set(
            active.filter((d) => !idOf(d.parentId)).map(idOf),
        );
        const map = new Map(
            active
                .filter((d) => !idOf(d.parentId) || roots.has(idOf(d.parentId)))
                .map((d) => [idOf(d), d]),
        );
        const directory = map.get(idOf(craft?.directoryId));
        if (
            !craft ||
            craft.isPublished !== true ||
            craft.isDeleted === true ||
            !directory
        ) {
          setError({ notFound: true });
          return;
        }
        const villageMap = new Map(
            list(villageResult.data)
                .filter(Boolean)
                .map((v) => [idOf(v), v]),
        );
        // Chỉ hiển thị làng nghề xuất hiện trong API công khai.
        const villages = [...new Set(list(craft.villageIds).map(idOf))]
            .map((v) => villageMap.get(v))
            .filter(Boolean);
        const parent = map.get(idOf(directory.parentId));
        setResult({
          slug,
          craft,
          directory,
          parent,
          villages,
          villageError: !!villageResult.failed,
        });
      } catch (err) {
        if (!cancelled)
          setError({
            notFound: [400, 404].includes(err?.response?.status ?? err?.status),
            detail: apiErrorInfo(err, "", "public:craftDetail.unableToLoadCraftInformationPleaseTryAgain"),
          });
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [slug, reload]);

  const craft = result?.slug === slug
      ? result.craft
      : null;
  const directoryName = [result?.parent?.name, result?.directory?.name]
      .filter(Boolean)
      .join(" › ");
  const images = [
    ...new Set(list(craft?.images).map(imageUrl).filter(Boolean)),
  ];
  const steps = list(craft?.processSteps)
      .filter((s) => s && clean(s.title))
      .map((s, i) => ({ ...s, index: i }))
      .sort(
          (a, b) =>
              (Number(a.order) || 0) - (Number(b.order) || 0) || a.index - b.index,
      );
  const references = texts(craft?.sourceReferences);
  const villages = result?.villages || [];
  const locations = [
    ...new Set(villages.map((v) => v.province).filter(Boolean)),
  ];

  // Tự động chuyển đường dẫn ID cũ sang slug
  if (!loading && !error && craft?.slug && craft.slug !== slug) {
    return (
        <Navigate
            replace
            to={{
              pathname: `${craftPath}/${encodeURIComponent(craft.slug)}`,
              search: location.search,
              hash: location.hash,
            }}
        />
    );
  }
  return (
      <div ref={pageRef} className="container page-wrap cr-detail">
        <Link className="cd-back" to={craftPath}>
          <ArrowLeft size={18} />{" "}{tUI("public:craftDetail.backToTheCraftList")}
        </Link>
        {loading || (result && result.slug !== slug) ? (
            <Loading textKey="loadingDetail.craft" />
        ) : error || !craft ? (
            <section className="cd-panel cd-status" role="status">
              <h1>
                {error?.notFound
                    ? tUI("public:craftDetail.craftNotFound")
                    : tUI("public:craftDetail.unableToLoadInformation")}
              </h1>
              <p className="cd-empty">
                {error?.notFound
                    ? tUI("public:craftDetail.thisCraftDoesNotExistOrIsNotPubliclyAvailable")
                    : translateApiError(error?.detail, "", "public:craftDetail.pleaseTryAgain") || tUI("public:craftDetail.pleaseTryAgain")}
              </p>
              <div className="cd-status-actions">
                <Link className="btn-outline" to={craftPath}>
                  {tUI("public:craftDetail.backToCrafts")}
                </Link>
                {!error?.notFound && (
                    <button
                        className="btn-outline"
                        type="button"
                        onClick={() => setReload((n) => n + 1)}
                    >
                      <RotateCcw size={16} />{" "}{tUI("common:retry")}
                    </button>
                )}
              </div>
            </section>
        ) : (
            <>
              <ScrollProgress targetRef={pageRef} />
              <nav className="cd-breadcrumb" aria-label={tUI("public:craftDetail.breadcrumb")}>
                <Link to={craftPath}>{tUI("navbar:crafts")}</Link>
                <ChevronRight size={14} />
                <span aria-current="page">{craft.name}</span>
              </nav>
              <header className="cd-heading">
                <Link
                    className="cd-category"
                    to={`${craftPath}?category=${encodeURIComponent(result.directory.slug || idOf(result.directory))}`}
                >
                  <FolderTree size={16} />
                  {directoryName}
                </Link>
                <div className="favorite-detail-heading">
                  <h1>{craft.name}</h1>
                  <FavoriteButton type="CRAFT" id={craft._id} />
                </div>
                {locations.length > 0 && (
                    <div className="cd-meta">
                      <MapPin size={17} />
                      {locations.join(" · ")}
                    </div>
                )}
              </header>
              <div className="cd-layout">
                <div className="cd-main">
                  <Gallery
                      key={slug}
                      images={images}
                      name={craft.name}
                  />
                  <TextSection title={tUI("public:craftDetail.aboutTheCraft")} value={craft.description} />
                  <TextSection
                      title={tUI("public:craftDetail.originsAndDevelopment")}
                      icon={BookOpen}
                      value={craft.history}
                  />
                  <section className="cd-panel">
                    <h2>
                      <Layers3 size={21} />{" "}{tUI("public:craftDetail.craftingProcess")}
                    </h2>
                    {steps.length ? (
                        <ol className="cd-steps">
                          {steps.map((step, i) => (
                              <ScrollReveal
                                  as="li"
                                  variant="timeline"
                                  className="cd-step"
                                  key={step._id || step.index}
                              >
                                <span className="cd-step-no">{i + 1}</span>
                                <div>
                                  <h3>{step.title}</h3>
                                  {clean(step.description) && (
                                      <p className="cd-prose">{step.description}</p>
                                  )}
                                  {imageUrl(step.imageUrl) && (
                                      <div className="cd-step-image">
                                        <Photo
                                            url={imageUrl(step.imageUrl)}
                                            alt={step.title}
                                        />
                                      </div>
                                  )}
                                </div>
                              </ScrollReveal>
                          ))}
                        </ol>
                    ) : (
                        <p className="cd-empty">
                          {tUI("public:craftDetail.theCraftingProcessIsBeingUpdated")}
                        </p>
                    )}
                  </section>
                  <MotionAccordion className="cd-panel" title={tUI("public:artifactDetail.references")} icon={BookOpen}>
                    {references.length ? (
                        <ul className="cd-references">
                          {references.map((ref, i) => (
                              <li key={i}>
                                {referenceUrl(ref) ? (
                                    <a
                                        className="cd-link"
                                        href={referenceUrl(ref)}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    >
                                      {ref} <ExternalLink size={13} aria-hidden="true" />
                                    </a>
                                ) : (
                                    ref
                                )}
                              </li>
                          ))}
                        </ul>
                    ) : (
                        <p className="cd-empty">{tUI("public:craftDetail.referencesAreBeingUpdated")}</p>
                    )}
                  </MotionAccordion>
                </div>
                <aside
                    className="cd-aside"
                    aria-label={`${tUI("public:craftDetail.craftInformationAndRelatedVillages")} · ${tUI("public:artifactDetail.artifactsFromTheSameCraft")}`}
                >
                  <TagSection
                      title={tUI("public:artifactDetail.materials")}
                      icon={Layers3}
                      values={craft.materials}
                      craftPath={craftPath}
                      filterKey="material"
                  />
                  <TagSection
                      title={tUI("public:craftDetail.toolsUsed")}
                      icon={Hammer}
                      values={craft.tools}
                      craftPath={craftPath}
                      filterKey="tool"
                  />
                  <section className="cd-panel">
                    <h2>
                      <MapPin size={21} />{" "}{tUI("public:artifactDetail.relatedCraftVillage")}
                    </h2>
                    {result.villageError ? (
                        <>
                          <p className="cd-empty">
                            {tUI("public:craftDetail.unableToLoadTheVillageList")}
                          </p>
                          <button
                              type="button"
                              className="btn-outline"
                              style={{ marginTop: 12 }}
                              onClick={() => setReload((n) => n + 1)}
                          >
                            {tUI("common:retry")}
                          </button>
                        </>
                    ) : villages.length ? (
                        <div className="cd-villages">
                          {villages.map((v) => {
                            const content = (
                                <>
                                  <div className="cd-village-photo">
                                    <Photo
                                        url={imageUrl(v.mainImage || v.thumbnail)}
                                        alt={v.name}
                                    />
                                  </div>
                                  <div className="cd-village-content">
                                    <strong>{v.name}</strong>
                                    <span>
                              {[v.commune, v.province]
                                  .filter(Boolean)
                                  .join(", ")}
                            </span>
                                  </div>
                                  {v.slug && <ArrowRight size={17} />}
                                </>
                            );
                            return v.slug ? (
                                <Link
                                    key={idOf(v)}
                                    className="cd-village"
                                    to={`${villagePath}/${encodeURIComponent(v.slug)}`}
                                >
                                  {content}
                                </Link>
                            ) : (
                                <div key={idOf(v)} className="cd-village">
                                  {content}
                                </div>
                            );
                          })}
                        </div>
                    ) : (
                        <p className="cd-empty">
                          {tUI("public:craftDetail.noPublishedCraftVillagesAreLinkedYet")}
                        </p>
                    )}
                  </section>
                  <RelatedArtifacts
                      key={idOf(craft._id)}
                      craftId={idOf(craft._id)}
                      craftName={craft.name}
                      artifactPath={artifactPath}
                  />
                </aside>
              </div>
            </>
        )}
      </div>
  );
}
