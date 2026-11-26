import React, { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import firebase from "firebase/compat/app";
import "firebase/compat/auth";
import { auth } from "../function/FirebaseConfig"; // 沿用你專案的 FirebaseConfig
import "../css/register.scss";

function Register() {
  const navigate = useNavigate();

  // 控制註冊步驟：1 = 手機驗證, 2 = 填寫密碼與會員資料
  const [step, setStep] = useState(1);

  // 表單欄位狀態
  const [phone, setPhone] = useState("");
  const [verifyCode, setVerifyCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [agreeTerms, setAgreeTerms] = useState(false);

  // 倒數計時與提示訊息
  const [countdown, setCountdown] = useState(0);
  const [errorMsg, setErrorMsg] = useState("");
  const [confirmationResult, setConfirmationResult] = useState(null);

  // 關閉註冊視窗（導回首頁）
  const handleClose = () => {
    navigate("/");
  };

  // 驗證碼重新發送倒數計時器
  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setInterval(() => {
      setCountdown((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [countdown]);

  // 在元件關閉時清理 reCAPTCHA
  useEffect(() => {
    return () => {
      if (window.recaptchaVerifier) {
        window.recaptchaVerifier.clear();
        window.recaptchaVerifier = null;
      }
    };
  }, []);

  const handleSendCode = async () => {
    setErrorMsg("");
    if (!/^09\d{8}$/.test(phone)) {
      setErrorMsg("請輸入正確的 10 碼手機號碼（例如：0912345678）");
      return;
    }
  
    try {
      // 先清理可能殘留的舊實例，確保綁定到目前畫面上的 #recaptcha-container
      if (window.recaptchaVerifier) {
        window.recaptchaVerifier.clear();
        window.recaptchaVerifier = null;
      }
  
      window.recaptchaVerifier = new firebase.auth.RecaptchaVerifier(
        "recaptcha-container",
        { size: "invisible" }
      );
  
      const formattedPhone = "+886" + phone.substring(1);
      const confirmation = await auth.signInWithPhoneNumber(
        formattedPhone,
        window.recaptchaVerifier
      );
  
      setConfirmationResult(confirmation);
      setCountdown(60);
    } catch (error) {
      console.error("發送簡訊失敗：", error);
      if (window.recaptchaVerifier) {
        window.recaptchaVerifier.clear();
        window.recaptchaVerifier = null;
      }
      setErrorMsg("驗證碼發送失敗：" + error.message);
    }
  };

  // 步驟一送出：驗證簡訊碼
  const handleVerifyStep1 = async (e) => {
    e.preventDefault();
    setErrorMsg("");

    if (!agreeTerms) {
      setErrorMsg("請先勾選同意服務條款與隱私權政策");
      return;
    }
    if (!verifyCode || verifyCode.length < 6) {
      setErrorMsg("請輸入 6 位數簡訊驗證碼");
      return;
    }

    try {
      if (confirmationResult) {
        await confirmationResult.confirm(verifyCode);
        setStep(2); // 驗證成功，進入第二步設定密碼
      } else {
        setErrorMsg("請先點擊「取得驗證碼」");
      }
    } catch (error) {
      setErrorMsg("驗證碼錯誤或已過期，請重新輸入");
    }
  };

  // 步驟二送出：完成註冊
  const handleCompleteRegister = (e) => {
    e.preventDefault();
    setErrorMsg("");

    if (password.length < 6) {
      setErrorMsg("密碼長度請設定至少 6 個字元");
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg("兩次輸入的密碼不一致");
      return;
    }

    // 此處可搭配 Firestore 儲存會員額外資料（如手機號碼、建立時間）
    navigate("/"); // 註冊完成自動導回首頁並關閉彈窗
  };

  return (
    /* 外層：半透明黑底遮罩，點擊白框外離開[cite: 2] */
    <div className="register-overlay" onClick={handleClose}>
      {/* 內層：白色註冊卡片，阻止點擊事件穿透[cite: 2] */}
      <div className="register-card" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="close-btn"
          onClick={handleClose}
          aria-label="關閉註冊視窗"
        >
          &times;
        </button>

        <h2 className="register-title">會員註冊</h2>

        {/* 步驟指示條（momo 風格分步引導） */}
        <div className="step-indicator">
          <span className={step === 1 ? "active" : "done"}>1. 手機驗證</span>
          <span className="divider">›</span>
          <span className={step === 2 ? "active" : ""}>2. 設定資料</span>
        </div>

        {/* 錯誤提示區塊 */}
        {errorMsg && <div className="error-banner">{errorMsg}</div>}

        {step === 1 ? (
          <form onSubmit={handleVerifyStep1} className="register-form">
            <div className="form-group">
              <label>手機號碼</label>
              <input
                type="tel"
                maxLength="10"
                placeholder="請輸入手機號碼（如 0912345678）"
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
                required
              />
            </div>

            <div className="form-group">
              <label>簡訊驗證碼</label>
              <div className="code-input-row">
                <input
                  type="text"
                  maxLength="6"
                  placeholder="請輸入 6 位數驗證碼"
                  value={verifyCode}
                  onChange={(e) =>
                    setVerifyCode(e.target.value.replace(/\D/g, ""))
                  }
                />
                <button
                  type="button"
                  className="send-code-btn"
                  onClick={handleSendCode}
                  disabled={countdown > 0}
                >
                  {countdown > 0 ? `${countdown}秒後重發` : "取得驗證碼"}
                </button>
              </div>
            </div>

            {/* 條款同意勾選框（連結至你設定的 /terms 與 /privacy）[cite: 1, 2] */}
            <div className="terms-checkbox">
              <input
                type="checkbox"
                id="agreeTerms"
                checked={agreeTerms}
                onChange={(e) => setAgreeTerms(e.target.checked)}
              />
              <label htmlFor="agreeTerms">
                我已閱讀並同意{" "}
                <Link to="/terms" target="_blank">
                  服務條款
                </Link>{" "}
                與{" "}
                <Link to="/privacy" target="_blank">
                  隱私權政策
                </Link>
              </label>
            </div>

            <button type="submit" className="submit-btn">
              下一步
            </button>
          </form>
        ) : (
          <form onSubmit={handleCompleteRegister} className="register-form">
            <div className="form-group">
              <label>設定登入密碼</label>
              <input
                type="password"
                placeholder="請輸入 6 碼以上英數字密碼"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label>確認密碼</label>
              <input
                type="password"
                placeholder="請再次輸入密碼"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </div>

            <button type="submit" className="submit-btn">
              完成註冊
            </button>
          </form>
        )}

        {/* 底部切換至登入連結 */}
        <div className="switch-login">
          已經是會員了嗎？<Link to="/Login">立即登入</Link>
        </div>

        {/* Firebase 隱形驗證容器 */}
        <div id="recaptcha-container"></div>
      </div>
    </div>
  );
}

export default Register;