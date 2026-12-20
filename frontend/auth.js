const authPanel = document.getElementById("auth-panel");
const authConfig = window.CELESTUDY_FIREBASE_CONFIG;
const authConfigured = Boolean(authConfig?.apiKey && authConfig?.projectId && authConfig?.authDomain && authConfig?.storageBucket);
let authClient = null;
let authDatabase = null;
let authMode = "signin";
let activeUser = null;
let savedGuestProgress = "";
let signupNotice = "";
let signupNoticeIsError = false;

function setAuthMessage(message, isError = false) {
  const element = document.getElementById("auth-message");
  if (!element) return;
  element.textContent = message;
  element.classList.toggle("is-error", isError);
  element.hidden = !message;
}

function renderAuthForm() {
  const signingIn = authMode === "signin";
  document.getElementById("auth-title").textContent = signingIn ? "Sign in" : "Create your account";
  document.getElementById("auth-description").textContent = signingIn
    ? "Pick up where you left off in your study space."
    : "Create an account to save your study progress and collection.";
  const password = document.getElementById("auth-password");
  password.autocomplete = signingIn ? "current-password" : "new-password";
  document.querySelector(".auth-submit").innerHTML = `${signingIn ? "Sign in" : "Create account"} <span>→</span>`;
  document.querySelector('[data-auth-action="toggle-mode"]').textContent = signingIn
    ? "Create an account"
    : "Already have an account? Sign in";
  document.querySelector('[data-auth-action="reset-password"]').hidden = !signingIn;
}

function showProfileForm() {
  const email = activeUser.email || "your email address";
  authPanel.innerHTML = `
    <div class="eyebrow">ONE LAST STEP</div>
    <h2 id="auth-title">Set up your profile</h2>
    <p>Your collection will be saved to ${escapeAuthHtml(email)}. You can add a profile picture later.</p>
    <div id="auth-message" class="auth-message" role="status" hidden></div>
    <form id="profile-setup-form">
      <label for="profile-first-name">First name</label>
      <input id="profile-first-name" name="firstName" maxlength="40" autocomplete="given-name" required>
      <label for="profile-username">Username</label>
      <input id="profile-username" name="username" maxlength="20" minlength="3" pattern="[A-Za-z0-9_]{3,20}" autocomplete="username" required>
      <small class="auth-help">3–20 letters, numbers, or underscores. Usernames are unique.</small>
      <button class="button button-primary auth-submit" type="submit">Continue to Celestudy <span>→</span></button>
    </form>
    <button class="text-link auth-sign-out" type="button" data-auth-action="sign-out">Not you? Sign out</button>`;
  if (signupNotice) setAuthMessage(signupNotice, signupNoticeIsError);
}

function escapeAuthHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
}

function authErrorMessage(error) {
  const messages = {
    "auth/email-already-in-use": "An account already uses that email. Try signing in instead.",
    "auth/invalid-email": "Enter a valid email address.",
    "auth/invalid-credential": "The email or password is incorrect.",
    "auth/user-not-found": "No account was found for that email.",
    "auth/wrong-password": "The email or password is incorrect.",
    "auth/weak-password": "Choose a password with at least 6 characters.",
    "auth/too-many-requests": "Too many attempts. Wait a bit and try again.",
    "profile/username-taken": "That username is already taken. Try another."
  };
  return messages[error.code] || "Couldn't complete that request. Check your details and try again.";
}

function finishSignIn() {
  window.location.replace("index.html");
}

async function handleAuthState(user) {
  activeUser = user;
  if (!user) {
    renderAuthForm();
    setAuthMessage("");
    return;
  }
  setAuthMessage("Checking your account…");
  try {
    const profile = await authDatabase.collection("users").doc(user.uid).get();
    if (authClient.currentUser?.uid !== user.uid) return;
    if (profile.exists) {
      finishSignIn();
      return;
    }
    if (savedGuestProgress) {
      try {
        localStorage.setItem(`study-club-v1-user-${user.uid}`, savedGuestProgress);
      } catch (error) {
        console.error("Could not save this browser's study progress to the new account.", error);
        setAuthMessage("Your account is ready, but guest progress could not be imported.", true);
      }
    }
    showProfileForm();
  } catch (error) {
    console.error("Could not check the account profile.", error);
    setAuthMessage("Couldn't load your account. Check your connection and try again.", true);
    const retryButton = document.getElementById("auth-profile-retry");
    if (retryButton) retryButton.hidden = false;
  }
}

function showFirebaseSetupError() {
  authPanel.innerHTML = `
    <div class="eyebrow">WELCOME TO CELESTUDY</div>
    <h2>Account setup needed</h2>
    <p>Connect a Firebase project to enable sign-in and create an account.</p>
    <div class="auth-message is-error" role="alert">Add your Firebase web app settings to frontend/firebase-config.js, then reload this page.</div>`;
}

