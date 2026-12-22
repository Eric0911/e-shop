import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import firebase from "firebase/compat/app";
import "firebase/compat/firestore";
import { auth } from "../function/FirebaseConfig";
import "../css/coupons.scss";

// 篩選頁籤中文對照表
const COUPON_TABS = {
  all: "全部折價券",
  available: "可使用",
  used: "已使用",
  expired: "已過期",
};

function Coupons() {
  const navigate = useNavigate();

  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [memberName, setMemberName] = useState("");
  const [userUid, setUserUid] = useState(null);

  // 互動狀態
  const [activeTab, setActiveTab] = useState("available");
  const [redeemCode, setRedeemCode] = useState("");
  const [isRedeeming, setIsRedeeming] = useState(false);
  const [toastMsg, setToastMsg] = useState("");

  // 顯示短暫提示訊息
  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(""), 2500);
  };

  // 1. 監聽登入狀態並從 Firestore 抓取該會員的折價券
  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (user) => {
      if (!user) {
        navigate("/Login");
        return;
      }

      setUserUid(user.uid);
      setMemberName(user.displayName || "親愛的會員");

      try {
        const db = firebase.firestore();
        const snapshot = await db
          .collection("users")
          .doc(user.uid)
          .collection("coupons")
          .orderBy("expireAt", "asc")
          .get();

        const list = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));

        setCoupons(list);
      } catch (error) {
        console.error("讀取折價券失敗：", error);
        showToast("讀取折價券失敗，請檢查 Firestore 權限規則");
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, [navigate]);

  // 2. 格式化有效期限
  const formatDate = (timestamp) => {
    if (!timestamp) return "無期限";
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleDateString("zh-TW", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
  };

  // 3. 判斷折價券目前實際狀態
  const getCouponStatus = (coupon) => {
    if (coupon.isUsed) return "used";
    if (coupon.expireAt) {
      const expireDate = coupon.expireAt.toDate
        ? coupon.expireAt.toDate()
        : new Date(coupon.expireAt);
      if (expireDate < new Date()) return "expired";
    }
    return "available";
  };

  // 4. 篩選後的折價券清單
  const filteredCoupons = useMemo(() => {
    if (activeTab === "all") return coupons;
    return coupons.filter((coupon) => getCouponStatus(coupon) === activeTab);
  }, [coupons, activeTab]);

  // 統計各狀態數量（顯示在頁籤旁）
  const counts = useMemo(() => {
    const res = { all: coupons.length, available: 0, used: 0, expired: 0 };
    coupons.forEach((c) => {
      res[getCouponStatus(c)] += 1;
    });
    return res;
  }, [coupons]);

  // 5. 手動輸入折扣碼歸戶（示範：寫入一筆新折價券至該會員子集合）
  const handleRedeem = async (e) => {
    e.preventDefault();
    const code = redeemCode.trim().toUpperCase();
    if (!code || !userUid) return;

    // 檢查是否已經擁有相同折扣碼
    if (coupons.some((c) => (c.code || "").toUpperCase() === code)) {
      showToast("您已經領取過這組折價券囉！");
      return;
    }

    setIsRedeeming(true);
    try {
      const db = firebase.firestore();
      // 這裡先建立一組示範兌換邏輯，正式環境可改為查詢全域 promoCodes 集合驗證
      const expireDate = new Date();
      expireDate.setDate(expireDate.getDate() + 30);

      const newCouponData = {
        code,
        title: `專屬折扣碼優惠 (${code})`,
        discountType: "amount", // amount | percent
        discountValue: 100,
        minSpend: 1000,
        scope: "全站指定商品適用",
        isUsed: false,
        expireAt: firebase.firestore.Timestamp.fromDate(expireDate),
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      };

      const docRef = await db
        .collection("users")
        .doc(userUid)
        .collection("coupons")
        .add(newCouponData);

      setCoupons((prev) => [{ id: docRef.id, ...newCouponData }, ...prev]);
      setRedeemCode("");
      setActiveTab("available");
      showToast(`折價券「${code}」已成功歸戶！`);
    } catch (error) {
      console.error("兌換折價券失敗：", error);
      showToast("歸戶失敗，請稍後再試");
    } finally {
      setIsRedeeming(false);
    }
  };

  // 6. 一鍵複製折扣碼
  const handleCopyCode = (code) => {
    if (!code) return;
    navigator.clipboard.writeText(code).then(() => {
      showToast(`已複製折扣碼：${code}`);
    });
  };

  if (loading) {
    return <div className="coupons-loading">折價券載入中...</div>;
  }

  return (
    <div className="coupons-page">
      {/* 浮動提示條 */}
      {toastMsg && <div className="momo-toast">{toastMsg}</div>}

      <div className="coupons-container">
        {/* 左側：會員功能導覽側邊欄（與 MemberCenter / OrderHistory / TrackList 一致） */}
        <aside className="member-sidebar">
          <div className="profile-summary">
            <div className="avatar-circle">
              {memberName ? memberName.charAt(0) : "會"}
            </div>
            <div className="welcome-text">
              <p className="greeting">您好，{memberName}</p>
              <span className="badge">一般會員</span>
            </div>
          </div>

          <ul className="sidebar-menu">
            <li onClick={() => navigate("/member")}>個人資料管理</li>
            <li onClick={() => navigate("/cart")}>我的購物車</li>
            <li className="active">我的折價券</li>
            <li onClick={() => navigate("/tracklist")}>追蹤商品清單</li>
            <li onClick={() => navigate("/orders")}>歷史訂單查詢</li>
            <li onClick={() => navigate("/contact")}>聯繫客服</li>
            <li onClick={() => navigate("/")}>返回首頁逛逛</li>
          </ul>
        </aside>

        {/* 右側：折價券主內容區 */}
        <section className="coupons-content-card">
          <div className="card-header">
            <h2>我的折價券</h2>
            <span className="coupon-count">
              可使用 <strong>{counts.available}</strong> 張
            </span>
          </div>

          {/* 折扣碼歸戶輸入列 */}
          <form className="redeem-bar" onSubmit={handleRedeem}>
            <input
              type="text"
              placeholder="輸入折價券序號或折扣碼（例如：MOMO2026）"
              value={redeemCode}
              onChange={(e) => setRedeemCode(e.target.value)}
            />
            <button type="submit" disabled={isRedeeming || !redeemCode.trim()}>
              {isRedeeming ? "歸戶中..." : "立即歸戶"}
            </button>
          </form>

          {/* 狀態篩選頁籤 */}
          <div className="status-tabs">
            {Object.keys(COUPON_TABS).map((key) => (
              <button
                key={key}
                type="button"
                className={`tab-btn ${activeTab === key ? "active" : ""}`}
                onClick={() => setActiveTab(key)}
              >
                {COUPON_TABS[key]} ({counts[key]})
              </button>
            ))}
          </div>

          {/* 折價券票券列表 */}
          {filteredCoupons.length === 0 ? (
            <div className="empty-coupons">
              <p>目前沒有符合條件的折價券</p>
              <button
                type="button"
                className="go-shopping-btn"
                onClick={() => navigate("/")}
              >
                去首頁逛逛
              </button>
            </div>
          ) : (
            <div className="coupons-grid">
              {filteredCoupons.map((coupon) => {
                const status = getCouponStatus(coupon);
                const isAvailable = status === "available";
                const isPercent = coupon.discountType === "percent";

                return (
                  <div
                    key={coupon.id}
                    className={`coupon-ticket ${!isAvailable ? "disabled" : ""}`}
                  >
                    {/* 左側金額面額區 */}
                    <div className="ticket-left">
                      <div className="discount-value">
                        {isPercent ? (
                          <>
                            <strong>{coupon.discountValue}</strong>
                            <small>折</small>
                          </>
                        ) : (
                          <>
                            <small>$</small>
                            <strong>
                              {Number(coupon.discountValue || 0).toLocaleString()}
                            </strong>
                          </>
                        )}
                      </div>
                      <span className="min-spend">
                        {coupon.minSpend > 0
                          ? `滿 $${Number(coupon.minSpend).toLocaleString()} 可用`
                          : "不限金額"}
                      </span>
                    </div>

                    {/* 右側資訊與操作區 */}
                    <div className="ticket-right">
                      <div className="ticket-top">
                        <span className="scope-tag">
                          {coupon.scope || "全站適用"}
                        </span>
                        {status === "used" && (
                          <span className="status-label used">已使用</span>
                        )}
                        {status === "expired" && (
                          <span className="status-label expired">已過期</span>
                        )}
                      </div>

                      <h3 className="ticket-title">{coupon.title}</h3>
                      <p className="ticket-expire">
                        有效期限：至 {formatDate(coupon.expireAt)}
                      </p>

                      <div className="ticket-footer">
                        <span className="code-text">
                          序號：{coupon.code || coupon.id.slice(0, 8).toUpperCase()}
                        </span>

                        {isAvailable && (
                          <div className="ticket-actions">
                            <button
                              type="button"
                              className="btn-copy"
                              onClick={() => handleCopyCode(coupon.code)}
                            >
                              複製序號
                            </button>
                            <button
                              type="button"
                              className="btn-use"
                              onClick={() => navigate("/")}
                            >
                              去使用
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export default Coupons;