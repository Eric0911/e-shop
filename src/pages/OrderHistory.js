import React, { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import firebase from "firebase/compat/app";
import "firebase/compat/firestore";
import { auth } from "../function/FirebaseConfig";
import "../css/orderHistory.scss";

// 狀態標籤中文與樣式對照表
const STATUS_MAP = {
  all: "全部訂單",
  pending: "處理中",
  shipping: "已出貨",
  completed: "已完成",
  cancelled: "已取消",
};

function OrderHistory() {
  const navigate = useNavigate();

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [memberName, setMemberName] = useState("");
  const [activeStatus, setActiveStatus] = useState("all");
  const [expandedOrderId, setExpandedOrderId] = useState(null);

  // 1. 監聽登入狀態並從 Firestore 抓取該會員的歷史訂單
  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (user) => {
      if (!user) {
        navigate("/Login");
        return;
      }

      setMemberName(user.displayName || "親愛的會員");

      try {
        const db = firebase.firestore();
        // 讀取 users/{uid}/orders 子集合，並依建立時間由新到舊排序
        const snapshot = await db
          .collection("users")
          .doc(user.uid)
          .collection("orders")
          .orderBy("createdAt", "desc")
          .get();

        const orderList = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));

        setOrders(orderList);
      } catch (error) {
        console.error("讀取歷史訂單失敗：", error);
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, [navigate]);

  // 2. 格式化 Firestore 時間戳記
  const formatDate = (timestamp) => {
    if (!timestamp) return "未知日期";
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleDateString("zh-TW", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // 3. 依選擇的頁籤篩選訂單
  const filteredOrders =
    activeStatus === "all"
      ? orders
      : orders.filter((order) => order.status === activeStatus);

  // 4. 切換訂單明細展開 / 收合
  const toggleOrderDetail = (orderId) => {
    setExpandedOrderId((prev) => (prev === orderId ? null : orderId));
  };

  if (loading) {
    return <div className="order-loading">歷史訂單載入中...</div>;
  }

  return (
    <div className="order-history-page">
      <div className="order-container">
        {/* 左側：會員功能導覽側邊欄（與 MemberCenter 風格一致） */}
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
            <li onClick={() => navigate("/coupons")}>我的折價券</li> 
            <li onClick={() => navigate("/tracklist")}>追蹤商品清單</li>           
            <li className="active">歷史訂單查詢</li>
            <li onClick={() => navigate("/contact")}>聯繫客服</li>
            <li onClick={() => navigate("/")}>返回首頁逛逛</li>
          </ul>
        </aside>

        {/* 右側：歷史訂單主內容區 */}
        <section className="order-content-card">
          <div className="card-header">
            <h2>歷史訂單查詢</h2>
            <span className="order-count">共 {filteredOrders.length} 筆訂單</span>
          </div>

          {/* 訂單狀態篩選頁籤 */}
          <div className="status-tabs">
            {Object.keys(STATUS_MAP).map((key) => (
              <button
                key={key}
                type="button"
                className={`tab-btn ${activeStatus === key ? "active" : ""}`}
                onClick={() => setActiveStatus(key)}
              >
                {STATUS_MAP[key]}
              </button>
            ))}
          </div>

          {/* 訂單列表 */}
          {filteredOrders.length === 0 ? (
            <div className="empty-orders">
              <p>目前沒有符合條件的訂單紀錄</p>
              <Link to="/" className="go-shopping-btn">
                去首頁逛逛
              </Link>
            </div>
          ) : (
            <div className="orders-list">
              {filteredOrders.map((order) => {
                const isExpanded = expandedOrderId === order.id;
                const items = Array.isArray(order.items) ? order.items : [];

                return (
                  <div key={order.id} className="order-card">
                    {/* 訂單表頭 */}
                    <div className="order-card-header">
                      <div className="order-meta">
                        <span className="order-no">
                          訂單編號：<strong>{order.orderNumber || order.id}</strong>
                        </span>
                        <span className="order-date">
                          訂購時間：{formatDate(order.createdAt)}
                        </span>
                      </div>
                      <span className={`status-badge ${order.status || "pending"}`}>
                        {STATUS_MAP[order.status] || "處理中"}
                      </span>
                    </div>

                    {/* 訂單摘要（預設顯示第一件商品與總金額） */}
                    <div className="order-card-body">
                      <div className="preview-item">
                        {items[0]?.image && (
                          <img
                            src={items[0].image}
                            alt={items[0].title}
                            className="item-thumb"
                          />
                        )}
                        <div className="item-summary">
                          <p className="item-title">
                            {items[0]?.title || "商品資料"}
                            {items.length > 1 && (
                              <span className="more-count">
                                等共 {items.length} 項商品
                              </span>
                            )}
                          </p>
                          <p className="item-spec">
                            規格：{items[0]?.spec || "單一規格"} ×{" "}
                            {items[0]?.quantity || 1}
                          </p>
                        </div>
                      </div>

                      <div className="order-total-box">
                        <span className="total-label">訂單總金額</span>
                        <span className="total-price">
                          <small>$</small>
                          {Number(order.totalAmount || 0).toLocaleString()}
                        </span>
                      </div>
                    </div>

                    {/* 展開後的完整商品明細與收件資訊 */}
                    {isExpanded && (
                      <div className="order-detail-panel">
                        <h4>商品明細</h4>
                        <ul className="detail-items-list">
                          {items.map((item, idx) => (
                            <li key={idx} className="detail-item-row">
                              <img
                                src={item.image || "/images/slide030.webp"}
                                alt={item.title}
                              />
                              <div className="detail-info">
                                <span className="title">{item.title}</span>
                                <span className="spec">規格：{item.spec}</span>
                              </div>
                              <div className="detail-price-qty">
                                <span>
                                  ${Number(item.price || 0).toLocaleString()} ×{" "}
                                  {item.quantity}
                                </span>
                                <strong>
                                  $
                                  {(
                                    Number(item.price || 0) *
                                    Number(item.quantity || 1)
                                  ).toLocaleString()}
                                </strong>
                              </div>
                            </li>
                          ))}
                        </ul>

                        <div className="shipping-info">
                          <h4>收件與付款資訊</h4>
                          <p>收件人：{order.recipientName || "未填寫"}</p>
                          <p>聯絡電話：{order.recipientPhone || "未填寫"}</p>
                          <p>配送地址：{order.shippingAddress || "未填寫"}</p>
                          <p>付款方式：{order.paymentMethod || "信用卡 / 貨到付款"}</p>
                        </div>
                      </div>
                    )}

                    {/* 訂單底部操作列 */}
                    <div className="order-card-footer">
                      <button
                        type="button"
                        className="toggle-detail-btn"
                        onClick={() => toggleOrderDetail(order.id)}
                      >
                        {isExpanded ? "收合明細 ▲" : "查看訂單明細 ▼"}
                      </button>
                      <button
                        type="button"
                        className="contact-service-btn"
                        onClick={() => navigate("/contact")}
                      >
                        聯繫客服
                      </button>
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

export default OrderHistory;