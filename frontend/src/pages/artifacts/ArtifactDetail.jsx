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
import "./ArtifactDetail.css";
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
            <p className="ar-text">{value}</p>
          </MotionAccordion>
      ) : null;
  const refLink = (s) => /^https?:\/\/[^\s]+$/i.test(s);
  return (
      <main ref={pageRef} className="container page-wrap ar-page ar-detail-page">
        <Link className="ar-row ar-link" to={artifactPath}>
          <ArrowLeft size={17} /> Quay lại phòng trưng bày
        </Link>
        <ErrorNotice message={error} onRetry={load} />
        {item && (
            <>
              <ScrollProgress targetRef={pageRef} />
              <div className="ar-heading ar-detail-heading">
                <div>
                  <p className="ar-link">{item.craftName || "Hiện vật thủ công"}</p>
                  <h1>{item.name}</h1>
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
                                  className="ar-reference-item"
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
                  <section className="ar-related-section">
                    <h2 className="ar-related-heading">Hiện vật cùng nghề</h2>
                    <div className="cards-grid ar-gallery">
                      {related.map((x) => (
                          <Link
                              to={`${artifactPath}/${encodeURIComponent(x.slug || x._id)}`}
                              className="heritage-card ar-card"
                              key={x._id}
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
                      ))}
                    </div>
                  </section>
              )}
            </>
        )}
      </main>
  );
}