if (!authConfigured || !window.firebase) {
  showFirebaseSetupError();
} else {
  try {
    const app = firebase.apps.length ? firebase.app() : firebase.initializeApp(authConfig);
    authClient = app.auth();
    authDatabase = app.firestore();
    authClient.onAuthStateChanged(handleAuthState, error => {
      console.error("Could not check the Firebase sign-in state.", error);
      setAuthMessage("Couldn't check your sign-in status. Reload the page to try again.", true);
    });
  } catch (error) {
    console.error("Could not initialize Firebase for sign-in.", error);
    showFirebaseSetupError();
  }
}

document.addEventListener("click", async event => {
  const button = event.target.closest("[data-auth-action]");
  if (!button) return;
  if (button.dataset.authAction === "toggle-mode") {
    authMode = authMode === "signin" ? "signup" : "signin";
    setAuthMessage("");
    renderAuthForm();
  } else if (button.dataset.authAction === "retry-profile") {
    button.hidden = true;
    await handleAuthState(activeUser);
  } else if (button.dataset.authAction === "reset-password") {
    const email = document.getElementById("auth-email").value.trim();
    if (!email) {
      setAuthMessage("Enter your email address first.", true);
      document.getElementById("auth-email").focus();
      return;
    }
    try {
      await authClient.sendPasswordResetEmail(email);
      setAuthMessage("Password reset email sent. Check your inbox.");
    } catch (error) {
      console.error("Could not send a password reset email.", error);
      setAuthMessage(authErrorMessage(error), true);
    }
  } else if (button.dataset.authAction === "sign-out") {
    try {
      await authClient.signOut();
    } catch (error) {
      console.error("Could not sign out.", error);
      setAuthMessage("Couldn't sign out. Please try again.", true);
    }
  }
});

document.addEventListener("submit", async event => {
  const form = event.target;
  if (form.matches("#auth-form")) {
    event.preventDefault();
    if (!authClient) return;
    const data = new FormData(form);
    const email = String(data.get("email") || "").trim();
    const password = String(data.get("password") || "");
    const submit = form.querySelector('button[type="submit"]');
    submit.disabled = true;
    setAuthMessage("");
    try {
      if (authMode === "signup") {
        savedGuestProgress = localStorage.getItem("study-club-v1") || "";
        const credential = await authClient.createUserWithEmailAndPassword(email, password);
        if (savedGuestProgress) {
          try {
            localStorage.setItem(`study-club-v1-user-${credential.user.uid}`, savedGuestProgress);
          } catch (error) {
            console.error("Could not import guest study progress.", error);
          }
        }
        try {
          await credential.user.sendEmailVerification();
          signupNotice = "Account created. A verification email has been sent.";
        } catch (error) {
          console.error("Could not send the account verification email.", error);
          signupNotice = "Account created, but the verification email could not be sent.";
          signupNoticeIsError = true;
        }
        if (document.getElementById("profile-setup-form")) setAuthMessage(signupNotice, signupNoticeIsError);
      } else {
        await authClient.signInWithEmailAndPassword(email, password);
      }
    } catch (error) {
      console.error("Could not complete the sign-in or sign-up request.", error);
      setAuthMessage(authErrorMessage(error), true);
      submit.disabled = false;
    }
  } else if (form.matches("#profile-setup-form")) {
    event.preventDefault();
    const data = new FormData(form);
    const firstName = String(data.get("firstName") || "").trim();
    const username = String(data.get("username") || "").trim().toLowerCase();
    if (!firstName || firstName.length > 40 || !/^[A-Za-z0-9_]{3,20}$/.test(username)) {
      setAuthMessage("Enter a first name and a username with 3–20 letters, numbers, or underscores.", true);
      return;
    }
    const submit = form.querySelector('button[type="submit"]');
    submit.disabled = true;
    setAuthMessage("");
    try {
      const usernameLower = username.toLowerCase();
      const profileRef = authDatabase.collection("users").doc(activeUser.uid);
      const usernameRef = authDatabase.collection("usernames").doc(usernameLower);
      await authDatabase.runTransaction(async transaction => {
        const usernameSnapshot = await transaction.get(usernameRef);
        if (usernameSnapshot.exists) {
          const error = new Error("Username already taken.");
          error.code = "profile/username-taken";
          throw error;
        }
        transaction.set(usernameRef, { uid: activeUser.uid, usernameLower });
        transaction.set(profileRef, {
          uid: activeUser.uid,
          firstName,
          username,
          usernameLower,
          picturePath: "",
          createdAt: firebase.firestore.FieldValue.serverTimestamp(),
          updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        });
      });
      finishSignIn();
    } catch (error) {
      console.error("Could not save the new account profile.", error);
      setAuthMessage(authErrorMessage(error), true);
      submit.disabled = false;
    }
  }
});

if (authClient) renderAuthForm();
