import React, { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import firebase from "firebase/compat/app";
import "firebase/compat/auth";
import "firebase/compat/firestore"; // 若要將會員資料存入 Firestore 可保留
import { auth } from "../function/FirebaseConfig";
import "../css/register.scss";

function Register() {
  const navigate = useNavigate();

  // 控制註冊步驟：1 = 手機認證, 2 = 設定密碼, 3 = 會員資料
  const [step, setStep] = useState(1);

  // 步驟 1 狀態：手機驗證
  const [phone, setPhone] = useState("");
  const [verifyCode, setVerifyCode] = useState("");
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [confirmationResult, setConfirmationResult] = useState(null);

  // 步驟 2 狀態：設定密碼
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // 步驟 3 狀態：會員資料（對應你提供的 momo 畫面）
  const [fullName, setFullName] = useState("");
  const [birthday, setBirthday] = useState("");
  const [email, setEmail] = useState("");
  const [referralCode, setReferralCode] = useState("");
  const [subscribeNewsletter, setSubscribeNewsletter] = useState(true);

  // 錯誤提示與送出狀態
  const [errorMsg, setErrorMsg] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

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

  // 元件關閉時清理 reCAPTCHA，避免再次開啟報錯
  useEffect(() => {
    return () => {
      if (window.recaptchaVerifier) {
        window.recaptchaVerifier.clear();
        window.recaptchaVerifier = null;
      }
    };
  }, []);

  // 【步驟 1】發送簡訊驗證碼
  const handleSendCode = async () => {
    setErrorMsg("");
    if (!/^09\d{8}$/.test(phone)) {
      setErrorMsg("請輸入正確的 10 碼手機號碼（例如：0912345678）");
      return;
    }

    try {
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

  // 【步驟 1 送出】驗證簡訊碼 -> 進入步驟 2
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
        setStep(2);
      } else {
        setErrorMsg("請先點擊「取得驗證碼」");
      }
    } catch (error) {
      setErrorMsg("驗證碼錯誤或已過期，請重新輸入");
    }
  };

  // 【步驟 2 送出】檢查密碼 -> 進入步驟 3（會員資料）
  const handleStep2Submit = (e) => {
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

    setStep(3);
  };

  // 【步驟 3 送出】檢查會員資料並完成註冊
  const handleCompleteRegister = async (e) => {
    e.preventDefault();
    setErrorMsg("");

    if (!fullName.trim()) {
      setErrorMsg("請填寫真實中文姓名");
      return;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setErrorMsg("請填寫正確的 Email 信箱");
      return;
    }

    setIsSubmitting(true);
    try {
      const currentUser = auth.currentUser;
      if (currentUser) {
        // 1. 更新 Firebase Auth 顯示名稱
        await currentUser.updateProfile({
          displayName: fullName.trim(),
        });

        // 2. 將完整會員資料寫入 Firestore 的 users 集合（若專案有啟用 Firestore）
        const db = firebase.firestore();
        await db.collection("users").doc(currentUser.uid).set(
          {
            uid: currentUser.uid,
            phone,
            name: fullName.trim(),
            birthday: birthday || "",
            email: email.trim(),
            referralCode: referralCode.trim(),
            subscribeNewsletter,
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
          },
          { merge: true }
        );
      }

      // 註冊完成，自動關閉彈窗並導回首頁
      navigate("/");
    } catch (error) {
      console.error("儲存會員資料失敗：", error);
      // 即使 Firestore 尚未設定規則，也先完成畫面跳轉
      navigate("/");
    } finally {
      setIsSubmitting(false);
    }
  };

  // 判斷步驟 3 必填欄位是否皆已填寫（用來控制註冊按鈕顏色）
  const isStep3Valid = fullName.trim() !== "" && email.trim() !== "";

  return (
    <div className="register-overlay" onClick={handleClose}>
      <div className="register-card" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="close-btn"
          onClick={handleClose}
          aria-label="關閉註冊視窗"
        >
          &times;
        </button>

        {/* momo 風格圓圈三步驟進度條 */}
        <div className="momo-stepper">
          <div className={`step-item ${step >= 1 ? "active" : ""}`}>
            <div className="circle">{step > 1 ? "✓" : "1"}</div>
            <span>手機認證</span>
          </div>
          <div className={`arrow ${step >= 2 ? "active" : ""}`}>⟶</div>
          <div className={`step-item ${step >= 2 ? "active" : ""}`}>
            <div className="circle">{step > 2 ? "✓" : "2"}</div>
            <span>設定密碼</span>
          </div>
          <div className={`arrow ${step >= 3 ? "active" : ""}`}>⟶</div>
          <div className={`step-item ${step === 3 ? "active" : ""}`}>
            <div className="circle">3</div>
            <span>會員資料</span>
          </div>
        </div>

        {/* 錯誤提示區塊 */}
        {errorMsg && <div className="error-banner">{errorMsg}</div>}

        {/* ==================== 步驟 1：手機認證 ==================== */}
        {step === 1 && (
          <form onSubmit={handleVerifyStep1} className="register-form">
            <h2 className="section-heading">手機認證</h2>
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
        )}

        {/* ==================== 步驟 2：設定密碼（momo 風格） ==================== */}
        {step === 2 && (
          <form onSubmit={handleStep2Submit} className="momo-password-form">
            <h2 className="section-heading">設定密碼</h2>

            {/* 密碼欄位 */}
            <div className="underline-field">
              <div className="input-line">
                <label>密碼</label>
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="請輸入密碼"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <div className="field-actions">
                  {/* 有輸入文字時才顯示「圓底白叉」一鍵清除按鈕 */}
                  {password && (
                    <button
                      type="button"
                      className="clear-circle-btn"
                      onClick={() => setPassword("")}
                      aria-label="清除密碼"
                    >
                      &times;
                    </button>
                  )}
                  {/* 切換顯示/隱藏密碼的眼睛圖示 */}
                  <button
                    type="button"
                    className="momo-eye-btn"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? "隱藏密碼" : "顯示密碼"}
                  >
                    {showPassword ? (
                      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    ) : (
                      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
                        <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
                        <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
                        <line x1="2" y1="2" x2="22" y2="22" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>
              <p className="helper-text">
                密碼需為6-15位英數字混合，英文需區分大小寫。
              </p>
            </div>

            {/* 確認密碼欄位 */}
            <div className="underline-field">
              <div className="input-line">
                <label>確認密碼</label>
                <input
                  type={showConfirmPassword ? "text" : "password"}
                  placeholder="請再次輸入密碼"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
                <div className="field-actions">
                  {confirmPassword && (
                    <button
                      type="button"
                      className="clear-circle-btn"
                      onClick={() => setConfirmPassword("")}
                      aria-label="清除確認密碼"
                    >
                      &times;
                    </button>
                  )}
                  <button
                    type="button"
                    className="momo-eye-btn"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    aria-label={showConfirmPassword ? "隱藏確認密碼" : "顯示確認密碼"}
                  >
                    {showConfirmPassword ? (
                      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    ) : (
                      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
                        <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
                        <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
                        <line x1="2" y1="2" x2="22" y2="22" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* 滿版桃紅膠囊型「下一步」按鈕 */}
            <button type="submit" className="momo-pill-next-btn">
              下一步
            </button>
          </form>
        )}

        {/* ==================== 步驟 3：會員資料（截圖畫面） ==================== */}
        {step === 3 && (
          <form onSubmit={handleCompleteRegister} className="momo-profile-form">
            <h2 className="section-heading">會員資料</h2>

            {/* 姓名（必填） */}
            <div className="underline-field">
              <div className="input-line">
                <label>
                  姓名<span className="required">*</span>
                </label>
                <input
                  type="text"
                  placeholder="請填寫真實中文姓名"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </div>
              <p className="helper-text">請填寫真實中文姓名，避免影響退款資料核對</p>
            </div>

            {/* 生日 */}
            <div className="underline-field">
              <div className="input-line">
                <label>生日</label>
                <input
                  type="text"
                  onFocus={(e) => (e.target.type = "date")}
                  onBlur={(e) => {
                    if (!e.target.value) e.target.type = "text";
                  }}
                  placeholder="請輸入您的出生年月日"
                  value={birthday}
                  onChange={(e) => setBirthday(e.target.value)}
                />
              </div>
            </div>

            {/* Email（必填） */}
            <div className="underline-field">
              <div className="input-line">
                <label>
                  Email<span className="required">*</span>
                </label>
                <input
                  type="email"
                  placeholder="example@mail.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <p className="helper-text">請填寫正確的Email信箱</p>
            </div>

            {/* 推薦碼 */}
            <div className="underline-field">
              <div className="input-line">
                <label>推薦碼</label>
                <input
                  type="text"
                  placeholder="輸入推薦人推薦碼(會員編號)※非必填"
                  value={referralCode}
                  onChange={(e) => setReferralCode(e.target.value)}
                />
              </div>
            </div>

            {/* 電子報勾選 */}
            <div className="newsletter-checkbox">
              <input
                type="checkbox"
                id="subscribeNewsletter"
                checked={subscribeNewsletter}
                onChange={(e) => setSubscribeNewsletter(e.target.checked)}
              />
              <label htmlFor="subscribeNewsletter">
                我願意收到電子報並享多重會員折扣訊息
              </label>
            </div>

            {/* 註冊按鈕：未填完必填時呈淺灰色，填完變桃紅色 */}
            <button
              type="submit"
              className={`register-pill-btn ${isStep3Valid ? "ready" : ""}`}
              disabled={isSubmitting}
            >
              {isSubmitting ? "處理中..." : "註冊"}
            </button>
          </form>
        )}

        {step === 1 && (
          <div className="switch-login">
            已經是會員了嗎？<Link to="/Login">立即登入</Link>
          </div>
        )}

        <div id="recaptcha-container"></div>
      </div>
    </div>
  );
}

export default Register;