import FavoriteButton from "../../components/FavoriteButton";
import RichTextContent from "../../components/richtext/RichTextContent";
// CHI TIẾT HIỆN VẬT CÔNG KHAI
import { useEffect, useRef, useState } from "react";
import {
  Link,
  Navigate,
  useLocation,
  useParams,
} from "react-router-dom";
import { ArrowLeft, ArrowRight, ImageOff } from "lucide-react";
import Loading from "../../components/Loading";
import CrossfadeImage from "../../components/motion/CrossfadeImage";
import ScrollProgress from "../../components/motion/ScrollProgress";
import MotionAccordion from "../../components/motion/MotionAccordion";
import {
  artifactService,
  artifactImageUrl,
} from "../../services/artifactService";
// CSS riêng theo cách tổ chức của CraftList/CraftDetail; không sửa index.css.
const artifactStyles = `
.ar-page { --ar-accent: var(--primary, #a84b2b); --ar-border: var(--border, #e5d5c5); --ar-muted: var(--text-muted, #786557); color: var(--text-dark, #261810); }
.ar-page *, .ar-page *::before, .ar-page *::after { box-sizing: border-box; }
.ar-page h1, .ar-page h2, .ar-page h3, .ar-page h4 { margin: 0; }
.ar-page p { overflow-wrap: anywhere; }
.ar-page .ar-heading { display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; margin-bottom: 22px; }
.ar-page .ar-muted { color: var(--ar-muted); font-size: 14px; }
.ar-page .ar-heading p { margin: 7px 0 0; }
.ar-page .ar-panel { display: block; background: var(--card-bg, #fff); border: 1px solid var(--ar-border); border-radius: 16px; padding: 18px; margin-bottom: 18px; min-width: 0; }
.ar-page .ar-row { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.ar-page .ar-error { border: 1px solid var(--cr-danger-border); border-radius: 10px; color: var(--cr-danger-a1261c); background: var(--cr-danger-bg-fff4f2); padding: 12px 14px; margin-bottom: 14px; display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
.ar-page .ar-image { position: relative; aspect-ratio: 4/3; border-radius: 9px; overflow: hidden; display: grid; place-items: center; background: var(--image-bg); }
.ar-page .ar-image img { width: 100%; height: 100%; position: absolute; inset: 0; object-fit: cover; display: block; }
.ar-page .ar-no-image { display: grid; justify-items: center; gap: 4px; font-size: 12px; color: var(--text-muted-92765e); padding: 6px; text-align: center; }
.ar-page table { width: 100%; border-collapse: collapse; text-align: left; min-width: 740px; }
.ar-page th, .ar-page td { padding: 12px 14px; border-bottom: 1px solid var(--ar-border); vertical-align: middle; }
.ar-page th { background: var(--cr-surface-soft-f5efe9); font-size: 13px; }
.ar-page .ar-gallery { grid-template-columns: repeat(auto-fill,minmax(min(100%,310px),1fr)); }
.ar-page .ar-card { display: flex; flex-direction: column; color: inherit; text-decoration: none; min-width: 0; }
.ar-page .ar-card .ar-image { border-radius: 0; height: 210px; aspect-ratio: auto; }
.ar-page .ar-card-body { display: flex; flex-direction: column; gap: 8px; flex: 1; min-width: 0; overflow-wrap: anywhere; }
.ar-page .ar-card-body p { margin: 0; line-height: 1.55; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.ar-page .ar-link { color: var(--ar-accent); font-size: 14px; font-weight: 600; text-decoration: none; }
.ar-page .ar-detail-grid { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); gap: 22px; align-items: start; }
.ar-page .ar-hero-image {
  aspect-ratio: var(--image-ratio-artifact);
  background: var(--image-bg);
  border-radius: var(--image-radius);
}

.ar-page .ar-hero-image img {
  object-fit: contain;
  object-position: center;
}
.ar-page .ar-thumbs { display: grid; grid-template-columns: repeat(auto-fill,minmax(76px,1fr)); gap: 8px; margin-top: 10px; }
.ar-page .ar-thumb-btn { padding: 2px; border: 2px solid transparent; border-radius: 8px; background: transparent; cursor: pointer; }
.ar-page .ar-thumb-btn[aria-pressed=true] { border-color: var(--ar-accent); }
.ar-page .ar-text { white-space: pre-wrap; line-height: 1.8; margin-bottom: 0; }
.ar-page .ar-facts { display: grid; gap: 12px; margin: 14px 0 0; }
.ar-page .ar-facts dt { font-size: 12px; color: var(--ar-muted); }
.ar-page .ar-facts dd { margin: 3px 0 0; overflow-wrap: anywhere; }
.ar-page fieldset { border: 0; padding: 0; margin: 0; min-width: 0; }
.ar-page button:disabled { cursor: not-allowed; opacity: .6; }
.ar-page button:focus-visible, .ar-page a:focus-visible, .ar-page select:focus-visible { outline: 2px solid var(--ar-accent); outline-offset: 3px; }
@media (max-width: 750px) { .ar-page .ar-detail-grid { grid-template-columns: minmax(0, 1fr); } .ar-page .ar-panel { padding: 13px; } .ar-page .ar-table-wrap { padding: 0; } }
@media(prefers-reduced-motion:reduce){ .ar-page .ar-card { transition:none; } }
.ar-page .ar-tag {display:inline-flex;align-items:center;gap:7px;padding:8px 12px;border:1px solid var(--border-e5d5c5);border-radius:999px;background:var(--cr-surface-soft-f7f1ea);color:var(--primary-78452b);font:inherit;font-size:13px;text-decoration:none;cursor:pointer;max-width:100%;overflow-wrap:anywhere;}
.ar-page .ar-tag:hover,.ar-page .ar-tag:focus-visible {background:var(--cr-surface-hover-eadbc9);border-color:#a64b2a;color:var(--text-dark-633c27);}
`;
// Các hàm và component nhỏ chỉ sử dụng trong trang này.
const idOf = (value) => String(value?._id ?? value ?? "");
const errorText = (
  error,
  fallback = "Không thể tải dữ liệu. Vui lòng thử lại.",
) => error?.response?.data?.message || error?.message || fallback;
function ArtifactImage({ image, alt, className = "" }) {
  const [url, setUrl] = useState("");
  const [broken, setBroken] = useState(false);
  useEffect(() => {
    setBroken(false);
    if (typeof image === "string" || !image) {
      setUrl(artifactImageUrl(image));
      return;
    }
    const preview = URL.createObjectURL(image);
    setUrl(preview);
    return () => URL.revokeObjectURL(preview);
  }, [image]);
  return (
    <div className={`ar-image ${className}`}>
      {url && !broken ? (
        <img
          src={url}
          alt={alt || "Hiện vật thủ công"}
          onError={() => setBroken(true)}
          loading="lazy"
        />
      ) : (
        <span className="ar-no-image">
          <ImageOff size={26} aria-hidden="true" />
          Chưa có ảnh
        </span>
      )}
    </div>
  );
}
function ErrorNotice({ message, onRetry }) {
  return message ? (
    <div className="ar-error" role="alert">
      {message}
      {onRetry && (
        <button className="btn-outline" type="button" onClick={onRetry}>
          Thử lại
        </button>
      )}
    </div>
  ) : null;
}
export default function ArtifactDetail({
  artifactPath = "/artifacts",
  craftPath = "/crafts",
  villagePath = "/user/villages",
}) {
  const { id, slug } = useParams();
  const key = id || slug;
  return (
    <ArtifactProfile
      key={key}
      id={key}
      artifactPath={artifactPath}
      craftPath={craftPath}
      villagePath={villagePath}
    />
  );
}
function ArtifactProfile({ id, artifactPath, craftPath, villagePath }) {
  const pageRef = useRef(null);
  const location = useLocation();
  const [item, setItem] = useState(null),
    [related, setRelated] = useState([]),
    [index, setIndex] = useState(0),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true);
  const load = async () => {
    setLoading(true);
    setError("");
    setRelated([]);
    setIndex(0);
    try {
      const a = await artifactService.getDetail(id);
      setItem(a);
      try {
        const rows = await artifactService.getPublic();
        setRelated(
          rows
            .filter(
              (x) =>
                idOf(x._id) !== idOf(a._id) &&
                idOf(x.craftId) === idOf(a.craftId),
            )
            .slice(0, 3),
        );
      } catch {
        /* Không làm hỏng trang chi tiết nếu API gợi ý lỗi. */
      }
    } catch (e) {
      setItem(null);
      setError(errorText(e));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    void load();
    window.scrollTo(0, 0);
  }, []);
