import { connectWebSocket } from "./messages.js";

// validation
function validateEmail(email) {
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!email) return false;
  if (email.includes(" ")) return false;
  return re.test(String(email).toLowerCase());
}

function validatePassword(password) {
  if (!password) return false;
  if (password.includes(" ")) return false;
  return password.length >= 8;
}

function validateAge(age) {
  if (age === undefined || age === null) return false;
  return age >= 13 && age <= 120;
}

function validateNickname(nickname) {
  if (!nickname) return false;
  if (nickname.includes(" ")) return false;
  const re = /^[a-zA-Z0-9_-]{3,20}$/;
  return re.test(String(nickname));
}

function showError(elementId, message) {
  const errorElement = document.getElementById(elementId);
  errorElement.textContent = message;
  errorElement.classList.remove("hidden");
}

function hideError(elementId) {
  const errorElement = document.getElementById(elementId);
  errorElement.textContent = "";
  errorElement.classList.add("hidden");
}

export async function loginHandler(event) {
  event.preventDefault();
  hideError("login-error");

  const nickname = document.getElementById("nickname").value.trim();
  const password = document.getElementById("password").value;
  const submitBtn = event.target.querySelector('button[type="submit"]');

  if (!nickname) {
    showError("login-error", "Please enter your nickname or email");
    return;
  }

  if (!password) {
    showError("login-error", "Please enter your password");
    return;
  }

  if (password.length < 8) {
    showError("login-error", "Password must be at least 8 characters");
    return;
  }

  // Set loading state
  submitBtn.disabled = true;
  const originalHTML = submitBtn.innerHTML;

  submitBtn.innerHTML = '<div class="button-spinner"></div>';

  try {
    const response = await fetch("/api/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        identifier: nickname,
        password: password,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      showError("login-error", data.error || data.message || "Login failed");
      submitBtn.disabled = false;
      submitBtn.innerHTML = originalHTML;
      return;
    }

    connectWebSocket(data.nickname);

    // Login successful - save username and show toast
    sessionStorage.setItem("loginSuccess", "true");
    if (data.userdata) {
      sessionStorage.setItem("nickname", data.userdata.nickname);
      sessionStorage.setItem(
        "fullname",
        `${data.userdata.first_name} ${data.userdata.last_name}`
      );
      sessionStorage.setItem("age", data.userdata.age);
      sessionStorage.setItem("gender", data.userdata.gender);
    }
    window.location.reload();
  } catch (error) {
    console.error("Login error:", error);
    showError("login-error", "Network error. Please try again.");
    submitBtn.disabled = false;
    submitBtn.innerHTML = originalHTML;
  }
}

export async function registerHandler(event) {
  event.preventDefault();
  hideError("register-error");

  const nickname = document.getElementById("reg-nickname").value.trim();
  const firstName = document.getElementById("first-name").value.trim();
  const lastName = document.getElementById("last-name").value.trim();
  const age = parseInt(document.getElementById("age").value);
  const gender = document.getElementById("gender").value;
  const email = document.getElementById("reg-email").value.trim();
  const password = document.getElementById("reg-password").value;

  if (!validateNickname(nickname)) {
    showError(
      "register-error",
      "Invalid nickname. Must be 3-20 characters, alphanumeric or underscores only."
    );
    return;
  }
  if (!firstName || !lastName) {
    showError("register-error", "First name and last name are required");
    return;
  }
  if (!validateAge(age)) {
    showError("register-error", "Invalid age. Must be between 13 and 120.");
    return;
  }
  if (!gender) {
    showError("register-error", "Please select a gender");
    return;
  }
  if (!validateEmail(email)) {
    showError("register-error", "Invalid email address.");
    return;
  }
  if (!validatePassword(password)) {
    showError(
      "register-error",
      "Invalid password. Must be at least 8 characters and contain no spaces."
    );
    return;
  }

  const submitBtn = event.target.querySelector('button[type="submit"]');

  // Set loading state
  submitBtn.disabled = true;
  const originalHTML = submitBtn.innerHTML;
  submitBtn.innerHTML = '<div class="button-spinner"></div>';

  try {
    const response = await fetch("/api/register", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        nickname: nickname,
        first_name: firstName,
        last_name: lastName,
        age: age,
        gender: gender,
        email: email,
        password: password,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      showError(
        "register-error",
        data.error || data.message || "Registration failed"
      );
      submitBtn.disabled = false;
      submitBtn.innerHTML = originalHTML;
      return;
    }

    // clear inputs after successful registration
    document.getElementById("reg-nickname").value = "";
    document.getElementById("first-name").value = "";
    document.getElementById("last-name").value = "";
    document.getElementById("age").value = "";
    document.getElementById("gender").value = "";
    document.getElementById("reg-email").value = "";
    document.getElementById("reg-password").value = "";
    submitBtn.innerHTML = originalHTML;
    submitBtn.disabled = false;
    // Registration successful - switch to login modal
    document.getElementById("register-modal").classList.remove("active");
    document.getElementById("register-modal").classList.add("hidden");
    document.getElementById("login-modal").classList.remove("hidden");
    document.getElementById("login-modal").classList.add("active");
  } catch (error) {
    showError("register-error", "Network error. Please try again.");
    submitBtn.disabled = false;
    submitBtn.innerHTML = originalHTML;
  }
}

export async function logoutHandler() {
  try {
    const response = await fetch("/api/logout", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
    });
    if (response.ok) {
      sessionStorage.setItem("logoutSuccess", "true");
      sessionStorage.removeItem("nickname");
      sessionStorage.removeItem("loginSuccess");
      sessionStorage.removeItem("fullname");
      sessionStorage.removeItem("age");
      sessionStorage.removeItem("gender");
      window.location.href = "/login";
    } else {
      const data = await response.json();
      console.error("Logout failed:", data.error || data.message);
    }
  } catch (error) {
    console.error("Logout error:", error);
  }
}
