/* ============================================================
   雲端資料庫設定（Firebase Firestore）
   把 Firebase 網頁應用程式的設定貼在下面（做法見 README.md）。
   沒填的話，網站會自動用「本機模式」：可以編輯，但資料只存在這個瀏覽器。
   這些值不是密碼，放在公開網頁是正常的；安全性靠 Firestore 規則控制。
   ============================================================ */
window.FIREBASE_CONFIG = {
  apiKey: '',
  authDomain: '',
  projectId: '',
  storageBucket: '',
  messagingSenderId: '',
  appId: ''
};

// 資料存放的集合：每個行程是這個集合底下獨立的一份文件（一般不用改）
window.FIREBASE_DOC = { collection: 'trips' };
