(function () {
  "use strict";

  const MANUAL_KEY = "TRUESKY_MANUAL_LOGIN_OK";
  const MANUAL_UNTIL_KEY = "TRUESKY_MANUAL_LOGIN_UNTIL";
  const PENDING_KEY = "TRUESKY_AUTH_REDIRECT_PENDING";
  const PENDING_TIME_KEY = "TRUESKY_AUTH_PENDING_TIME";
  const EMAIL_KEY = "TRUESKY_LOGIN_EMAIL";
  const MANUAL_MAX_MS = 30 * 24 * 60 * 60 * 1000;
  const STARTUP_WATCHDOG_MS = 25000;
  let resolved = false;
  let watchdogTimer = null;

  function get(store, key) {
    try { return store.getItem(key); } catch (_) { return null; }
  }
  function set(store, key, value) {
    try { store.setItem(key, value); } catch (_) {}
  }
  function remove(store, key) {
    try { store.removeItem(key); } catch (_) {}
  }
  function clearWatchdog() {
    if (watchdogTimer !== null) clearTimeout(watchdogTimer);
    watchdogTimer = null;
  }
  function revealPage() {
    if (resolved) return;
    resolved = true;
    clearWatchdog();
    document.documentElement.classList.remove("truesky-auth-loading");
  }

  function clearPending() {
    remove(sessionStorage, PENDING_KEY);
    remove(sessionStorage, PENDING_TIME_KEY);
    remove(localStorage, PENDING_KEY);
    remove(localStorage, PENDING_TIME_KEY);
    remove(sessionStorage, "TRUESKY_GOOGLE_REDIRECT_PENDING");
    remove(localStorage, "TRUESKY_GOOGLE_REDIRECT_PENDING");
  }
  function manualIsRecent() {
    if (get(sessionStorage, MANUAL_KEY) === "1") return true;
    const until = Number(get(localStorage, MANUAL_UNTIL_KEY) || "0");
    return Number.isFinite(until) && until > Date.now();
  }
  function setManualLogin(user) {
    set(sessionStorage, MANUAL_KEY, "1");
    set(localStorage, MANUAL_UNTIL_KEY, String(Date.now() + MANUAL_MAX_MS));
    if (user && (user.email || user.displayName)) set(sessionStorage, EMAIL_KEY, user.email || user.displayName);
  }
  function clearManualLogin() {
    remove(sessionStorage, MANUAL_KEY);
    remove(sessionStorage, EMAIL_KEY);
    remove(localStorage, MANUAL_UNTIL_KEY);
    clearPending();
  }

  function applyUserToPage(user) {
    const apply = function () {
      if (!document.body) return;
      if (!user) {
        window.user = {};
        window.currentUser = "User";
        document.body.setAttribute("data-user-id", "");
        document.body.setAttribute("data-current-user", "User");
        return;
      }
      const displayName = user.displayName || (user.email ? user.email.split("@")[0] : "User");
      const photoURL = user.photoURL || "/images/misc/anonymouse.png";
      window.user = Object.assign({}, window.user || {}, {
        id: user.uid,
        uid: user.uid,
        email: user.email || null,
        display_name: displayName,
        profile_image: photoURL,
        photoURL: photoURL
      });
      window.currentUser = displayName;
      document.body.setAttribute("data-user-id", user.uid || "");
      document.body.setAttribute("data-current-user", displayName);
    };
    if (document.body) apply();
    else document.addEventListener("DOMContentLoaded", apply, { once: true });
  }

  function updateAccountControls(user) {
    const update = function () {
      const loginButton = document.getElementById("accountLoginBtn");
      const loginSection = document.getElementById("account-login-section");
      const logoutSection = document.getElementById("logout-section");
      if (loginSection) loginSection.hidden = Boolean(user);
      if (loginButton) loginButton.hidden = Boolean(user);
      if (logoutSection) logoutSection.hidden = !user;
      const logoutButton = document.getElementById("logoutBtn");
      if (logoutButton && logoutButton.dataset.authBound !== "true") {
        logoutButton.dataset.authBound = "true";
        logoutButton.addEventListener("click", async () => {
          const message = document.getElementById("accountAuthMessage");
          logoutButton.disabled = true;
          if (message) message.textContent = "";
          try {
            await window.TrueSkyAuth.signOut();
            if (message) message.textContent = "You have signed out.";
          } catch (error) {
            console.error("Erro ao sair da conta Firebase:", error);
            if (message) message.textContent = "Could not sign out. Please try again.";
          } finally {
            logoutButton.disabled = false;
          }
        });
      }
    };
    if (document.body) update();
    else document.addEventListener("DOMContentLoaded", update, { once: true });
  }

  window.TrueSkyAuth = window.TrueSkyAuth || {};
  window.TrueSkyAuth.hasManualLogin = manualIsRecent;
  window.TrueSkyAuth.goToLogin = function () {
    window.location.assign("/login");
  };
  window.TrueSkyAuth.setManualLogin = setManualLogin;
  window.TrueSkyAuth.clearManualLogin = clearManualLogin;

  watchdogTimer = setTimeout(() => {
    if (resolved) return;
    revealPage();
  }, STARTUP_WATCHDOG_MS);

  const cfg = window.TRUESKY_FIREBASE_CONFIG || {};
  const required = ["apiKey", "authDomain", "projectId", "appId"];
  const configured = required.every((key) => {
    const value = String(cfg[key] || "");
    return value && !value.includes("COLE_") && !value.includes("SEU_PROJECT_ID") && !value.includes("SEU_PROJETO") && !value.includes("AQUI");
  });

  if (!configured || typeof window.firebase === "undefined") {
    revealPage();
    return;
  }

  try {
    if (!window.firebase.apps.length) window.firebase.initializeApp(cfg);
    const auth = window.firebase.auth();
    window.TrueSkyAuth.auth = auth;
    window.TrueSkyAuth.currentUser = null;

    window.TrueSkyAuth.signOut = async function () {
      await auth.signOut();
      clearManualLogin();
      window.TrueSkyAuth.currentUser = null;
      applyUserToPage(null);
      updateAccountControls(null);
      window.dispatchEvent(new CustomEvent("truesky-auth-changed", { detail: { user: null } }));
    };

    function allow(user) {
      if (!user) return;
      clearPending();
      window.TrueSkyAuth.currentUser = user;
      applyUserToPage(user);
      updateAccountControls(user);
      revealPage();
      window.dispatchEvent(new CustomEvent("truesky-auth-changed", { detail: { user } }));
    }

    (async function initializeAuthGuard() {
      try {
        await auth.setPersistence(window.firebase.auth.Auth.Persistence.LOCAL);
      } catch (err) {
        console.warn("Firebase persistence setup warning:", err);
      }

      auth.onAuthStateChanged((user) => {
        if (user) {
          allow(user);
          return;
        }
        window.TrueSkyAuth.currentUser = null;
        clearManualLogin();
        applyUserToPage(null);
        updateAccountControls(null);
        revealPage();
        window.dispatchEvent(new CustomEvent("truesky-auth-changed", { detail: { user: null } }));
      });
    })();
  } catch (err) {
    console.warn("Firebase auth guard error:", err);
    revealPage();
  }
})();
