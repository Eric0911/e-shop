import React, { useState, useEffect, useMemo } from "react";
import { useNavigate, Link } from "react-router-dom";
import firebase from "firebase/compat/app";
import "firebase/compat/firestore";
import { auth } from "../function/FirebaseConfig";
import "../css/cart.scss";

function Cart() {
  const navigate = useNavigate();

  const [cartItems, setCartItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [userUid, setUserUid] = useState(null);
  const [memberName, setMemberName] = useState("");
  const [selectedIds, setSelectedIds] = useState([]);
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [toastMsg, setToastMsg] = useState("");

  // 結帳表單資訊（於結帳彈窗中填寫）
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [recipientName, setRecipientName] = useState("");
  const [recipientPhone, setRecipientPhone] = useState("");
  const [shippingAddress, setShippingAddress] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("信用卡一次付清");

  // 顯示短暫提示訊息
  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(""), 2500);
  };

  // 1. 監聽登入狀態並從 Firestore 讀取該會員的購物車
  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (user) => {
      if (!user) {
        navigate("/Login");
        return;
      }

      setUserUid(user.uid);
      setMemberName(user.displayName || "親愛的會員");
      setRecipientName(user.displayName || "");

      try {
        const db = firebase.firestore();
        const snapshot = await db
          .collection("users")
          .doc(user.uid)
          .collection("cart")
          .orderBy("updatedAt", "desc")
          .get();

        const list = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));

        setCartItems(list);
        // 預設全選
        setSelectedIds(list.map((item) => item.id));
      } catch (error) {
        console.error("讀取購物車失敗：", error);
        showToast("讀取購物車失敗，請檢查 Firestore 權限規則");
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, [navigate]);

  // 2. 勾選 / 取消勾選單筆商品
  const toggleSelect = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  // 全選 / 取消全選
  const isAllSelected =
    cartItems.length > 0 && cartItems.every((item) => selectedIds.includes(item.id));

  const handleToggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(cartItems.map((item) => item.id));
    }
  };

  // 3. 修改商品數量（同步更新 Firestore）
  const handleQuantityChange = async (item, delta) => {
    if (!userUid) return;
    const newQty = Math.max(1, Number(item.quantity || 1) + delta);
    if (newQty === item.quantity) return;

    try {
      const db = firebase.firestore();
      await db
        .collection("users")
        .doc(userUid)
        .collection("cart")
        .doc(item.id)
        .update({
          quantity: newQty,
          updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
        });

      setCartItems((prev) =>
        prev.map((c) => (c.id === item.id ? { ...c, quantity: newQty } : c))
      );
    } catch (error) {
      console.error("更新數量失敗：", error);
      showToast("更新數量失敗，請稍後再試");
    }
  };

  // 4. 移除單筆商品
  const handleRemoveItem = async (id) => {
    if (!userUid) return;
    try {
      const db = firebase.firestore();
      await db
        .collection("users")
        .doc(userUid)
        .collection("cart")
        .doc(id)
        .delete();

      setCartItems((prev) => prev.filter((c) => c.id !== id));
      setSelectedIds((prev) => prev.filter((itemId) => itemId !== id));
      showToast("已將商品從購物車移除");
    } catch (error) {
      console.error("移除商品失敗：", error);
      showToast("移除失敗，請稍後再試");
    }
  };

  // 批次移除已勾選商品
  const handleBatchRemove = async () => {
    if (selectedIds.length === 0 || !userUid) return;
    try {
      const db = firebase.firestore();
      const batch = db.batch();
      selectedIds.forEach((id) => {
        const ref = db
          .collection("users")
          .doc(userUid)
          .collection("cart")
          .doc(id);
        batch.delete(ref);
      });
      await batch.commit();

      setCartItems((prev) => prev.filter((c) => !selectedIds.includes(c.id)));
      setSelectedIds([]);
      showToast(`已移除 ${selectedIds.length} 項商品`);
    } catch (error) {
      console.error("批次移除失敗：", error);
      showToast("批次移除失敗，請稍後再試");
    }
  };

  // 5. 計算已勾選商品的總金額與總件數
  const selectedItems = useMemo(
    () => cartItems.filter((item) => selectedIds.includes(item.id)),
    [cartItems, selectedIds]
  );

  const totalAmount = useMemo(
    () =>
      selectedItems.reduce(
        (sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 1),
        0
      ),
    [selectedItems]
  );

  const totalQuantity = useMemo(
    () => selectedItems.reduce((sum, item) => sum + Number(item.quantity || 1), 0),
    [selectedItems]
  );

  // 免運門檻計算（滿 490 免運）
  const shippingFee = totalAmount === 0 || totalAmount >= 490 ? 0 : 80;
  const finalAmount = totalAmount + shippingFee;

  // 6. 送出結帳：建立訂單至 users/{uid}/orders 並刪除已結帳的購物車項目
  const handleConfirmCheckout = async (e) => {
    e.preventDefault();
    if (!userUid || selectedItems.length === 0) return;

    if (!recipientName.trim() || !recipientPhone.trim() || !shippingAddress.trim()) {
      showToast("請完整填寫收件人資訊");
      return;
    }

    setIsCheckingOut(true);
    try {
      const db = firebase.firestore();
      const orderNo = `ORD-${Date.now().toString().slice(-8)}`;

      const orderData = {
        orderNumber: orderNo,
        status: "pending",
        totalAmount: finalAmount,
        recipientName: recipientName.trim(),
        recipientPhone: recipientPhone.trim(),
        shippingAddress: shippingAddress.trim(),
        paymentMethod,
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
        items: selectedItems.map((item) => ({
          productId: item.productId || item.id,
          title: item.title,
          spec: item.spec || "單一規格",
          price: Number(item.price || 0),
          quantity: Number(item.quantity || 1),
          image: item.image || "",
        })),
      };

      const batch = db.batch();
      const newOrderRef = db
        .collection("users")
        .doc(userUid)
        .collection("orders")
        .doc();
      batch.set(newOrderRef, orderData);

      selectedItems.forEach((item) => {
        const cartRef = db
          .collection("users")
          .doc(userUid)
          .collection("cart")
          .doc(item.id);
        batch.delete(cartRef);
      });

      await batch.commit();

      setShowCheckoutModal(false);
      alert(`訂單建立成功！\n訂單編號：${orderNo}`);
      navigate("/orders");
    } catch (error) {
      console.error("結帳失敗：", error);
      showToast("結帳失敗，請稍後再試");
    } finally {
      setIsCheckingOut(false);
    }
  };

  if (loading) {
    return <div className="cart-loading">購物車載入中...</div>;
  }

  return (
    <div className="cart-page">
      {toastMsg && <div className="momo-toast">{toastMsg}</div>}

      <div className="cart-container">
        {/* 左側：會員功能導覽側邊欄（與 MemberCenter / 截圖一致） */}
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
            <li className="active">我的購物車</li>
            <li onClick={() => navigate("/coupons")}>我的折價券</li>
            <li onClick={() => navigate("/tracklist")}>追蹤商品清單</li>
            <li onClick={() => navigate("/orders")}>歷史訂單查詢</li>
            <li onClick={() => navigate("/contact")}>聯繫客服</li>
            <li onClick={() => navigate("/")}>返回首頁逛逛</li>
          </ul>
        </aside>

        {/* 右側：購物車主內容區 */}
        <section className="cart-content-card">
          <div className="card-header">
            <h2>我的購物車</h2>
            <span className="cart-count">共 {cartItems.length} 項商品</span>
          </div>

          {cartItems.length === 0 ? (
            <div className="empty-cart-card">
              <p>您的購物車目前是空的，快去挑選喜歡的商品吧！</p>
              <Link to="/" className="go-shopping-btn">
                去首頁逛逛
              </Link>
            </div>
          ) : (
            <div className="cart-layout">
              {/* 商品清單區 */}
              <div className="cart-items-section">
                <div className="batch-bar">
                  <label className="select-all">
                    <input
                      type="checkbox"
                      checked={isAllSelected}
                      onChange={handleToggleSelectAll}
                    />
                    全選 ({selectedIds.length}/{cartItems.length})
                  </label>
                  <button
                    type="button"
                    className="batch-del-btn"
                    disabled={selectedIds.length === 0}
                    onClick={handleBatchRemove}
                  >
                    刪除已選商品
                  </button>
                </div>

                <div className="items-list">
                  {cartItems.map((item) => {
                    const isSelected = selectedIds.includes(item.id);
                    const subtotal =
                      Number(item.price || 0) * Number(item.quantity || 1);

                    return (
                      <div key={item.id} className="cart-item-row">
                        <input
                          type="checkbox"
                          className="item-checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelect(item.id)}
                        />

                        <Link
                          to={`/Product/${item.productId || item.id}`}
                          className="item-thumb"
                        >
                          <img
                            src={item.image || "/images/slide030.webp"}
                            alt={item.title}
                          />
                        </Link>

                        <div className="item-info">
                          <Link
                            to={`/Product/${item.productId || item.id}`}
                            className="item-title"
                          >
                            {item.title}
                          </Link>
                          <span className="item-spec">
                            規格：{item.spec || "單一規格"}
                          </span>
                          <span className="unit-price">
                            單價：${Number(item.price || 0).toLocaleString()}
                          </span>
                        </div>

                        <div className="quantity-stepper">
                          <button
                            type="button"
                            onClick={() => handleQuantityChange(item, -1)}
                            disabled={item.quantity <= 1}
                          >
                            −
                          </button>
                          <input type="text" value={item.quantity || 1} readOnly />
                          <button
                            type="button"
                            onClick={() => handleQuantityChange(item, 1)}
                          >
                            +
                          </button>
                        </div>

                        <div className="item-subtotal">
                          <small>$</small>
                          {subtotal.toLocaleString()}
                        </div>

                        <button
                          type="button"
                          className="btn-remove"
                          onClick={() => handleRemoveItem(item.id)}
                        >
                          刪除
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 底部／右側結帳摘要列 */}
              <div className="cart-summary-bar">
                <div className="summary-details">
                  <div className="summary-row">
                    <span>已選商品：{totalQuantity} 件</span>
                    <span>
                      小計：${totalAmount.toLocaleString()} ｜ 運費：
                      {shippingFee === 0 ? "免運費" : `$${shippingFee}`}
                    </span>
                  </div>
                  <div className="summary-total">
                    <span>應付總金額：</span>
                    <span className="total-price">
                      <small>$</small>
                      {finalAmount.toLocaleString()}
                    </span>
                  </div>
                </div>

                <div className="summary-actions">
                  <button
                    type="button"
                    className="btn-checkout"
                    disabled={selectedItems.length === 0}
                    onClick={() => setShowCheckoutModal(true)}
                  >
                    前往結帳 ({selectedItems.length})
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* 結帳收件資訊確認彈窗 */}
      {showCheckoutModal && (
        <div
          className="checkout-modal-overlay"
          onClick={() => setShowCheckoutModal(false)}
        >
          <div
            className="checkout-modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="close-btn"
              onClick={() => setShowCheckoutModal(false)}
            >
              &times;
            </button>
            <h3>填寫收件與付款資訊</h3>

            <form onSubmit={handleConfirmCheckout}>
              <div className="form-group">
                <label>收件人姓名 *</label>
                <input
                  type="text"
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label>聯絡電話 *</label>
                <input
                  type="tel"
                  placeholder="例如：0912-345-678"
                  value={recipientPhone}
                  onChange={(e) => setRecipientPhone(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label>配送地址 *</label>
                <input
                  type="text"
                  placeholder="請輸入完整收件地址"
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label>付款方式</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                >
                  <option value="信用卡一次付清">信用卡一次付清</option>
                  <option value="貨到付款">貨到付款</option>
                  <option value="LINE Pay">LINE Pay</option>
                  <option value="ATM 轉帳">ATM 轉帳</option>
                </select>
              </div>

              <div className="modal-total">
                實付金額：<strong>${finalAmount.toLocaleString()}</strong>
              </div>

              <div className="modal-btns">
                <button
                  type="button"
                  className="btn-cancel"
                  onClick={() => setShowCheckoutModal(false)}
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="btn-confirm"
                  disabled={isCheckingOut}
                >
                  {isCheckingOut ? "訂單建立中..." : "確認送出訂單"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Cart;