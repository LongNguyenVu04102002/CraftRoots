import { useLocalizedHeritage } from "../../i18n/heritageData";
import { useTranslation } from "react-i18next";
import FavoriteButton from "../../components/FavoriteButton";
import RichTextContent from "../../components/richtext/RichTextContent";
// TRANG CHI TIẾT LÀNG NGHỀ
// Hiển thị lịch sử, địa chỉ, mô tả và ảnh đại diện.
import { useEffect, useRef, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { MapPin, Landmark, ArrowLeft } from "lucide-react";
import { villageService } from "../../services/villageService";
import Loading from "../../components/Loading";
import ScrollReveal from "../../components/motion/ScrollReveal";
import ScrollProgress from "../../components/motion/ScrollProgress";
import MotionAccordion from "../../components/motion/MotionAccordion";

export default function VillageDetail({ backPath = "/user/villages" }) {
  const { t: tUI } = useTranslation(["public", "common", "auth", "navbar"]);

  const { slug } = useParams();
  const pageRef = useRef(null);
  const [rawVillage, setVillage] = useState(null);
  const village = useLocalizedHeritage(rawVillage);
  const [error, setError] = useState(false);

  useEffect(() => {
    setError(false);
    villageService
      .getBySlug(slug)
      .then(setVillage)
      .catch(() => setError(true));
  }, [slug]);

  if (error) {
    return (
      <div className="container page-wrap" style={{ textAlign: "center" }}>
        <h2>{tUI("public:villageDetail.craftVillageNotFound")}</h2>
        <Link to={backPath} className="btn-primary">
          {tUI("public:villageDetail.backToTheVillageList")}
        </Link>
      </div>
    );
  }

  if (!village) return <Loading textKey="loadingDetail.village" />;

  return (
    <div ref={pageRef} className="container page-wrap detail-page">
      <ScrollProgress key={slug} targetRef={pageRef} />
      <Link
        to={backPath}
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "6px",
          color: "var(--primary)",
          fontWeight: 600,
          textDecoration: "none",
        }}
      >
        <ArrowLeft size={16} />{" "}{tUI("public:villageDetail.backToTheVillageList")}
      </Link>

      {/* Khối thông tin tổng quan 2 cột */}
      <div className="detail-hero">
        <img
          src={village.thumbnail}
          alt={village.name}
          className="detail-cover"
        />

        <div className="detail-intro">
          <div className="favorite-detail-heading">
            <h1 style={{ margin: 0, fontSize: "1.95rem" }}>{village.name}</h1>
            <FavoriteButton type="VILLAGE" id={village._id} />
          </div>

          <div
            className="spec-box"
            style={{ display: "flex", flexDirection: "column", gap: "8px" }}
          >
            <p
              style={{
                margin: 0,
                display: "flex",
                alignItems: "center",
                gap: "8px",
              }}
            >
              <MapPin size={16} color="var(--primary)" />
              <span>
                <strong>{tUI("public:villageDetail.provinceCity")}</strong> {village.province}
                {village.commune ? ` — ${village.commune}` : ""}
              </span>
            </p>
            {village.address && (
              <p
                style={{
                  margin: 0,
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                }}
              >
                <Landmark size={16} color="var(--primary)" />
                <span>
                  <strong>{tUI("public:villageDetail.streetAddress")}</strong> {village.address}
                </span>
              </p>
            )}
          </div>

          {village.description && (
            <div style={{ marginTop: "18px" }}>
              <h3 style={{ margin: "0 0 8px", fontSize: "1.1rem" }}>
                {tUI("public:villageDetail.aboutTheCraftVillage")}
              </h3>
              <RichTextContent
                value={village.description}
                style={{
                  margin: 0,
                  lineHeight: 1.7,
                  color: "var(--text-muted)",
                }}
              />
            </div>
          )}
        </div>
      </div>

      {/* Lịch sử hình thành & phát triển */}
      {village.history && (
        <ScrollReveal
          key={slug}
          className="form-card"
          style={{ marginTop: "28px", padding: "24px 28px" }}
        >
          <MotionAccordion title={tUI("public:villageDetail.originsHeritageSignificance")}>
            <RichTextContent
              value={village.history}
              style={{ margin: 0, lineHeight: 1.75, color: "var(--text-dark)" }}
            />
          </MotionAccordion>
        </ScrollReveal>
      )}
    </div>
  );
}
