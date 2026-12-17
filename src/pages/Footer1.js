import React from "react";
import { Link } from "react-router-dom";

function Footer1() {
  return (
    <div className="footer-1">
      <div>
        <div>
          <div className="anti-fraud">
            防詐騙提醒：yoyo絕不會以電話或簡訊通知訂單/分期出錯、或變更付款方式，更不會要您前往ATM進行任何操作！不應在yoyo以外的任何地方輸入yoyo帳密(例如非政府官方的電子發票app)，以免權益受損！
          </div>
          <div className="detail-list">
            <div className="about-us cursor-color">
              <div>關於我們</div>
              <a href="/">yoyo官網</a>
              <a href="/">招商專區</a>
              <a href="/">人才招募</a>
            </div>
            <div className="feature-service cursor-color">
              <div>特色服務</div>
              <a href="/">大宗採購方案</a>
              <a href="/">異業合作</a>
              <a href="/">yoyo幣企業採購</a>
            </div>
            <div className="member-rights cursor-color">
              <div>會員權益</div>
              <a href="/">客戶隱私權政策</a>
              <a href="/">客戶權利義務</a>
              <a href="/">網路安全標章</a>
              <a href="/">包裝減量標章</a>
              <a href="/">防詐騙宣導</a>
              <a href="/">碳足跡標籤</a>
            </div>
            <div className="series-webs cursor-color">
              <div>系列網站</div>
              <a href="/">momoFB粉絲團</a>
              <a href="/">momo好物交流社團</a>
              <a href="/">momo官方IG</a>
              <a href="/">momo富立保險</a>
            </div>
            <div className="customer-service cursor-color">
              <div>客戶服務</div>
              <a href="/">訂單/配送進度查詢</a>
              <a href="/">取消訂單/退貨</a>
              <a href="/">更改配送地址</a>
              <a href="/">追蹤清單</a>
              <a href="/">快速到貨服務</a>
              <a href="/">折價券說明</a>
              <a href="/">FAQ 常見問題</a>
              <Link to="/contact">聯絡我們</Link>
            </div>
            <div className="app cursor-color">
              <div>行動購物APP</div>
              <div>
                <img src="/images/App-QRcode.jpg" alt="/"></img>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Footer1;
