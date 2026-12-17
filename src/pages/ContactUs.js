import React, { useState } from "react";
import { Link } from "react-router-dom";
import firebase from "firebase/compat/app";
import "firebase/compat/firestore";
import { auth } from "../function/FirebaseConfig";
import "../css/contactUs.scss";

function ContactUs() {
  // 表單欄位狀態
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    category: "訂單與出貨問題",
    message: "",
  });

  // 送出狀態與提示訊息
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState({ type: "", text: "" });

  // 處理表單欄位變更
  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // 送出聯繫表單（寫入 Firebase Firestore）
  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitStatus({ type: "", text: "" });

    if (!formData.name.trim() || !formData.email.trim() || !formData.message.trim()) {
      setSubmitStatus({
        type: "error",
        text: "請完整填寫姓名、電子郵件與留言內容。",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const db = firebase.firestore();
      const currentUser = auth.currentUser;

      await db.collection("contactMessages").add({
        ...formData,
        userId: currentUser ? currentUser.uid : null, // 若為已登入會員則一併記錄 UID
        status: "pending",
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      });

      setSubmitStatus({
        type: "success",
        text: "感謝您的來信！我們已收到您的訊息，客服人員將於 1 個工作日內回覆您。",
      });

      // 清空表單欄位
      setFormData({
        name: "",
        email: "",
        phone: "",
        category: "訂單與出貨問題",
        message: "",
      });
    } catch (error) {
      console.error("發送聯繫訊息失敗：", error);
      setSubmitStatus({
        type: "error",
        text: "訊息發送失敗，請稍後再試或直接撥打客服專線。",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="contact-us-page">
      <div className="contact-container">
        {/* 麵包屑導覽 */}
        <nav className="breadcrumb">
          <Link to="/">首頁</Link> &gt; <span className="current">聯繫我們</span>
        </nav>

        {/* 頁面主標題區 */}
        <header className="contact-header">
          <h1>聯繫我們 Contact Us</h1>
          <p>有任何商品諮詢、訂單問題或合作提案，歡迎隨時透過以下方式與我們聯繫</p>
        </header>

        {/* 雙欄內容卡片區 */}
        <div className="contact-content-grid">
          {/* 左欄：公司聯繫方式與社群媒體 */}
          <aside className="contact-info-card">
            <h2>客服與公司資訊</h2>
            <p className="info-desc">
              我們的客服團隊竭誠為您服務，若為緊急訂單問題，建議於服務時間內直接撥打客服專線。
            </p>

            <ul className="info-list">
              <li>
                <div className="icon-box">📞</div>
                <div className="info-text">
                  <span className="label">客服專線</span>
                  <a href="tel:0800-777-616" className="value highlight">
                    0800-777-616
                  </a>
                  <span className="sub">服務時間：週一至週五 09:00 - 18:00（例假日除外）</span>
                </div>
              </li>

              <li>
                <div className="icon-box">✉️</div>
                <div className="info-text">
                  <span className="label">客服電子郵件</span>
                  <a href="mailto:service@example.com" className="value">
                    service@example.com
                  </a>
                  <span className="sub">24 小時收件，將於 1 個工作日內回覆</span>
                </div>
              </li>

              <li>
                <div className="icon-box">📍</div>
                <div className="info-text">
                  <span className="label">公司實體地址</span>
                  <span className="value">台北市內湖區洲子街 96 號 4 樓</span>
                  <span className="sub">（如需親臨辦理退換貨，請先來電預約）</span>
                </div>
              </li>
            </ul>

            {/* 社群媒體連結區 */}
            <div className="social-section">
              <h3>追蹤官方社群</h3>
              <div className="social-links">
                <a
                  href="https://www.facebook.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="social-btn fb"
                >
                  Facebook 粉絲團
                </a>
                <a
                  href="https://line.me"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="social-btn line"
                >
                  LINE 官方帳號
                </a>
                <a
                  href="https://www.instagram.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="social-btn ig"
                >
                  Instagram
                </a>
              </div>
            </div>
          </aside>

          {/* 右欄：線上聯繫表單 */}
          <section className="contact-form-card">
            <h2>線上留言表單</h2>
            <p className="form-desc">請填寫以下資訊，標示 <span className="req">*</span> 為必填欄位</p>

            {/* 送出成功或失敗的提示橫幅 */}
            {submitStatus.text && (
              <div className={`status-banner ${submitStatus.type}`}>
                {submitStatus.text}
              </div>
            )}

            <form onSubmit={handleSubmit} className="contact-form">
              <div className="form-row-two">
                <div className="form-group">
                  <label htmlFor="name">
                    您的姓名 <span className="req">*</span>
                  </label>
                  <input
                    type="text"
                    id="name"
                    name="name"
                    placeholder="請輸入真實姓名"
                    value={formData.name}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="phone">聯絡電話</label>
                  <input
                    type="tel"
                    id="phone"
                    name="phone"
                    placeholder="例如：0912-345-678"
                    value={formData.phone}
                    onChange={handleChange}
                  />
                </div>
              </div>

              <div className="form-row-two">
                <div className="form-group">
                  <label htmlFor="email">
                    電子郵件 <span className="req">*</span>
                  </label>
                  <input
                    type="email"
                    id="email"
                    name="email"
                    placeholder="example@email.com"
                    value={formData.email}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="category">諮詢問題類型</label>
                  <select
                    id="category"
                    name="category"
                    value={formData.category}
                    onChange={handleChange}
                  >
                    <option value="訂單與出貨問題">訂單與出貨問題</option>
                    <option value="退換貨與退款申請">退換貨與退款申請</option>
                    <option value="商品規格與庫存諮詢">商品規格與庫存諮詢</option>
                    <option value="會員帳號與折價券">會員帳號與折價券</option>
                    <option value="異業合作與廠商提案">異業合作與廠商提案</option>
                    <option value="其他建議">其他建議</option>
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="message">
                  留言內容 <span className="req">*</span>
                </label>
                <textarea
                  id="message"
                  name="message"
                  rows="5"
                  placeholder="請詳細說明您的問題或需求（若與訂單相關，歡迎附上訂單編號以便加快處理速度）"
                  value={formData.message}
                  onChange={handleChange}
                  required
                />
              </div>

              <button
                type="submit"
                className="submit-contact-btn"
                disabled={isSubmitting}
              >
                {isSubmitting ? "訊息傳送中..." : "送出訊息"}
              </button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}

export default ContactUs;