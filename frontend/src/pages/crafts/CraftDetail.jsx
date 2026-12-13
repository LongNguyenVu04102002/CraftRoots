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
} from "lucide-react";
import { craftService } from "../../services/craftService";
import { villageService } from "../../services/villageService";
import api from "../../services/api";
import Loading from "../../components/Loading";
import ScrollReveal from "../../components/motion/ScrollReveal";
import CrossfadeImage from "../../components/motion/CrossfadeImage";
import ScrollProgress from "../../components/motion/ScrollProgress";
import MotionAccordion from "../../components/motion/MotionAccordion";
import "./CraftDetail.css";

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
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [url]);
  if (!url || failed)
    return (
        <div className="cd-placeholder">
          <ImageOff size={28} aria-hidden="true" />
          <span>Chưa có hình ảnh</span>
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
  const [index, setIndex] = useState(0);
  const current = Math.min(index, Math.max(images.length - 1, 0));
  const move = (delta) =>
      setIndex((current + delta + images.length) % images.length);
  return (
      <section
          className="cd-gallery"
          aria-label="Thư viện hình ảnh nghề thủ công"
      >
        <div className="cd-cover">
          <CrossfadeImage
              src={images[current]}
              alt={`${name} – ảnh ${current + 1}`}
              imageClassName="cd-photo"
              fallback={<Photo url="" alt="" />}
          />
          {images.length > 1 && (
              <>
                <button
                    type="button"
                    className="cd-arrow cd-prev"
                    aria-label="Ảnh trước"
                    onClick={() => move(-1)}
                >
                  <ChevronLeft size={22} />
                </button>
                <button
                    type="button"
                    className="cd-arrow cd-next"
                    aria-label="Ảnh tiếp theo"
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
            <div className="cd-thumbs" aria-label="Chọn ảnh">
              {images.map((url, i) => (
                  <button
                      type="button"
                      key={url}
                      className="cd-thumb"
                      aria-label={`Xem ảnh ${i + 1}`}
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
  return (
      <MotionAccordion className="cd-panel" title={title} icon={Icon}>
        {clean(value) ? (
            <p className="cd-prose">{value}</p>
        ) : (
            <p className="cd-empty">Thông tin đang được cập nhật.</p>
        )}
      </MotionAccordion>
  );
}

function TagSection({ title, icon: Icon, values, craftPath, filterKey }) {
  const items = [...new Set(texts(values))];
  const label = filterKey === "material" ? "nguyên liệu" : "công cụ";
  return (
      <section className="cd-panel">
        <h2>
          <Icon size={20} aria-hidden="true" />
          {title}
        </h2>
        {items.length ? (
            <>
              <p className="cd-tag-hint">
                Chọn một {label} để khám phá các nghề cùng sử dụng.
              </p>
              <ul className="cd-tags">
                {items.map((value) => (
                    <li key={value}>
                      <Link
                          className="cd-tag-link"
                          to={`${craftPath}?${filterKey}=${encodeURIComponent(value)}`}
                          aria-label={`Xem các nghề sử dụng ${label}: ${value}`}
                          title={`Xem các nghề sử dụng ${value}`}
                      >
                        <span>{value}</span>
                        <ArrowRight size={13} aria-hidden="true" />
                      </Link>
                    </li>
                ))}
              </ul>
            </>
        ) : (
            <p className="cd-empty">Thông tin đang được cập nhật.</p>
        )}
      </section>
  );
}

// craftPath và villagePath được truyền từ AppRoutes để dùng chung cho các vai trò.
export default function CraftDetail({
                                      craftPath = "/crafts",
                                      villagePath = "/user/villages",
                                    }) {
  const { slug } = useParams();
  const location = useLocation();
  const pageRef = useRef(null);
  const [reload, setReload] = useState(0);
  const [result, setResult] = useState(null);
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
            message: "Không thể tải thông tin nghề thủ công. Vui lòng thử lại.",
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
          <ArrowLeft size={18} /> Quay lại danh sách nghề
        </Link>
        {loading || (result && result.slug !== slug) ? (
            <Loading text="Đang tải chi tiết nghề thủ công..." />
        ) : error || !craft ? (
            <section className="cd-panel cd-status" role="status">
              <h1>
                {error?.notFound
                    ? "Không tìm thấy nghề thủ công"
                    : "Không thể tải thông tin"}
              </h1>
              <p className="cd-empty">
                {error?.notFound
                    ? "Nghề này không tồn tại hoặc hiện không được công khai."
                    : error?.message || "Vui lòng thử lại."}
              </p>
              <div className="cd-status-actions">
                <Link className="btn-outline" to={craftPath}>
                  Về danh sách nghề
                </Link>
                {!error?.notFound && (
                    <button
                        className="btn-outline"
                        type="button"
                        onClick={() => setReload((n) => n + 1)}
                    >
                      <RotateCcw size={16} /> Thử lại
                    </button>
                )}
              </div>
            </section>
        ) : (
            <>
              <ScrollProgress targetRef={pageRef} />
              <nav className="cd-breadcrumb" aria-label="Đường dẫn trang">
                <Link to={craftPath}>Nghề thủ công</Link>
                <ChevronRight size={14} />
                <span aria-current="page">{craft.name}</span>
              </nav>
              <header className="cd-heading">
                <Link
                    className="cd-category"
                    to={`${craftPath}?category=${encodeURIComponent(idOf(result.directory))}`}
                >
                  <FolderTree size={16} />
                  {directoryName}
                </Link>
                <h1>{craft.name}</h1>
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
                  <TextSection title="Giới thiệu nghề" value={craft.description} />
                  <TextSection
                      title="Lịch sử hình thành và phát triển"
                      icon={BookOpen}
                      value={craft.history}
                  />
                  <section className="cd-panel">
                    <h2>
                      <Layers3 size={21} /> Quy trình chế tác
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
                          Quy trình chế tác đang được cập nhật.
                        </p>
                    )}
                  </section>
                  <MotionAccordion className="cd-panel" title="Nguồn tư liệu tham khảo" icon={BookOpen}>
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
                        <p className="cd-empty">Nguồn tư liệu đang được cập nhật.</p>
                    )}
                  </MotionAccordion>
                </div>
                <aside
                    className="cd-aside"
                    aria-label="Thông tin nghề và làng nghề liên quan"
                >
                  <TagSection
                      title="Nguyên liệu"
                      icon={Layers3}
                      values={craft.materials}
                      craftPath={craftPath}
                      filterKey="material"
                  />
                  <TagSection
                      title="Công cụ sử dụng"
                      icon={Hammer}
                      values={craft.tools}
                      craftPath={craftPath}
                      filterKey="tool"
                  />
                  <section className="cd-panel">
                    <h2>
                      <MapPin size={21} /> Làng nghề liên quan
                    </h2>
                    {result.villageError ? (
                        <>
                          <p className="cd-empty">
                            Chưa tải được danh sách làng nghề.
                          </p>
                          <button
                              type="button"
                              className="btn-outline cd-village-retry"
                              onClick={() => setReload((n) => n + 1)}
                          >
                            Thử lại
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
                          Chưa có làng nghề công khai được liên kết.
                        </p>
                    )}
                  </section>
                </aside>
              </div>
            </>
        )}
      </div>
  );
}
