"use strict";

// Show temporary error messages (matches pattern from sharedNatal.js)
function showTemporaryError(container, message, duration = 5000) {
  if (!container) return;
  container.textContent = message;
  setTimeout(() => {
    container.textContent = "";
  }, duration);
}

document.getElementById("deleteAccountBtn").addEventListener("click", async () => {
  const confirmCheckbox = document.getElementById(
    "confirmDeleteAccountCheckbox"
  );
  if (!confirmCheckbox.checked) {
    // Do nothing if the checkbox isn't checked
    return;
  }
  showLoading();
  try {
    const response = await fetch("/deleteAccount", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin"
    });
    const data = await response.json();
    const errorContainer = document.getElementById("deleteAccountMessage");
    if (data.success) {
      try {
        if (window.TrueSkyAuth?.signOut) await window.TrueSkyAuth.signOut();
      } catch (error) {
        console.error("Could not sign out after account deletion:", error);
        showTemporaryError(errorContainer, "Account deleted, but sign-out failed. Please sign out manually.");
        return;
      }
      showTemporaryError(errorContainer, "Account deleted successfully.");
    } else if (data.error) {
      showTemporaryError(errorContainer, data.error);
    }
  } catch (error) {
    console.error("Unable to delete account:", error);
    const errorContainer = document.getElementById("deleteAccountMessage");
    showTemporaryError(errorContainer, "Unable to delete account. Please try again.");
  } finally {
    hideLoading();
  }
});
