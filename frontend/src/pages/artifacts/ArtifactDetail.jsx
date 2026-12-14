import { useLocalizedHeritage } from "../../i18n/heritageData";
import { translateApiError, apiErrorInfo, useApiErrorState } from "../../i18n/apiErrors";
import { useTranslation } from "react-i18next";
import uiI18n from "../../i18n/index.js";
import FavoriteButton from "../../components/FavoriteButton";
import RichTextContent from "../../components/richtext/RichTextContent";
// CHI TIẾT HIỆN VẬT CÔNG KHAI
import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useLocation, useParams } from "react-router-dom";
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
  fallback = uiI18n.t("public:artifactDetail.unableToLoadDataPleaseTryAgain"),
) => translateApiError(error, fallback, "");
function ArtifactImage({ image, alt, className = "" }) {
  const { t: tUI } = useTranslation(["public", "common", "auth", "navbar"]);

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
          alt={alt || tUI("public:artifactDetail.handcraftedArtifact")}
          onError={() => setBroken(true)}
          loading="lazy"
        />
      ) : (
        <span className="ar-no-image">
          <ImageOff size={26} aria-hidden="true" />
          {tUI("public:artifactDetail.noImageAvailable")}
        </span>
      )}
    </div>
  );
}
function ErrorNotice({ message, onRetry }) {
  const { t: tUI } = useTranslation(["public", "common", "auth", "navbar"]);

  return message ? (
    <div className="ar-error" role="alert">
      {message}
      {onRetry && (
        <button className="btn-outline" type="button" onClick={onRetry}>
          {tUI("common:retry")}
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
  useTranslation(["public", "common", "auth", "navbar"]);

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
  const { t: tUI } = useTranslation(["public", "common", "auth", "navbar"]);

  const pageRef = useRef(null);
  const location = useLocation();
  const [rawItem, setItem] = useState(null),
    [rawRelated, setRelated] = useState([]),
    [index, setIndex] = useState(0),
    [error, setError] = useApiErrorState(""),
    [loading, setLoading] = useState(true);
  const item = useLocalizedHeritage(rawItem);
  const related = useLocalizedHeritage(rawRelated);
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
      setError(apiErrorInfo(e, "", ""));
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
        <RichTextContent className="ar-text" value={value}/>
      </MotionAccordion>
    ) : null;
  const refLink = (s) => /^https?:\/\/[^\s]+$/i.test(s);
  return (
    <main ref={pageRef} className="container page-wrap ar-page ar-detail-page">
      <Link className="ar-row ar-link" to={artifactPath}>
        <ArrowLeft size={17} />{" "}{tUI("public:artifactDetail.backToTheGallery")}
      </Link>
      <ErrorNotice message={error} onRetry={load} />
      {item && (
        <>
          <ScrollProgress targetRef={pageRef} />
          <div className="ar-heading ar-detail-heading">
            <div>
              <p className="ar-link">{item.craftName || tUI("public:artifactDetail.handcraftedArtifact")}</p>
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
                    alt={tUI("public:artifactDetail.v1ImageV2", { v1: item.name, v2: index + 1 })}
                    fallback={
                      <span className="ar-no-image">
                        <ImageOff size={26} aria-hidden="true" />
                        {tUI("public:artifactDetail.noImageAvailable")}
                      </span>
                    }
                  />
                </div>
                {item.images?.length > 1 && (
                  <div className="ar-thumbs">
                    {item.images.map((image, i) => (
                      <button
                        key={i}
                        type="button"
                        className="ar-thumb-btn"
                        aria-label={uiI18n.t("public:artifactDetail.viewImageV1", { v1: i + 1 })}
                        aria-pressed={i === index}
                        onClick={() => setIndex(i)}
                      >
                        <ArtifactImage
                          image={image}
                          alt={uiI18n.t("public:artifactDetail.v1ImageV2", { v1: item.name, v2: i + 1 })}
                        />
                      </button>
                    ))}
                  </div>
                )}
              </section>
              {textSection(tUI("public:artifactDetail.aboutTheArtifact"), item.description)}
              {textSection(tUI("public:artifactDetail.culturalSignificance"), item.culturalMeaning)}
              {textSection(tUI("public:artifactDetail.craftingTechniques"), item.technique)}
              {item.sourceReferences?.length > 0 && (
                <MotionAccordion
                  className="form-card ar-panel"
                  title={tUI("public:artifactDetail.references")}
                >
                  <ul>
                    {item.sourceReferences.map((s, i) => (
                      <li key={i} className="ar-reference-item">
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
                <h2>{tUI("public:artifactDetail.artifactProfile")}</h2>
                <dl className="ar-facts">
                  {[
                    [tUI("common:roles.ARTISAN"), item.artisanName],
                    [tUI("public:artifactDetail.datePeriod"), item.period],
                    [tUI("public:artifactDetail.dimensions"), item.dimensions],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{value || uiI18n.t("public:artifactDetail.noInformationAvailable")}</dd>
                    </div>
                  ))}
                </dl>
              </section>
              <section className="form-card ar-panel">
                <h2>{tUI("public:artifactDetail.materials")}</h2>
                {item.materials?.length ? (
                  <>
                    <p className="ar-muted">
                      {tUI("public:artifactDetail.selectAMaterialToSeeArtifactsMadeWithIt")}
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
                  <p className="ar-muted">{tUI("public:artifactDetail.noInformationAvailable_37d47")}</p>
                )}
              </section>
              {item.craftId?._id && (
                <section className="form-card ar-panel">
                  <h3>{tUI("public:artifactDetail.relatedCraft")}</h3>
                  <p>{item.craftId.name}</p>
                  <Link
                    className="ar-row ar-link"
                    to={`${craftPath}/${encodeURIComponent(
                      item.craftId.slug || item.craftId._id,
                    )}`}
                  >
                    {tUI("public:artifactDetail.exploreTheCraft")}{" "}<ArrowRight size={15} />
                  </Link>
                </section>
              )}
              {item.villageId?.slug && (
                <section className="form-card ar-panel">
                  <h3>{tUI("public:artifactDetail.relatedCraftVillage")}</h3>
                  <p>{item.villageId.name}</p>
                  <Link
                    className="ar-row ar-link"
                    to={`${villagePath}/${item.villageId.slug}`}
                  >
                    {tUI("public:artifactDetail.exploreTheVillage")}{" "}<ArrowRight size={15} />
                  </Link>
                </section>
              )}
            </aside>
          </div>
          {related.length > 0 && (
            <section className="ar-related-section">
              <h2 className="ar-related-heading">{tUI("public:artifactDetail.artifactsFromTheSameCraft")}</h2>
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
                      <span className="ar-link">{uiI18n.t("public:artifactDetail.learnMore")}</span>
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
