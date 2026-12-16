import React, { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import firebase from "firebase/compat/app";
import "firebase/compat/firestore";
import { auth } from "../function/FirebaseConfig";
import "../css/product.scss";
import Header from "./Header";
import Searcher from "./Searcher";
import Footer1 from "./Footer1";
import Footer2 from "./Footer2";

// 預設展示資料（當 Firestore 尚未建檔時作為畫面預覽）
const MOCK_PRODUCT = {
  id: "0001",
  brand: "萊爾富 Hi-Life",
  title: "【萊爾富】精選人氣超值組合包 / 咖啡寄杯電子票券（即買即用）",
  subtitle: "限時快閃下殺★全台門市皆可兌換，分次領取超方便",
  originalPrice: 650,
  salePrice: 499,
  promotions: [
    "【滿額折】指定票券滿 $499 現折 $50",
    "【刷卡回饋】指定銀行刷卡最高享 5% mo幣回饋",
    "【快速到貨】付款完成後系統自動發送兌換條碼",
  ],
  specs: ["10杯超值組", "20杯家庭號", "30杯囤貨組"],
  images: [
    "https://via.placeholder.com/500x500/fff0f6/d62872?text=Product+Main+1",
    "https://via.placeholder.com/500x500/f5f5f5/333333?text=Product+Detail+2",
    "https://via.placeholder.com/500x500/e6f7ff/1890ff?text=Promo+Info+3",
  ],
  description:
    "本商品為電子兌換券，購買後可於會員中心查看條碼。憑條碼至全台萊爾富門市櫃台即可掃描兌換，無使用期限限制，自用送禮兩相宜。",
  specifications: [
    { label: "品牌名稱", value: "萊爾富 Hi-Life" },
    { label: "商品類型", value: "電子票券 / 門市兌換" },
    { label: "適用門市", value: "全台萊爾富實體門市（特殊門市除外）" },
    { label: "兌換期限", value: "無使用期限" },
  ],
};

function Product() {
  const { id } = useParams(); // 從網址 /product/:id 取得商品編號
  const navigate = useNavigate();

  // 商品資料與載入狀態
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);

  // 互動狀態（圖片切換、規格、數量、下方分頁）
  const [activeImgIndex, setActiveImgIndex] = useState(0);
  const [selectedSpec, setSelectedSpec] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [activeTab, setActiveTab] = useState("intro"); // intro | spec | notice
  const [toastMsg, setToastMsg] = useState("");

  // 從 Firebase Firestore 讀取對應商品資料
  useEffect(() => {
    const fetchProduct = async () => {
      setLoading(true);
      try {
        const db = firebase.firestore();
        const doc = await db.collection("products").doc(id).get();
  
        // 第 58、59 行：這樣後面的 doc.exists 和 doc.data() 才找得到 doc
        if (doc.exists) {
          const data = { id: doc.id, ...doc.data() };
          setProduct(data);
  
          if (Array.isArray(data.specOptions) && data.specOptions.length > 0) {
            setSelectedSpec(data.specOptions[0]);
          }
        }
      } catch (error) {
        console.error("讀取失敗：", error);
      } finally {
        setLoading(false);
      }
    };
  
    if (id) {
      fetchProduct();
    }
  }, [id]);

  // 顯示短暫提示訊息
  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(""), 2500);
  };

  // 數量加減控制
  const handleQuantityChange = (delta) => {
    setQuantity((prev) => Math.max(1, prev + delta));
  };

  // 加入購物車（可同步寫入 Firestore 該會員的購物車集合）
  const handleAddToCart = async (isDirectBuy = false) => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      alert("請先登入會員再進行購物！");
      navigate("/Login");
      return;
    }

    const specName = typeof selectedSpec === "object" ? selectedSpec?.name : selectedSpec || "單一規格";
    const finalPrice = typeof selectedSpec === "object" ? selectedSpec?.salePrice : product.salePrice;

    try {
      const db = firebase.firestore();
      // 將商品寫入 users/{uid}/cart 子集合中
      const cartItemId = `${product.id}_${selectedSpec}`;
      await db
        .collection("users")
        .doc(currentUser.uid)
        .collection("cart")
        .doc(cartItemId)
        .set(
          {
            productId: product.id,
            title: product.title,
            price: finalPrice, 
            spec: specName,
            price: product.salePrice,
            spec: selectedSpec,
            quantity: firebase.firestore.FieldValue.increment(quantity),
            image: product.images?.[0] || "",
            updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
          },
          { merge: true }
        );

      if (isDirectBuy) {
        navigate("/cart");
      } else {
        showToast("已成功加入購物車！");
      }
    } catch (error) {
      console.error("加入購物車失敗：", error);
      showToast("加入購物車失敗，請檢查 Firestore 權限規則");
    }
  };

  if (loading || !product) {
    return <div className="product-loading">商品資訊載入中...</div>;
  }

  return (
    <div className="momo-product-page">
      <Header />
      <Searcher />
      {/* 浮動提示條 */}
      {toastMsg && <div className="momo-toast">{toastMsg}</div>}

      <div className="product-container">
        {/* 麵包屑導覽 */}
        <nav className="breadcrumb">
          <Link to="/">首頁</Link> &gt; <span>本日主打</span> &gt;{" "}
          <span>{product.brand}</span> &gt;{" "}
          <span className="current">{product.title}</span>
        </nav>

        {/* 上半部主視覺卡片：左圖右文雙欄 */}
        <section className="product-main-card">
          {/* 左欄：主圖與縮圖切換 */}
          <div className="gallery-column">
            <div className="main-image-box">
              <img
                src={product.images?.[activeImgIndex]}
                alt={product.title}
              />
            </div>
            <div className="thumbnail-list">
              {product.images?.map((imgUrl, idx) => (
                <button
                  key={idx}
                  type="button"
                  className={`thumb-btn ${
                    activeImgIndex === idx ? "active" : ""
                  }`}
                  onMouseEnter={() => setActiveImgIndex(idx)}
                  onClick={() => setActiveImgIndex(idx)}
                >
                  <img src={imgUrl} alt={`縮圖 ${idx + 1}`} />
                </button>
              ))}
            </div>
          </div>

          {/* 右欄：商品標題、促銷價、活動、規格與購買按鈕 */}
          <div className="info-column">
            <h1 className="product-title">{product.title}</h1>
            {product.subtitle && (
              <p className="product-subtitle">{product.subtitle}</p>
            )}

            {/* momo 招牌粉底價格區塊 */}
            <div className="price-panel">
              <div className="price-row">
                <span className="label">市售價</span>
                <span className="original-price">
                  ${(selectedSpec?.originalPrice ?? product.originalPrice)?.toLocaleString()}
                </span>
              </div>
              <div className="price-row highlight">
                <span className="label">促銷價</span>
                <span className="sale-price">
                  <small>$</small>
                  {(selectedSpec?.salePrice ?? product.salePrice)?.toLocaleString()}
                </span>
                <span className="discount-badge">下殺優惠</span>
              </div>
            </div>

            {/* 優惠活動列表 */}
            {product.promotions && product.promotions.length > 0 && (
              <div className="promo-box">
                <span className="row-label">優惠活動</span>
                <ul className="promo-list">
                  {product.promotions.map((promo, index) => (
                    <li key={index}>
                      <span className="promo-tag">活動</span>
                      {promo}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* 情況 A：有隨規格變動價格的 specOptions（如商品 0003） */}
            {Array.isArray(product.specOptions) && product.specOptions.length > 0 && (
              <div className="option-row">
                <span className="row-label">選擇規格</span>
                <div className="spec-buttons">
                  {product.specOptions.map((item) => (
                    <button
                      key={item.name}
                      type="button"
                      className={`spec-chip ${
                        selectedSpec?.name === item.name ? "selected" : ""
                      }`}
                      onClick={() => setSelectedSpec(item)}
                    >
                      {item.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 情況 B：只有純文字規格的 specs（如商品 0001） */}
            {Array.isArray(product.specs) && product.specs.length > 0 && (
              <div className="option-row">
                <span className="row-label">選擇規格</span>
                <div className="spec-buttons">
                  {product.specs.map((spec) => (
                    <button
                      key={spec}
                      type="button"
                      className={`spec-chip ${selectedSpec === spec ? "selected" : ""}`}
                      onClick={() => setSelectedSpec(spec)}
                    >
                      {spec}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 購買數量 */}
            <div className="option-row">
              <span className="row-label">購買數量</span>
              <div className="quantity-stepper">
                <button
                  type="button"
                  onClick={() => handleQuantityChange(-1)}
                  disabled={quantity <= 1}
                >
                  −
                </button>
                <input type="text" value={quantity} readOnly />
                <button type="button" onClick={() => handleQuantityChange(1)}>
                  +
                </button>
              </div>
            </div>

            {/* 行動呼籲按鈕（加入購物車 + 立即購買） */}
            <div className="action-buttons">
              <button
                type="button"
                className="btn-add-cart"
                onClick={() => handleAddToCart(false)}
              >
                加入購物車
              </button>
              <button
                type="button"
                className="btn-buy-now"
                onClick={() => handleAddToCart(true)}
              >
                立即購買
              </button>
            </div>
          </div>
        </section>

        {/* 下半部：商品介紹 / 詳細規格 / 購物須知 分頁區 */}
        <section className="product-detail-tabs">
          <div className="tab-header">
            <button
              type="button"
              className={activeTab === "intro" ? "active" : ""}
              onClick={() => setActiveTab("intro")}
            >
              商品特色
            </button>
            <button
              type="button"
              className={activeTab === "spec" ? "active" : ""}
              onClick={() => setActiveTab("spec")}
            >
              詳細規格
            </button>
            <button
              type="button"
              className={activeTab === "notice" ? "active" : ""}
              onClick={() => setActiveTab("notice")}
            >
              購物須知
            </button>
          </div>

          <div className="tab-body">
            {activeTab === "intro" && (
              <div className="tab-intro">
                <h3>商品說明</h3>
                <p>{product.description}</p>
              </div>
            )}

            {activeTab === "spec" && (
              <table className="spec-table">
                <tbody>
                  {product.specifications?.map((item, i) => (
                    <tr key={i}>
                      <th>{item.label}</th>
                      <td>{item.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {activeTab === "notice" && (
              <ul className="notice-list">
                <li>
                  商品顏色與包裝依實際到貨為準，電子票券一經兌換完畢恕不退貨。
                </li>
                <li>
                  依照消費者保護法規定，線上購物消費者均享有商品到貨七天猶豫期之權益。
                </li>
              </ul>
            )}
          </div>
        </section>
      </div>
      <Footer1 />
      <Footer2 />
    </div>
  );
}

export default Product;