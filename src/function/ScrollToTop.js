import { useEffect } from "react";
import { useLocation } from "react-router-dom";

function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    // 每次網址路徑切換時，立即將視窗捲軸移至最頂端 (x: 0, y: 0)
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}

export default ScrollToTop;