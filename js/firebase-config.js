/* ============================================================
   雲端資料庫設定（Firebase Firestore）
   把 Firebase 網頁應用程式的設定貼在下面（做法見 README.md）。
   沒填的話，網站會自動用「本機模式」：可以編輯，但資料只存在這個瀏覽器。
   這些值不是密碼，放在公開網頁是正常的；安全性靠 Firestore 規則控制。
   ============================================================ */
window.FIREBASE_CONFIG = {
  apiKey: "AIzaSyBtS1i9g2Fs4AP7LALAOjSq-XpZXQaEP1I",
  authDomain: "kyoto-trip-3e9fd.firebaseapp.com",
  projectId: "kyoto-trip-3e9fd",
  storageBucket: "kyoto-trip-3e9fd.firebasestorage.app",
  messagingSenderId: "640294578537",
  appId: "1:640294578537:web:784c7741ea00550b7875f8"
};

// 資料存放的位置：集合 / 文件。想分成多本行程可以改文件名稱。
window.FIREBASE_DOC = { collection: 'trips', id: 'kyoto' };
