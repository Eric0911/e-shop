import React, { useState, useEffect, useMemo } from "react";
import { useNavigate, Link } from "react-router-dom";
import firebase from "firebase/compat/app";
import "firebase/compat/firestore";
import { auth } from "../function/FirebaseConfig";
import "../css/trackList.scss";

// 篩選頁籤中文對照表
const FILTER_TABS = {
  all: "全部追蹤",
  priceDrop: "降價提醒",
  inStock: "目前有貨",
  outOfStock: "暫時缺貨",
};

function TrackList() {
  const navigate = useNavigate();

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [memberName, setMemberName] = useState("");
  const [userUid, setUserUid] = useState(null);

  // 互動與篩選狀態
  const [activeTab, setActiveTab] = useState("all");
  const [sortBy, setSortBy] = useState("newest"); // newest | priceAsc | priceDesc | dropPercent
  const [searchKeyword, setSearchKeyword] = useState("");
  const [selectedIds, setSelectedIds] = useState([]);
  const [toastMsg, setToastMsg] = useState("");

  // 目標價提醒彈窗狀態
  const [alertItem, setAlertItem] = useState(null);
  const [targetPriceInput, setTargetPriceInput] = useState("");

  // 顯示短暫提示訊息
  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(""), 2500);
  };

  // 1. 監聽登入狀態並從 Firestore 抓取該會員的追蹤清單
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
          .collection("tracklist")
          .orderBy("addedAt", "desc")
          .get();

        const list = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));

        setItems(list);
      } catch (error) {
        console.error("讀取追蹤清單失敗：", error);
        showToast("讀取追蹤清單失敗，請檢查 Firestore 權限");
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, [navigate]);

  // 2. 篩選與排序後的商品清單
  const filteredItems = useMemo(() => {
    const kw = searchKeyword.trim().toLowerCase();

    let result = items.filter((item) => {
      const price = Number(item.salePrice || 0);
      const original = Number(item.originalPrice || price);
      const target = Number(item.targetPrice || 0);
      const inStock = item.inStock !== false;
      const isPriceDrop = price < original || (target > 0 && price <= target);

      if (activeTab === "priceDrop" && !isPriceDrop) return false;
      if (activeTab === "inStock" && !inStock) return false;
      if (activeTab === "outOfStock" && inStock) return false;

      if (kw) {
        const titleMatch = (item.title || "").toLowerCase().includes(kw);
        const brandMatch = (item.brand || "").toLowerCase().includes(kw);
        return titleMatch || brandMatch;
      }

      return true;
    });

    result.sort((a, b) => {
      if (sortBy === "priceAsc") {
        return Number(a.salePrice || 0) - Number(b.salePrice || 0);
      }
      if (sortBy === "priceDesc") {
        return Number(b.salePrice || 0) - Number(a.salePrice || 0);
      }
      if (sortBy === "dropPercent") {
        const dropA = a.originalPrice ? (a.originalPrice - a.salePrice) / a.originalPrice : 0;
        const dropB = b.originalPrice ? (b.originalPrice - b.salePrice) / b.originalPrice : 0;
        return dropB - dropA;
      }
      // newest
      const timeA = a.addedAt?.toMillis ? a.addedAt.toMillis() : 0;
      const timeB = b.addedAt?.toMillis ? b.addedAt.toMillis() : 0;
      return timeB - timeA;
    });

    return result;
  }, [items, activeTab, sortBy, searchKeyword]);

  // 3. 勾選 / 取消勾選單筆商品
  const toggleSelect = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  // 全選 / 取消全選目前顯示的商品
  const isAllSelected =
    filteredItems.length > 0 &&
    filteredItems.every((item) => selectedIds.includes(item.id));

  const handleToggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredItems.map((item) => item.id));
    }
  };

  // 4. 加入購物車（寫入 users/{uid}/cart，與 ProductDetail.js 一致）
  const handleAddToCart = async (item) => {
    if (!userUid) return;
    if (item.inStock === false) {
      showToast("此商品目前缺貨中，無法加入購物車");
      return;
    }

    const specName = item.spec || "單一規格";
    const finalPrice = Number(item.salePrice || 0);

    try {
      const db = firebase.firestore();
      const cartItemId = `${item.productId || item.id}_${specName}`;

      await db
        .collection("users")
        .doc(userUid)
        .collection("cart")
        .doc(cartItemId)
        .set(
          {
            productId: item.productId || item.id,
            title: item.title,
            price: finalPrice,
            spec: specName,
            quantity: firebase.firestore.FieldValue.increment(1),
            image: item.image || "",
            updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
          },
          { merge: true }
        );

      showToast(`已將「${item.title.slice(0, 12)}...」加入購物車`);
    } catch (error) {
      console.error("加入購物車失敗：", error);
      showToast("加入購物車失敗，請稍後再試");
    }
  };

  // 批次加入購物車
  const handleBatchAddToCart = async () => {
    const targets = items.filter(
      (item) => selectedIds.includes(item.id) && item.inStock !== false
    );
    if (targets.length === 0) {
      showToast("請先勾選有貨的商品");
      return;
    }

    for (const item of targets) {
      await handleAddToCart(item);
    }
    setSelectedIds([]);
    showToast(`已成功將 ${targets.length} 項商品加入購物車！`);
  };

  // 5. 移除追蹤商品
  const handleRemoveItem = async (id) => {
    if (!userUid) return;
    try {
      const db = firebase.firestore();
      await db
        .collection("users")
        .doc(userUid)
        .collection("tracklist")
        .doc(id)
        .delete();

      setItems((prev) => prev.filter((item) => item.id !== id));
      setSelectedIds((prev) => prev.filter((itemId) => itemId !== id));
      showToast("已從追蹤清單移除");
    } catch (error) {
      console.error("移除失敗：", error);
      showToast("移除失敗，請稍後再試");
    }
  };

  // 批次移除追蹤
  const handleBatchRemove = async () => {
    if (selectedIds.length === 0 || !userUid) return;
    try {
      const db = firebase.firestore();
      const batch = db.batch();
      selectedIds.forEach((id) => {
        const ref = db
          .collection("users")
          .doc(userUid)
          .collection("tracklist")
          .doc(id);
        batch.delete(ref);
      });
      await batch.commit();

      setItems((prev) => prev.filter((item) => !selectedIds.includes(item.id)));
      setSelectedIds([]);
      showToast(`已移除 ${selectedIds.length} 項追蹤商品`);
    } catch (error) {
      console.error("批次移除失敗：", error);
      showToast("批次移除失敗，請稍後再試");
    }
  };

  // 6. 開啟目標價提醒彈窗並儲存
  const openAlertModal = (item) => {
    setAlertItem(item);
    setTargetPriceInput(item.targetPrice ? String(item.targetPrice) : "");
  };

  const handleSaveTargetPrice = async (e) => {
    e.preventDefault();
    if (!alertItem || !userUid) return;

    const newTarget = Number(targetPriceInput);
    if (!newTarget || newTarget <= 0) {
      showToast("請輸入有效的目標金額");
      return;
    }

    try {
      const db = firebase.firestore();
      await db
        .collection("users")
        .doc(userUid)
        .collection("tracklist")
        .doc(alertItem.id)
        .update({
          targetPrice: newTarget,
          updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
        });

      setItems((prev) =>
        prev.map((item) =>
          item.id === alertItem.id ? { ...item, targetPrice: newTarget } : item
        )
      );
      setAlertItem(null);
      showToast("已設定降價提醒目標價！");
    } catch (error) {
      console.error("設定目標價失敗：", error);
      showToast("設定失敗，請稍後再試");
    }
  };

  if (loading) {
    return <div className="tracklist-loading">追蹤商品清單載入中...</div>;
  }

  return (
    <div className="tracklist-page">
      {/* 浮動提示條 */}
      {toastMsg && <div className="momo-toast">{toastMsg}</div>}

      <div className="tracklist-container">
        {/* 左側：會員功能導覽側邊欄（與 MemberCenter / OrderHistory 一致） */}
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
            <li className="active">追蹤商品清單</li>
            <li onClick={() => navigate("/orders")}>歷史訂單查詢</li>
            <li onClick={() => navigate("/contact")}>聯繫客服</li>
            <li onClick={() => navigate("/")}>返回首頁逛逛</li>
          </ul>
        </aside>

        {/* 右側：追蹤商品清單主內容區 */}
        <section className="tracklist-content-card">
          <div className="card-header">
            <h2>追蹤商品清單</h2>
            <span className="item-count">共 {filteredItems.length} 件商品</span>
          </div>

          {/* 篩選頁籤與搜尋／排序工具列 */}
          <div className="toolbar-row">
            <div className="status-tabs">
              {Object.keys(FILTER_TABS).map((key) => (
                <button
                  key={key}
                  type="button"
                  className={`tab-btn ${activeTab === key ? "active" : ""}`}
                  onClick={() => setActiveTab(key)}
                >
                  {FILTER_TABS[key]}
                </button>
              ))}
            </div>

            <div className="filter-controls">
              <input
                type="text"
                className="search-input"
                placeholder="搜尋商品名稱或品牌..."
                value={searchKeyword}
                onChange={(e) => setSearchKeyword(e.target.value)}
              />
              <select
                className="sort-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                <option value="newest">加入時間：新到舊</option>
                <option value="priceAsc">價格：低到高</option>
                <option value="priceDesc">價格：高到低</option>
                <option value="dropPercent">降價幅度優先</option>
              </select>
            </div>
          </div>

          {/* 批次操作列 */}
          {filteredItems.length > 0 && (
            <div className="batch-action-bar">
              <label className="select-all-label">
                <input
                  type="checkbox"
                  checked={isAllSelected}
                  onChange={handleToggleSelectAll}
                />
                全選 ({selectedIds.length}/{filteredItems.length})
              </label>

              <div className="batch-btns">
                <button
                  type="button"
                  className="batch-cart-btn"
                  disabled={selectedIds.length === 0}
                  onClick={handleBatchAddToCart}
                >
                  批次加入購物車
                </button>
                <button
                  type="button"
                  className="batch-del-btn"
                  disabled={selectedIds.length === 0}
                  onClick={handleBatchRemove}
                >
                  批次移除
                </button>
              </div>
            </div>
          )}

          {/* 商品清單列表 */}
          {filteredItems.length === 0 ? (
            <div className="empty-tracklist">
              <p>目前沒有符合條件的追蹤商品</p>
              <Link to="/" className="go-shopping-btn">
                去首頁逛逛
              </Link>
            </div>
          ) : (
            <div className="tracklist-grid">
              {filteredItems.map((item) => {
                const isSelected = selectedIds.includes(item.id);
                const price = Number(item.salePrice || 0);
                const original = Number(item.originalPrice || price);
                const hasDrop = price < original;
                const dropAmount = hasDrop ? original - price : 0;
                const inStock = item.inStock !== false;

                return (
                  <div
                    key={item.id}
                    className={`tracklist-item-card ${!inStock ? "out-of-stock" : ""}`}
                  >
                    <div className="item-check">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelect(item.id)}
                      />
                    </div>

                    <Link
                      to={`/Product/${item.productId || item.id}`}
                      className="item-thumb-link"
                    >
                      <img
                        src={item.image || "/images/slide030.webp"}
                        alt={item.title}
                      />
                      {!inStock && <span className="soldout-mask">暫時缺貨</span>}
                    </Link>

                    <div className="item-info">
                      <div className="item-tags">
                        {item.brand && (
                          <span className="brand-tag">{item.brand}</span>
                        )}
                        {hasDrop && (
                          <span className="drop-tag">
                            已降 ${dropAmount.toLocaleString()}
                          </span>
                        )}
                        {item.targetPrice > 0 && (
                          <span
                            className={`alert-tag ${
                              price <= item.targetPrice ? "reached" : ""
                            }`}
                          >
                            目標價 ${Number(item.targetPrice).toLocaleString()}
                            {price <= item.targetPrice ? " (已達標)" : ""}
                          </span>
                        )}
                      </div>

                      <Link
                        to={`/Product/${item.productId || item.id}`}
                        className="item-title"
                      >
                        {item.title}
                      </Link>
                      <p className="item-spec">
                        規格：{item.spec || "單一規格"}
                      </p>
                    </div>

                    <div className="item-price-box">
                      {hasDrop && (
                        <span className="original-price">
                          ${original.toLocaleString()}
                        </span>
                      )}
                      <span className="sale-price">
                        <small>$</small>
                        {price.toLocaleString()}
                      </span>
                    </div>

                    <div className="item-actions">
                      <button
                        type="button"
                        className="btn-add-cart"
                        disabled={!inStock}
                        onClick={() => handleAddToCart(item)}
                      >
                        {inStock ? "加入購物車" : "缺貨中"}
                      </button>
                      <button
                        type="button"
                        className="btn-alert"
                        onClick={() => openAlertModal(item)}
                      >
                        降價提醒
                      </button>
                      <button
                        type="button"
                        className="btn-remove"
                        onClick={() => handleRemoveItem(item.id)}
                      >
                        移除
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* 設定降價提醒彈窗（雙層 Modal 結構） */}
      {alertItem && (
        <div
          className="alert-modal-overlay"
          onClick={() => setAlertItem(null)}
        >
          <div
            className="alert-modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="close-btn"
              onClick={() => setAlertItem(null)}
            >
              &times;
            </button>
            <h3>設定降價目標提醒</h3>
            <p className="modal-item-name">{alertItem.title}</p>
            <p className="modal-current-price">
              目前售價：
              <strong>
                ${Number(alertItem.salePrice || 0).toLocaleString()}
              </strong>
            </p>
            <form onSubmit={handleSaveTargetPrice}>
              <label htmlFor="targetPrice">當價格低於以下金額時提醒我：</label>
              <input
                type="number"
                id="targetPrice"
                min="1"
                placeholder="請輸入目標價格"
                value={targetPriceInput}
                onChange={(e) => setTargetPriceInput(e.target.value)}
                required
              />
              <div className="modal-btns">
                <button
                  type="button"
                  className="btn-cancel"
                  onClick={() => setAlertItem(null)}
                >
                  取消
                </button>
                <button type="submit" className="btn-save">
                  儲存提醒
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default TrackList;