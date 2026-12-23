import React, { useState, useEffect, useMemo } from "react";
import { useNavigate, Link } from "react-router-dom";
import firebase from "firebase/compat/app";
import "firebase/compat/firestore";
import { auth } from "../function/FirebaseConfig";
import "../css/checkout.scss";

const FREE_SHIPPING_THRESHOLD = 490;
const SHIPPING_FEE = 60;

const PAYMENT_OPTIONS = [
  { key: "credit_card", label: "信用卡一次付清" },
  { key: "line_pay", label: "LINE Pay 行動支付" },
  { key: "atm", label: "ATM 虛擬帳號轉帳" },
  { key: "cod", label: "貨到付款" },
];

function Checkout() {
  const navigate = useNavigate();

  const [userUid, setUserUid] = useState(null);
  const [cartItems, setCartItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // 結帳流程步驟：1 = 填寫與選擇付款 | 2 = 訂單成立完成
  const [step, setStep] = useState(1);
  const [createdOrder, setCreatedOrder] = useState(null);

  // 收件與付款表單
  const [recipientName, setRecipientName] = useState("");
  const [recipientPhone, setRecipientPhone] = useState("");
  const [shippingAddress, setShippingAddress] = useState("");
  const [paymentKey, setPaymentKey] = useState("credit_card");

  // 信用卡模擬欄位
  const [cardNumber, setCardNumber] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvv, setCardCvv] = useState("");

  // 折價券欄位
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [toastMsg, setToastMsg] = useState("");

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(""), 2500);
  };

  // 1. 監聽登入狀態並讀取購物車 + 會員預設資料
  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (user) => {
      if (!user) {
        navigate("/Login");
        return;
      }

      setUserUid(user.uid);
      try {
        const db = firebase.firestore();

        // 讀取會員基本資料預填收件人與電話
        const userDoc = await db.collection("users").doc(user.uid).get();
        if (userDoc.exists) {
          const userData = userDoc.data();
          setRecipientName(userData.name || user.displayName || "");
          setRecipientPhone(userData.phone || user.phoneNumber || "");
        } else {
          setRecipientName(user.displayName || "");
          setRecipientPhone(user.phoneNumber || "");
        }

        // 讀取 users/{uid}/cart 購物車
        const cartSnap = await db
          .collection("users")
          .doc(user.uid)
          .collection("cart")
          .get();

        const list = cartSnap.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));
        setCartItems(list);
      } catch (error) {
        console.error("讀取結帳資料失敗：", error);
        showToast("讀取資料失敗，請檢查 Firestore 權限規則");
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, [navigate]);

  // 2. 金額動態試算
  const subtotal = useMemo(() => {
    return cartItems.reduce(
      (sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 1),
      0
    );
  }, [cartItems]);

  const discountAmount = appliedCoupon ? appliedCoupon.value : 0;
  const shippingCost =
    cartItems.length === 0 || subtotal >= FREE_SHIPPING_THRESHOLD
      ? 0
      : SHIPPING_FEE;
  const totalAmount = Math.max(0, subtotal - discountAmount + shippingCost);

  // 3. 套用折價券（示範支援 MOMO100 現折 $100）
  const handleApplyCoupon = () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    if (code === "MOMO100") {
      setAppliedCoupon({ code: "MOMO100", value: 100 });
      showToast("已套用折價券 MOMO100，現折 $100！");
    } else {
      showToast("無效的折價券代碼（測試請輸入 MOMO100）");
    }
  };

  // 4. 填入測試信用卡號
  const fillTestCard = () => {
    setCardNumber("4242 4242 4242 4242");
    setCardExpiry("12/28");
    setCardCvv("123");
  };

  // 5. 送出訂單並寫入 Firebase Firestore: users/{uid}/orders
  const handleSubmitOrder = async (e) => {
    e.preventDefault();
    if (!userUid || cartItems.length === 0) return;

    if (!recipientName.trim() || !recipientPhone.trim() || !shippingAddress.trim()) {
      showToast("請完整填寫收件人姓名、電話與配送地址");
      return;
    }

    if (
      paymentKey === "credit_card" &&
      (!cardNumber.trim() || !cardExpiry.trim() || !cardCvv.trim())
    ) {
      showToast("請填寫信用卡資訊（或點擊「填入測試卡號」）");
      return;
    }

    setIsSubmitting(true);
    try {
      const db = firebase.firestore();
      const paymentLabel =
        PAYMENT_OPTIONS.find((p) => p.key === paymentKey)?.label ||
        "信用卡一次付清";

      // 產生唯一訂單編號：ORD-YYYYMMDD-亂數4碼
      const now = new Date();
      const dateStr = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(
        2,
        "0"
      )}${String(now.getDate()).padStart(2, "0")}`;
      const randomSuffix = String(Math.floor(1000 + Math.random() * 9000));
      const orderNumber = `ORD-${dateStr}-${randomSuffix}`;

      // 整理成與 OrderHistory.js 完全相容的 items 陣列格式
      const orderItems = cartItems.map((item) => ({
        productId: item.productId || item.id,
        title: item.title || "商品",
        spec: item.spec || "單一規格",
        price: Number(item.price || 0),
        quantity: Number(item.quantity || 1),
        image: item.image || "",
      }));

      const orderPayload = {
        orderNumber,
        status: paymentKey === "atm" ? "pending" : "pending",
        paymentStatus: paymentKey === "credit_card" || paymentKey === "line_pay" ? "paid" : "unpaid",
        paymentMethod: paymentLabel,
        subtotal,
        discountAmount,
        couponCode: appliedCoupon?.code || "",
        shippingFee: shippingCost,
        totalAmount,
        recipientName: recipientName.trim(),
        recipientPhone: recipientPhone.trim(),
        shippingAddress: shippingAddress.trim(),
        items: orderItems,
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      };

      // 使用 Batch 原子操作：新增訂單 + 清空購物車
      const batch = db.batch();
      const orderRef = db
        .collection("users")
        .doc(userUid)
        .collection("orders")
        .doc();

      batch.set(orderRef, orderPayload);

      cartItems.forEach((item) => {
        const cartRef = db
          .collection("users")
          .doc(userUid)
          .collection("cart")
          .doc(item.id);
        batch.delete(cartRef);
      });

      await batch.commit();

      setCreatedOrder({ id: orderRef.id, ...orderPayload });
      setCartItems([]);
      setStep(2);
      showToast("訂單已成功建立！");
    } catch (error) {
      console.error("建立訂單失敗：", error);
      showToast("建立訂單失敗，請檢查網路或 Firestore 權限");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return <div className="checkout-loading">結帳資訊載入中...</div>;
  }

  return (
    <div className="checkout-page">
      {toastMsg && <div className="momo-toast">{toastMsg}</div>}

      <div className="checkout-container">
        {/* 頂部步驟進度條 */}
        <div className="checkout-steps">
          <div className={`step-item ${step >= 1 ? "active" : ""}`}>
            <span className="step-num">1</span>
            <span>填寫訂單與支付方式</span>
          </div>
          <div className="step-line" />
          <div className={`step-item ${step >= 2 ? "active" : ""}`}>
            <span className="step-num">2</span>
            <span>訂單成立完成</span>
          </div>
        </div>

        {/* 步驟 1：空購物車提示 */}
        {step === 1 && cartItems.length === 0 ? (
          <div className="empty-checkout-card">
            <p>您的購物車目前是空的，請先挑選商品再進行結帳。</p>
            <Link to="/" className="btn-primary-link">
              返回首頁逛逛
            </Link>
          </div>
        ) : step === 1 ? (
          /* 步驟 1：雙欄結帳表單 */
          <form className="checkout-grid" onSubmit={handleSubmitOrder}>
            {/* 左欄：收件資訊與支付方式 */}
            <div className="checkout-left">
              <section className="checkout-card">
                <h2 className="card-title">收件人資訊</h2>
                <div className="form-row">
                  <div className="form-group">
                    <label>收件人姓名 *</label>
                    <input
                      type="text"
                      value={recipientName}
                      onChange={(e) => setRecipientName(e.target.value)}
                      placeholder="請輸入真實姓名"
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>聯絡手機 *</label>
                    <input
                      type="tel"
                      value={recipientPhone}
                      onChange={(e) => setRecipientPhone(e.target.value)}
                      placeholder="0912-345-678"
                      required
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label>配送地址 *</label>
                  <input
                    type="text"
                    value={shippingAddress}
                    onChange={(e) => setShippingAddress(e.target.value)}
                    placeholder="請輸入完整縣市、區域與街道門牌"
                    required
                  />
                </div>
              </section>

              <section className="checkout-card">
                <h2 className="card-title">選擇支付方式</h2>
                <div className="payment-methods">
                  {PAYMENT_OPTIONS.map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      className={`payment-chip ${
                        paymentKey === opt.key ? "selected" : ""
                      }`}
                      onClick={() => setPaymentKey(opt.key)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {/* 信用卡模擬輸入區 */}
                {paymentKey === "credit_card" && (
                  <div className="payment-detail-box">
                    <div className="detail-box-header">
                      <span>信用卡資訊（模擬環境）</span>
                      <button
                        type="button"
                        className="btn-fill-test"
                        onClick={fillTestCard}
                      >
                        填入測試卡號
                      </button>
                    </div>
                    <div className="form-group">
                      <label>卡號</label>
                      <input
                        type="text"
                        value={cardNumber}
                        onChange={(e) => setCardNumber(e.target.value)}
                        placeholder="4242 4242 4242 4242"
                        maxLength={19}
                      />
                    </div>
                    <div className="form-row">
                      <div className="form-group">
                        <label>有效期限 (MM/YY)</label>
                        <input
                          type="text"
                          value={cardExpiry}
                          onChange={(e) => setCardExpiry(e.target.value)}
                          placeholder="12/28"
                          maxLength={5}
                        />
                      </div>
                      <div className="form-group">
                        <label>安全碼 (CVV)</label>
                        <input
                          type="text"
                          value={cardCvv}
                          onChange={(e) => setCardCvv(e.target.value)}
                          placeholder="123"
                          maxLength={4}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {paymentKey === "line_pay" && (
                  <div className="payment-detail-box">
                    <p className="hint-text">
                      點擊「確認送出並付款」後，系統將模擬完成 LINE Pay 扣款並成立訂單。
                    </p>
                  </div>
                )}

                {paymentKey === "atm" && (
                  <div className="payment-detail-box">
                    <p className="hint-text">
                      銀行代碼：<strong>012（台北富邦）</strong><br />
                      虛擬帳號：<strong>9988-0123-4567-8901</strong>（請於 3 日內完成轉帳）
                    </p>
                  </div>
                )}

                {paymentKey === "cod" && (
                  <div className="payment-detail-box">
                    <p className="hint-text">
                      商品送達時請將現金交付給配送人員即可完成付款。
                    </p>
                  </div>
                )}
              </section>
            </div>

            {/* 右欄：商品清單與金額摘要 */}
            <aside className="checkout-right">
              <section className="checkout-card summary-card">
                <h2 className="card-title">訂單明細 ({cartItems.length})</h2>
                <ul className="summary-items-list">
                  {cartItems.map((item) => (
                    <li key={item.id} className="summary-item">
                      <img
                        src={item.image || "/images/slide030.webp"}
                        alt={item.title}
                      />
                      <div className="item-text">
                        <p className="title">{item.title}</p>
                        <span className="spec">
                          規格：{item.spec || "單一規格"} × {item.quantity || 1}
                        </span>
                      </div>
                      <strong className="price">
                        $
                        {(
                          Number(item.price || 0) * Number(item.quantity || 1)
                        ).toLocaleString()}
                      </strong>
                    </li>
                  ))}
                </ul>

                {/* 折價券輸入 */}
                <div className="coupon-row">
                  <input
                    type="text"
                    placeholder="輸入折扣碼（測試：MOMO100）"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                  />
                  <button type="button" onClick={handleApplyCoupon}>
                    套用
                  </button>
                </div>

                {/* 金額計算 */}
                <div className="cost-breakdown">
                  <div className="cost-row">
                    <span>商品小計</span>
                    <span>${subtotal.toLocaleString()}</span>
                  </div>
                  <div className="cost-row">
                    <span>運費（滿 ${FREE_SHIPPING_THRESHOLD} 免運）</span>
                    <span>
                      {shippingCost === 0 ? "免運費" : `$${shippingCost}`}
                    </span>
                  </div>
                  {discountAmount > 0 && (
                    <div className="cost-row discount">
                      <span>折價券 ({appliedCoupon.code})</span>
                      <span>-${discountAmount.toLocaleString()}</span>
                    </div>
                  )}
                  <div className="cost-row total">
                    <span>應付總金額</span>
                    <span className="total-amount">
                      <small>$</small>
                      {totalAmount.toLocaleString()}
                    </span>
                  </div>
                </div>

                <button
                  type="submit"
                  className="btn-submit-order"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? "訂單建立中..." : "確認送出並付款"}
                </button>
              </section>
            </aside>
          </form>
        ) : (
          /* 步驟 2：訂單成立成功頁 */
          <section className="checkout-success-card">
            <div className="success-icon">✓</div>
            <h2>訂單已成功成立！</h2>
            <p className="order-no-text">
              訂單編號：<strong>{createdOrder?.orderNumber}</strong>
            </p>
            <div className="success-meta">
              <p>收件人：{createdOrder?.recipientName}</p>
              <p>聯絡電話：{createdOrder?.recipientPhone}</p>
              <p>配送地址：{createdOrder?.shippingAddress}</p>
              <p>付款方式：{createdOrder?.paymentMethod}</p>
              <p className="total-line">
                總金額：
                <strong>
                  ${Number(createdOrder?.totalAmount || 0).toLocaleString()}
                </strong>
              </p>
            </div>
            <div className="success-actions">
              <button
                type="button"
                className="btn-view-orders"
                onClick={() => navigate("/orders")}
              >
                前往查詢歷史訂單
              </button>
              <button
                type="button"
                className="btn-back-home"
                onClick={() => navigate("/")}
              >
                繼續逛逛
              </button>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

export default Checkout;