// Tự động chuyển đường dẫn ID cũ sang slug
  if (!error && item?.slug && item.slug !== id) {
    return (
        <Navigate
            replace
            to={{
              pathname: `${artifactPath}/${encodeURIComponent(item.slug)}`,
              search: location.search,
              hash: location.hash,
            }}
        />
    );
  }
  const textSection = (title, value) =>
    value ? (
      <MotionAccordion className="form-card ar-panel" title={title}>
        <RichTextContent className="ar-text" value={value} />
      </MotionAccordion>
    ) : null;
  const refLink = (s) => /^https?:\/\/[^\s]+$/i.test(s);
  return (
    <main ref={pageRef} className="container page-wrap ar-page">
      <style>{artifactStyles}</style>
      <Link className="ar-row ar-link" to={artifactPath}>
        <ArrowLeft size={17} /> Quay lại phòng trưng bày
      </Link>
      <ErrorNotice message={error} onRetry={load} />
      {item && (
        <>
          <ScrollProgress targetRef={pageRef} />
          <div className="ar-heading" style={{ marginTop: 18 }}>
            <div>
              <p className="ar-link">{item.craftName || "Hiện vật thủ công"}</p>
              <div className="favorite-detail-heading">
                <h1>{item.name}</h1>
                <FavoriteButton type="ARTIFACT" id={item._id} />
              </div>
              <p className="ar-muted">
                {[item.artisanName, item.period, item.villageId?.name]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
          </div>
          <div className="ar-detail-grid">
            <div>
              <section className="form-card ar-panel">
                <div className="ar-image ar-hero-image">
                  <CrossfadeImage
                    src={artifactImageUrl(item.images?.[index])}
                    alt={`${item.name} – ảnh ${index + 1}`}
                    fallback={<span className="ar-no-image"><ImageOff size={26} aria-hidden="true" />Chưa có ảnh</span>}
                  />
                </div>
                {item.images?.length > 1 && (
                  <div className="ar-thumbs">
                    {item.images.map((image, i) => (
                      <button
                        key={i}
                        type="button"
                        className="ar-thumb-btn"
                        aria-label={`Xem ảnh ${i + 1}`}
                        aria-pressed={i === index}
                        onClick={() => setIndex(i)}
                      >
                        <ArtifactImage
                          image={image}
                          alt={`${item.name} – ảnh ${i + 1}`}
                        />
                      </button>
                    ))}
                  </div>
                )}
              </section>
              {textSection("Giới thiệu hiện vật", item.description)}
              {textSection("Ý nghĩa văn hóa", item.culturalMeaning)}
              {textSection("Kỹ thuật chế tác", item.technique)}
              {item.sourceReferences?.length > 0 && (
                <MotionAccordion className="form-card ar-panel" title="Nguồn tư liệu tham khảo">
                  <ul>
                    {item.sourceReferences.map((s, i) => (
                      <li
                        key={i}
                        style={{ overflowWrap: "anywhere", marginBottom: 7 }}
                      >
                        {refLink(s) ? (
                          <a
                            className="ar-link"
                            href={s}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {s}
                          </a>
                        ) : (
                          s
                        )}
                      </li>
                    ))}
                  </ul>
                </MotionAccordion>
              )}
            </div>
            <aside>
              <section className="form-card ar-panel">
                <h2>Hồ sơ hiện vật</h2>
                <dl className="ar-facts">
                  {[
                    ["Nghệ nhân", item.artisanName],
                    ["Niên đại / thời kỳ", item.period],
                    ["Kích thước", item.dimensions],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{value || "Chưa có thông tin"}</dd>
                    </div>
                  ))}
                </dl>
              </section>
              <section className="form-card ar-panel">
                <h2>Nguyên liệu</h2>
                {item.materials?.length ? (
                  <>
                    <p className="ar-muted">
                      Chọn nguyên liệu để xem các hiện vật cùng sử dụng.
                    </p>
                    <div className="ar-row">
                      {[...new Set(item.materials)].map((value) => (
                        <Link
                          key={value}
                          className="ar-tag"
                          to={`${artifactPath}?${new URLSearchParams({ material: value })}`}
                        >
                          {value}
                          <ArrowRight size={13} />
                        </Link>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="ar-muted">Chưa có thông tin.</p>
                )}
              </section>
              {item.craftId?._id && (
                <section className="form-card ar-panel">
                  <h3>Nghề thủ công liên quan</h3>
                  <p>{item.craftId.name}</p>
                  <Link
                    className="ar-row ar-link"
                    to={`${craftPath}/${encodeURIComponent(
                        item.craftId.slug || item.craftId._id
                    )}`}
                  >
                    Khám phá nghề <ArrowRight size={15} />
                  </Link>
                </section>
              )}
              {item.villageId?.slug && (
                <section className="form-card ar-panel">
                  <h3>Làng nghề liên quan</h3>
                  <p>{item.villageId.name}</p>
                  <Link
                    className="ar-row ar-link"
                    to={`${villagePath}/${item.villageId.slug}`}
                  >
                    Khám phá làng nghề <ArrowRight size={15} />
                  </Link>
                </section>
              )}
            </aside>
          </div>
          {related.length > 0 && (
            <section style={{ marginTop: 20 }}>
              <h2 style={{ marginBottom: 14 }}>Hiện vật cùng nghề</h2>
              <div className="cards-grid ar-gallery">
                {related.map((x) => (
                    <div className="favorite-card-wrap" key={x._id}>
                      <Link
                        to={`${artifactPath}/${encodeURIComponent(x.slug || x._id)}`}
                        className="heritage-card ar-card"
                    >
                    <ArtifactImage
                      image={x.images?.[0]}
                      alt={x.name}
                      className="card-thumb"
                    />
                    <div className="card-body ar-card-body">
                      <h3>{x.name}</h3>
                      <span className="ar-link">Tìm hiểu thêm →</span>
                    </div>
                  </Link>
                      <FavoriteButton type="ARTIFACT" id={x._id} />
                    </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </main>
  );
}
