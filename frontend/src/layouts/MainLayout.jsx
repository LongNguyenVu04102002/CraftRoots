// BỐ CỤC WEBSITE CÔNG KHAI
// Bao gồm Header, nội dung trang hiện tại và Footer.
import { Outlet, useLocation } from 'react-router-dom';
import HeritageBackground, { getHeritageTheme } from '../components/heritage/HeritageBackground';
import '../styles/heritage.css';
import Header from '../components/Header';
import Footer from '../components/Footer';
import BackToTop from '../components/motion/BackToTop';
import usePageTransition from '../components/motion/usePageTransition';

export default function MainLayout() {
  const pageRef = usePageTransition();
  const { pathname } = useLocation();
  const theme = getHeritageTheme(pathname);
  return (
    <div className={`app-shell${theme ? ` heritage-shell heritage-theme-${theme}` : ""}`}>
      <Header />
      <main className="main-content" ref={pageRef}>
        {theme ? (
          <>
            {/* Chỉ remount lớp trang trí khi pathname đổi, không remount Outlet. */}
            <HeritageBackground key={pathname} theme={theme} />
            <div className="heritage-content"><Outlet /></div>
          </>
        ) : <Outlet />}
      </main>
      <Footer />
      <BackToTop />
    </div>
  );
}
