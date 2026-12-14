import StableText from "../../components/StableText";
import { useLocalizedHeritage } from "../../i18n/heritageData";
import { useTranslation } from "react-i18next";
import uiI18n from "../../i18n/index.js";
import FavoriteButton from "../../components/FavoriteButton";
import { plainRichText } from "../../components/richtext/richText";
// TRANG CHỦ
// Giới thiệu CraftRoots và dẫn người dùng đến các khu vực nội dung chính.
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, ChevronLeft, ChevronRight, MapPin, ArrowRight, Sparkles } from 'lucide-react';
import { craftService } from '../../services/craftService';
import { villageService } from '../../services/villageService';
import { artifactService } from '../../services/artifactService';
import api from '../../services/api';
import ScrollReveal from '../../components/motion/ScrollReveal';

//bo sung đẻ hiển thị ảnh - longvu
const getCraftImage = (craft) => {
  const image = craft.images?.[0];

  if (!image) return '';

  if (/^https?:\/\//i.test(image)) {
    return image;
  }

  const origin = new URL(
      api.defaults.baseURL,
      window.location.origin
  ).origin;

  return `${origin}/${image.replace(/^\/+/, '')}`;
};

export default function Home() {
  const { t: tUI } = useTranslation(["public", "common", "auth", "navbar"]);

  const [rawCrafts, setCrafts] = useState([]);
  const crafts = useLocalizedHeritage(rawCrafts);
  const [rawVillages, setVillages] = useState([]);
  const villages = useLocalizedHeritage(rawVillages);
  const [rawArtifacts, setArtifacts] = useState([]);
  const artifacts = useLocalizedHeritage(rawArtifacts);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentSlide, setCurrentSlide] = useState(0);
  const navigate = useNavigate();
  const villagesPath = "/villages";

  useEffect(() => {
    Promise.all([
      //thay đỏi long-vu
      craftService.getPublic().catch(() => []),
      villageService.getAll().catch(() => []),
      artifactService.getPublic().catch(() => [])
    ]).then(([cData, vData, aData]) => {
      setCrafts(cData);
      setVillages(vData);
      setArtifacts(aData);
    });
  }, []);

  const slides = crafts.slice(0, 6);

  useEffect(() => {
    if (slides.length <= 1) return;
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % slides.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [slides.length]);

  const handleSearch = (e) => {
    e.preventDefault();
    navigate(`/crafts?q=${encodeURIComponent(searchQuery.trim())}`);
  };

  return (
      <div className="heritage-home-page">
        {/* HERO SHOWCASE 2 CỘT ĐỘNG */}
        <section className="hero-showcase">
          {/* Nền di sản tĩnh; carousel bên phải vẫn hoạt động độc lập. */}
          <div className="hero-bg-mask" />

          <div className="container hero-grid">
            <div className="hero-left">
            <span className="hero-pill-badge">
              <Sparkles size={14} />{" "}<StableText t={tUI} id="public:home.vietnameseCulturalHeritageCraftVillages" />
            </span>
              <h1 className="hero-main-title">
                <StableText t={tUI} render={(tr) => <>{tr("public:home.connectWithOurRootsIn")}{" "}<span className="hero-title-accent">{tr("public:home.traditionalCraftsmanship")}</span></>} />
              </h1>
              <p className="hero-subtitle">
                <StableText t={tUI} id="public:home.craftrootsPreservesTheStoriesIntricateTechniquesAndPortraitsOfMaster" />
              </p>

              <form onSubmit={handleSearch} className="hero-search-bar">
                <Search size={20} className="hero-search-icon" />
                <input
                    type="text"
                    placeholder={tUI("public:home.searchCraftsRegionsOrMaterialsEGPotteryBatTrang")}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                />
                <button type="submit" className="hero-search-btn">
                  <StableText t={tUI} id="common:search" />
                </button>
              </form>

              <div className="hero-quick-row">
                <span className="hero-quick-label"><StableText t={tUI} id="public:home.quickExplore" /></span>
                <Link to="/crafts?category=gom-su" className="hero-quick-chip"><StableText t={tUI} id="public:home.ceramics" /></Link>
                <Link to="/crafts?category=det-may-lua" className="hero-quick-chip"><StableText t={tUI} id="public:home.textilesSilk" /></Link>
                <Link to="/crafts?category=may-tre-den" className="hero-quick-chip"><StableText t={tUI} id="public:home.bambooRattanLamps" /></Link>
              </div>
            </div>

            <div className="hero-right">
              <div className="showcase-card-frame">
                {slides.map((slide, idx) => {
                  let positionClass = 'next';
                  if (idx === currentSlide) positionClass = 'active';
                  else if (idx === (currentSlide - 1 + slides.length) % slides.length) positionClass = 'prev';

                  return (
                      <Link
                          key={slide._id || idx}
                          // thaydoi
                          to={`/crafts/${encodeURIComponent(
                              slide.slug || slide._id
                          )}`}
                          className={`showcase-slide-card ${positionClass}`}
                      >
                        {/*thay đổi long vu*/}
                        <img
                            src={getCraftImage(slide)}
                            alt={slide.name}
                            className="showcase-slide-img"
                        />
                        <div className="showcase-slide-gradient" />
                        <span className="showcase-cat-tag">{slide.category}</span>
                        <div className="showcase-slide-info">
                          <div className="showcase-loc">
                            <MapPin size={14} /> <span>{slide.regionName || slide.villageName}</span>
                          </div>
                          <h3 title={slide.name}>{slide.name}</h3>
                          <p>{plainRichText(slide.culturalBackground)}</p>
                          <span className="showcase-cta">
                        {uiI18n.t("public:home.exploreDetails")}{" "}<ArrowRight size={15} />
                      </span>
                        </div>
                      </Link>
                  );
                })}

                {slides.length > 1 && (
                    <div className="showcase-controls">
                      <button
                          type="button"
                          aria-label={tUI("public:home.previousSlide")}
                          onClick={() => setCurrentSlide((prev) => (prev - 1 + slides.length) % slides.length)}
                          className="showcase-nav-btn"
                      >
                        <ChevronLeft size={20} />
                      </button>
                      <div className="showcase-dots">
                        {slides.map((s, idx) => (
                            <button
                                key={s._id || idx}
                                type="button"
                                aria-label={tUI("public:home.goToSlide", { number: idx + 1 })}
                                aria-current={idx === currentSlide ? "true" : undefined}
                                className={`showcase-dot ${idx === currentSlide ? 'active' : ''}`}
                                onClick={() => setCurrentSlide(idx)}
                            />
                        ))}
                      </div>
                      <button
                          type="button"
                          aria-label={tUI("public:home.nextSlide")}
                          onClick={() => setCurrentSlide((prev) => (prev + 1) % slides.length)}
                          className="showcase-nav-btn"
                      >
                        <ChevronRight size={20} />
                      </button>
                    </div>
                )}
              </div>
            </div>
          </div>
        </section>

        <div className="heritage-home-story">
          <div className="container heritage-story-intro">
            <h2><StableText t={tUI} id="public:home.exploreHeritageStories" /></h2>
            <p><StableText t={tUI} id="public:home.fromHistoricCraftVillagesAndUniqueArtifactsToThePeople" /></p>
          </div>
          {/* NGHỀ THỦ CÔNG TIÊU BIỂU */}
          <ScrollReveal as="section" className="container section-block">
            <div className="section-head">
              <h2><StableText t={tUI} id="public:home.featuredCrafts" /></h2>
              <Link to="/crafts"><StableText t={tUI} id="public:home.viewAllCrafts" /></Link>
            </div>
            <div className="cards-grid">
              {crafts.slice(0, 3).map((item) => (
                  <div className="favorite-card-wrap" key={item._id}>
                    <Link
                        to={`/crafts/${encodeURIComponent(
                            item.slug || item._id
                        )}`}
                        className="heritage-card"
                    >
                      <div className="card-thumb">
                        <img src={getCraftImage(item)} alt={item.name} />

                        <span className="card-badge">
        {item.directoryId?.name || uiI18n.t("navbar:crafts")}
    </span>
                      </div>

                      <div className="card-body">
                        <h3 title={item.name}>{item.name}</h3>

                        {item.villageIds?.length > 0 && (
                            <span className="card-meta">
            <MapPin size={14} />
                              {" "}
                              {item.villageIds
                                  .map((village) => village?.name)
                                  .filter(Boolean)
                                  .join(", ")}
        </span>
                        )}

                        <p>
                          {plainRichText(item.description) || uiI18n.t("public:home.craftInformationIsBeingUpdated")}
                        </p>
                      </div>
                    </Link>
                    <FavoriteButton type="CRAFT" id={item._id} />
                  </div>
              ))}
            </div>
          </ScrollReveal>

          {/* LÀNG NGHỀ TRUYỀN THỐNG */}
          <ScrollReveal as="section" className="container section-block">
            <div className="section-head">
              <h2><StableText t={tUI} id="public:home.heritageCraftVillages" /></h2>
              <Link to={villagesPath}><StableText t={tUI} id="public:home.exploreTheVillageMap" /></Link>
            </div>
            <div className="cards-grid">
              {villages.slice(0, 3).map((v) => (
                  <div className="favorite-card-wrap" key={v._id}>
                    <Link to={`${villagesPath}/${v.slug}`} className="heritage-card">
                      <div className="card-thumb">
                        <img src={v.thumbnail} alt={v.name} />
                        <span className="card-badge">{v.province}</span>
                      </div>
                      <div className="card-body">
                        <h3 title={v.name}>{v.name}</h3>
                        <p>{plainRichText(v.description)}</p>
                      </div>
                    </Link>
                    <FavoriteButton type="VILLAGE" id={v._id} />
                  </div>
              ))}
            </div>
          </ScrollReveal>

          {/* HIỆN VẬT / TÁC PHẨM ĐỘC BẢN */}
          <ScrollReveal as="section" className="container section-block">
            <div className="section-head">
              <h2><StableText t={tUI} id="public:home.artifactsHandcraftedWorks" /></h2>
              <Link to="/artifacts"><StableText t={tUI} id="public:home.viewTheGallery" /></Link>
            </div>
            <div className="cards-grid">
              {artifacts.slice(0, 3).map((a) => (
                  <div className="favorite-card-wrap" key={a._id}>
                    <Link to={`/artifacts/${a.slug}`} className="heritage-card">
                      <div className="card-thumb">
                        <img src={a.thumbnail} alt={a.name} />
                        <span className="card-badge">{a.craftName}</span>
                      </div>
                      <div className="card-body">
                        <span className="card-meta">{uiI18n.t("public:artifactList.artisan")}{" "}{a.artisanName}</span>
                        <h3 title={a.name}>{a.name}</h3>
                        <p>{plainRichText(a.culturalMeaning)}</p>
                      </div>
                    </Link>
                    <FavoriteButton type="ARTIFACT" id={a._id} />
                  </div>
              ))}
            </div>
          </ScrollReveal>
        </div>
      </div>
  );
}
