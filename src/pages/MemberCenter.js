import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import firebase from "firebase/compat/app";
import "firebase/compat/firestore";
import { auth } from "../function/FirebaseConfig";
import "../css/memberCenter.scss";

function MemberCenter() {
  const navigate = useNavigate();

  // 會員資料與編輯狀態
  const [userUid, setUserUid] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");

  // 欄位資料（對應註冊時存入 Firestore 的結構）
  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    email: "",
    birthday: "",
    referralCode: "",
    subscribeNewsletter: true,
  });

  // 1. 監聽登入狀態並從 Firestore 抓取會員資料
  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (user) => {
      if (!user) {
        // 若未登入，自動導向登入頁面
        navigate("/Login");
        return;
      }

      setUserUid(user.uid);
      try {
        const db = firebase.firestore();
        const doc = await db.collection("users").doc(user.uid).get();

        if (doc.exists) {
          const data = doc.data();
          setFormData({
            name: data.name || user.displayName || "",
            phone: data.phone || user.phoneNumber || "",
            email: data.email || user.email || "",
            birthday: data.birthday || "",
            referralCode: data.referralCode || "",
            subscribeNewsletter: data.subscribeNewsletter ?? true,
          });
        } else {
          // 若是透過 Google / FB 首次登入（尚未走過手機註冊表單），帶入基本 Auth 資料
          setFormData((prev) => ({
            ...prev,
            name: user.displayName || "",
            email: user.email || "",
            phone: user.phoneNumber || "",
          }));
        }
      } catch (error) {
        console.error("讀取會員資料失敗：", error);
        setStatusMsg("讀取資料發生異常，請稍後再試");
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, [navigate]);

  // 2. 儲存修改後的會員資料回 Firestore
  const handleSave = async (e) => {
    e.preventDefault();
    if (!userUid) return;

    setIsSaving(true);
    setStatusMsg("");
    try {
      const db = firebase.firestore();
      await db.collection("users").doc(userUid).set(
        {
          ...formData,
          updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
        },
        { merge: true }
      );

      // 同步更新 Firebase Auth 的顯示名稱
      if (auth.currentUser && formData.name) {
        await auth.currentUser.updateProfile({
          displayName: formData.name,
        });
      }

      setIsEditing(false);
      setStatusMsg("會員資料已更新成功");
    } catch (error) {
      console.error("更新會員資料失敗：", error);
      setStatusMsg("儲存失敗，請確認網路連線或權限設定");
    } finally {
      setIsSaving(false);
    }
  };

  if (loading) {
    return <div className="member-loading">會員資料載入中...</div>;
  }

  return (
    <div className="member-center-page">
      <div className="member-container">
        {/* 左側：會員功能導覽側邊欄 */}
        <aside className="member-sidebar">
          <div className="profile-summary">
            <div className="avatar-circle">
              {formData.name ? formData.name.charAt(0) : "會"}
            </div>
            <div className="welcome-text">
              <p className="greeting">您好，{formData.name || "親愛的會員"}</p>
              <span className="badge">一般會員</span>
            </div>
          </div>

          <ul className="sidebar-menu">
            <li className="active">個人資料管理</li>
            <li onClick={() => navigate("/Cart")}>我的購物車</li>
            <li onClick={() => navigate("/coupons")}>我的折價券</li>
            <li onClick={() => navigate("/tracklist")}>追蹤商品清單</li>
            <li onClick={() => navigate("/orders")}>歷史訂單查詢</li>
            <li onClick={() => navigate("/contact")}>聯繫客服</li>
            <li onClick={() => navigate("/")}>返回首頁逛逛</li>
          </ul>
        </aside>

        {/* 右側：個人資料主區塊 */}
        <section className="member-content-card">
          <div className="card-header">
            <h2>個人資料管理</h2>
            {!isEditing && (
              <button
                type="button"
                className="edit-mode-btn"
                onClick={() => {
                  setStatusMsg("");
                  setIsEditing(true);
                }}
              >
                編輯資料
              </button>
            )}
          </div>

          {statusMsg && <div className="status-banner">{statusMsg}</div>}

          <form onSubmit={handleSave} className="member-detail-form">
            <div className="detail-row">
              <label>真實姓名</label>
              {isEditing ? (
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  required
                />
              ) : (
                <span className="value-text">{formData.name || "未設定"}</span>
              )}
            </div>

            <div className="detail-row">
              <label>手機號碼</label>
              {/* 手機號碼作為認證帳號，通常鎖定唯讀 */}
              <span className="value-text">
                {formData.phone || "未綁定"}
                <small className="verified-tag">已驗證</small>
              </span>
            </div>

            <div className="detail-row">
              <label>電子信箱</label>
              {isEditing ? (
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) =>
                    setFormData({ ...formData, email: e.target.value })
                  }
                  required
                />
              ) : (
                <span className="value-text">{formData.email || "未設定"}</span>
              )}
            </div>

            <div className="detail-row">
              <label>出生年月日</label>
              {isEditing ? (
                <input
                  type="date"
                  value={formData.birthday}
                  onChange={(e) =>
                    setFormData({ ...formData, birthday: e.target.value })
                  }
                />
              ) : (
                <span className="value-text">
                  {formData.birthday || "未填寫"}
                </span>
              )}
            </div>

            <div className="detail-row">
              <label>推薦人代碼</label>
              <span className="value-text">
                {formData.referralCode || "無"}
              </span>
            </div>

            <div className="detail-row">
              <label>電子報訂閱</label>
              {isEditing ? (
                <label className="checkbox-inline">
                  <input
                    type="checkbox"
                    checked={formData.subscribeNewsletter}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        subscribeNewsletter: e.target.checked,
                      })
                    }
                  />
                  願意接收優惠與活動電子報
                </label>
              ) : (
                <span className="value-text">
                  {formData.subscribeNewsletter ? "已訂閱" : "未訂閱"}
                </span>
              )}
            </div>

            {isEditing && (
              <div className="form-actions">
                <button
                  type="button"
                  className="cancel-btn"
                  onClick={() => setIsEditing(false)}
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="save-btn"
                  disabled={isSaving}
                >
                  {isSaving ? "儲存中..." : "儲存變更"}
                </button>
              </div>
            )}
          </form>
        </section>
      </div>
    </div>
  );
}

export default MemberCenter;