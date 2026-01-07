export function updateOnlineUsersUI(users) {
  const usersContainer = document.getElementById("users-list");
  const headerUsersContainer = document.getElementById(
    "header-users-container"
  );

  // Filter out current user
  const currentNickname = sessionStorage.getItem("nickname");
  const filteredUsers = users.filter((u) => u.nickname !== currentNickname);

  // Update chat sidebar users list
  if (usersContainer) {
    if (!filteredUsers || filteredUsers.length === 0) {
      usersContainer.innerHTML =
        '<li class="users-empty">No other users available</li>';
    } else {
      usersContainer.innerHTML = "";
      filteredUsers.forEach((user) => {
        const initials = getInitials(user.nickname);
        const li = document.createElement("li");
        li.className = user.online ? "user-item online" : "user-item offline";
        li.innerHTML = `
          <div class="user-avatar">${initials}</div>
          <span class="user-nickname">${user.nickname}</span>
          ${
            user.online
              ? '<span class="status-dot online"></span>'
              : '<span class="status-dot offline"></span>'
          }
        `;
        usersContainer.appendChild(li);
      });
    }
  }

  // Update header horizontal scrollable users list
  if (headerUsersContainer) {
    if (!filteredUsers || filteredUsers.length === 0) {
      headerUsersContainer.innerHTML =
        '<span class="header-users-empty">No users available</span>';
    } else {
      headerUsersContainer.innerHTML = "";
      filteredUsers.forEach((user) => {
        const initials = getInitials(user.nickname);
        const chip = document.createElement("div");
        chip.className = user.online
          ? "header-user-chip online"
          : "header-user-chip offline";
        chip.innerHTML = `
          <div class="header-user-chip-avatar">${initials}</div>
          <span class="header-user-chip-name">${user.nickname}</span>
          <span class="header-user-chip-status"></span>
        `;
        headerUsersContainer.appendChild(chip);
      });
    }
  }
}

export function getInitials(name) {
  if (!name) return "?";
  const parts = name.trim().split(" ");
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return name.substring(0, 2).toUpperCase();
}

export async function checkSession() {
  try {
    const response = await fetch("/api/check-session");

    if (!response.ok) {
      if (response.status === 500) {
        showErrorPage(500);
        return null;
      }
      return null;
    }

    const data = await response.json();

    if (response.ok && data.message === "Session active") {
      // Update username display
      if (data.fullname) {
        const userNameElement = document.getElementById("user-name");
        if (userNameElement) {
          userNameElement.textContent = `Welcome, ${data.fullname}`;
        }
        sessionStorage.setItem("nickname", data.nickname);
        sessionStorage.setItem("fullname", data.fullname);
      }
      return true;
    }
    return false;
  } catch (error) {
    console.error("Error checking session:", error);
    return false;
  }
}

// Helper function to show error message
export function showError(elementId, message) {
  const errorElement = document.getElementById(elementId);
  errorElement.textContent = message;
  errorElement.classList.remove("hidden");
}

// Helper function to hide error message
export function hideError(elementId) {
  const errorElement = document.getElementById(elementId);
  errorElement.textContent = "";
  errorElement.classList.add("hidden");
}

// Toast notification function
export function showToast(message, type = "success") {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.className = `toast ${type}`;
  toast.classList.remove("hidden");
  if (type === "error") {
    const errorSound = new Audio("/static/sounds/notify2.mp3");
    errorSound.play().catch((err) => console.log("Sound play failed:", err));
  } else {
    const notifySound = new Audio("/static/sounds/notify.mp3");
    notifySound.play().catch((err) => console.log("Sound play failed:", err));
  }

  // Auto hide after 4 seconds
  setTimeout(() => {
    toast.classList.add("hidden");
  }, 4000);
}

// Show error page dynamically
export function showErrorPage(errorCode, message = null) {
  const mainApp = document.getElementById("main-app");
  const loginModal = document.getElementById("login-modal");
  const registerModal = document.getElementById("register-modal");
  const showHomeButton = errorCode !== 500;

  // Hide modals
  if (loginModal) loginModal.classList.add("hidden");
  if (registerModal) registerModal.classList.add("hidden");

  // Create error page content
  let errorTitle, errorMessage, errorIcon;

  switch (errorCode) {
    case 404:
      errorTitle = "404 - Page Not Found";
      errorMessage = message || "The page you're looking for doesn't exist.";
      errorIcon = `<svg width="120" height="120" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
        <circle cx="12" cy="12" r="10"></circle>
        <line x1="12" y1="8" x2="12" y2="12"></line>
        <line x1="12" y1="16" x2="12.01" y2="16"></line>
      </svg>`;
      break;
    case 403:
      errorTitle = "403 - Access Denied";
      errorMessage =
        message || "You don't have permission to access this resource.";
      errorIcon = `<svg width="120" height="120" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
        <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
        <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
      </svg>`;
      break;
    case 500:
      errorTitle = "500 - Server Error";
      errorMessage =
        message || "Something went wrong on our end. Please try again later.";
      errorIcon = `<svg width="120" height="120" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
        <polygon points="7.86 2 16.14 2 22 7.86 22 16.14 16.14 22 7.86 22 2 16.14 2 7.86 7.86 2"></polygon>
        <line x1="12" y1="8" x2="12" y2="12"></line>
        <line x1="12" y1="16" x2="12.01" y2="16"></line>
      </svg>`;
      break;
    default:
      errorTitle = "Error";
      errorMessage = message || "An unexpected error occurred.";
      errorIcon = `<svg width="120" height="120" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
        <circle cx="12" cy="12" r="10"></circle>
        <line x1="15" y1="9" x2="9" y2="15"></line>
        <line x1="9" y1="9" x2="15" y2="15"></line>
      </svg>`;
  }

  const errorHTML = `
    <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100vh; text-align: center; padding: 2rem; color: var(--foreground);">
      <div style="color: var(--primary); margin-bottom: 2rem;">
        ${errorIcon}
      </div>
      <h1 style="font-size: 2.5rem; margin-bottom: 1rem; font-weight: 700;">${errorTitle}</h1>
      <p style="font-size: 1.1rem; color: var(--muted-foreground); margin-bottom: 2rem; max-width: 500px;">${errorMessage}</p>
            ${
              showHomeButton
                ? `
          <button onclick="window.location.href='/'" class="btn btn-primary" style="padding: 0.75rem 2rem; font-size: 1rem;">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-right: 0.5rem;">
              <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>
            </svg>
            Go to Homepage
          </button>
          `
                : ""
            }

    </div>
  `;

  if (mainApp) {
    mainApp.innerHTML = errorHTML;
    mainApp.classList.remove("hidden");
  } else {
    document.body.innerHTML = errorHTML;
  }
}
