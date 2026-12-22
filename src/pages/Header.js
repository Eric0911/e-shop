import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { auth } from "../function/FirebaseConfig";

function Header() {
  // 1. 建立 user 狀態，用來記錄目前是否已登入（null 代表未登入）
  const [user, setUser] = useState(null);

  // 2. 監聽 Firebase 登入狀態變化，登入或登出時畫面會自動切換[cite: 15]
  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((currentUser) => {
      setUser(currentUser);
    });
    return () => unsubscribe();
  }, []);

  // 3. 處理「登出」點擊事件
  const handleLogout = (e) => {
    e.preventDefault(); // 阻止 <a href="/"> 預設的直接跳轉行為
    auth.signOut().then(() => {});
  };

  return (
    <header>
      <div className="gray-background">
        <div className="fix-header">
          <ul className="left-menu">
            <li className="cursor-color">
              <a href="/">回首頁</a>
            </li>
            <div className="buried-search">
              <input
                id="buried-input"
                type="text"
                placeholder="請輸入關鍵字或品號"
              />
              <button>搜尋</button>
            </div>
          </ul>
          <ul className="right-menu">
            {/* 4. 條件渲染：如果 user 存在（已登入），只渲染「登出」；否則渲染「登入」與「註冊」[cite: 15] */}
            {user ? (
              <li className="menu-bar cursor-color auth">
                <a id="logout" href="/" onClick={handleLogout}>
                  登出
                </a>
              </li>
            ) : (
              <>
                <li className="menu-bar cursor-color unauth">
                  <Link to="/Login" id="login">
                    登入
                  </Link>
                </li>
                <li className="menu-bar cursor-color unauth">
                  <Link to="/register">註冊</Link>
                </li>
              </>
            )}
            <li className="menu-bar cursor-color">
              <Link to="/member">會員中心</Link>
            </li>
            <li className="menu-bar cursor-color">
              <Link to="/orders">訂單查詢</Link>
            </li>
            <li className="menu-bar cursor-color">
              <Link to="/tracklist">追蹤清單</Link>
            </li>
            <li className="menu-bar cursor-color">
              <Link to="/coupons">折價券</Link>
            </li>
            <li className="menu-bar cursor-color">
              <Link to="/cart">購物車</Link>
            </li>
          </ul>
        </div>
      </div>
    </header>
  );
}

export default Header;
