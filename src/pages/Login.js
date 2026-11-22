import React, { useEffect, useRef } from "react";
import { useNavigate } from 'react-router-dom'; // 1. 引入 useNavigate 來切換網址關閉彈窗[cite: 5]
import firebase from "firebase/compat/app";
import "firebase/compat/auth";
import * as firebaseui from "firebaseui";
import "firebaseui/dist/firebaseui.css"; // 官方 CSS 樣式
import { auth } from "../function/FirebaseConfig"; // 引入你在 src/firebase.js 匯出的 auth
import "../css/login.scss";

// 1. 設定 FirebaseUI 的登入選項 (uiConfig)
const uiConfig = {
  signInFlow: "popup",
  // 登入成功後的重導向頁面
  signInSuccessUrl: "/",
  // 顯示哪些登入方式（如 Email、Google 登入）
  signInOptions: [
    firebase.auth.EmailAuthProvider.PROVIDER_ID,
    firebase.auth.GoogleAuthProvider.PROVIDER_ID,
  ],
  // 必須加入這行，條款連結才會渲染出來[cite: 1, 2]
  credentialHelper: firebaseui.auth.CredentialHelper.NONE,
  callbacks: {
    signInSuccessWithAuthResult: function (authResult, redirectUrl) {
      return true;
    },
  },
  // 也可以設定服務條款或隱私權政策連結
  tosUrl: "./Terms",
  privacyPolicyUrl: "./Privacy",
};

function Login() {
  const elementRef = useRef(null);
  const navigate = useNavigate(); // 2. 初始化導航功能[cite: 5]

  // 定義關閉登入畫面的函式（導回首頁）
  const handleClose = () => {
    navigate('/');
  };

  useEffect(() => {
    // 取得或建立單一 AuthUI 實例
    const ui =
      firebaseui.auth.AuthUI.getInstance() || new firebaseui.auth.AuthUI(auth);

    // 將 FirebaseUI 渲染到 DOM 節點上
    if (elementRef.current) {
      ui.start(elementRef.current, uiConfig);
    }

    // 元件卸載時清理，防止衝突
    return () => {
      ui.reset();
    };
  }, []);

  return (
    /* 3. 外層加上 onClick={handleClose}，點白框以外就會離開 */
    <div className="out-window" onClick={handleClose}>
      {/* 內層加上 stopPropagation()，防止點到白框內部時誤關視窗 */}
      <div className="in-window" onClick={(e) => e.stopPropagation()}>
        <button onClick={handleClose} aria-label="關閉登入視窗">
          &times;
        </button>
        <h2>會員登入</h2>
        {/* 提供 DOM 節點供 FirebaseUI 掛載 */}
        <div ref={elementRef} />
      </div>
    </div>
  );
}

export default Login;
