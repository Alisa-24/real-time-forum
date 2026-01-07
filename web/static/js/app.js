import { registerHandler, loginHandler, logoutHandler } from "./auth.js";
import { initPosts } from "./posts.js";
import {
  checkSession,
  showToast,
  getInitials,
  hideError,
  showErrorPage,
} from "./utils.js";
import { HandleSearchUsers } from "./messages.js";
import { initProfile } from "./profile.js";

const loginModal = document.getElementById("login-modal");
const registerModal = document.getElementById("register-modal");
const mainApp = document.getElementById("main-app");
const logoutBtn = document.getElementById("logout-btn");
const usernameDisplay = document.getElementById("user-name");
const profileNickname = document.getElementById("profile-nickname");
const profileFullname = document.getElementById("profile-fullname");
const profileAvatarInitials = document.getElementById(
  "profile-avatar-initials"
);

// Don't show modals immediately - wait for session check first

// Theme toggle - load saved preference
const themeToggle = document.getElementById("theme-toggle");
const savedTheme = localStorage.getItem("theme");

// Apply saved theme on load (guard for missing toggle)
if (savedTheme === "dark") {
  document.body.classList.add("dark");
  if (themeToggle) themeToggle.checked = true;
} else {
  document.body.classList.remove("dark");
  if (themeToggle) themeToggle.checked = false;
}

if (themeToggle) {
  themeToggle.addEventListener("change", () => {
    document.body.classList.toggle("dark");
    if (document.body.classList.contains("dark")) {
      localStorage.setItem("theme", "dark");
    } else {
      localStorage.setItem("theme", "light");
    }
  });
}

const loginForm = document.getElementById("login-form");
const registerForm = document.getElementById("register-form");
const searchUsers = document.getElementById("search-users");

function init() {
  if (registerForm) registerForm.addEventListener("submit", registerHandler);
  if (loginForm) loginForm.addEventListener("submit", loginHandler);
  if (logoutBtn) logoutBtn.addEventListener("click", logoutHandler);
  if (searchUsers)
    searchUsers.addEventListener("input", function (e) {
      e.preventDefault();
      HandleSearchUsers(this.value);
    });

  // Menu toggle for sidebar
  const menuToggle = document.getElementById("menu-toggle");
  const sidebar = document.querySelector(".sidebar");
  const sidebarOverlay = document.getElementById("sidebar-overlay");

  if (menuToggle && sidebar) {
    menuToggle.addEventListener("click", () => {
      const isMobile = window.innerWidth <= 768;

      if (isMobile) {
        // On mobile: toggle 'open' class and overlay
        sidebar.classList.toggle("open");
        if (sidebarOverlay) {
          sidebarOverlay.classList.toggle("active");
        }
      } else {
        // On desktop: toggle 'collapsed' class
        sidebar.classList.toggle("collapsed");
        document.body.classList.toggle("sidebar-collapsed");
      }
    });
  }

  // Close sidebar when clicking overlay (mobile)
  if (sidebarOverlay && sidebar) {
    sidebarOverlay.addEventListener("click", () => {
      sidebar.classList.remove("open");
      sidebarOverlay.classList.remove("active");
    });
  }

  // Close sidebar when navigating (mobile)
  const navLinks = document.querySelectorAll(".nav-link");
  navLinks.forEach((link) => {
    link.addEventListener("click", () => {
      if (window.innerWidth <= 768) {
        sidebar.classList.remove("open");
        if (sidebarOverlay) {
          sidebarOverlay.classList.remove("active");
        }
      }
    });
  });

  // Check for login/logout success messages
  if (sessionStorage.getItem("loginSuccess")) {
    showToast("Successfully logged in!", "success");
    sessionStorage.removeItem("loginSuccess");
  }

  if (sessionStorage.getItem("logoutSuccess")) {
    showToast("Successfully logged out!", "info");
    sessionStorage.removeItem("logoutSuccess");
  }
  initProfile();
}
document.addEventListener("DOMContentLoaded", () => {
  init();
  showMainApp();
});

// Switch between login and register modals
const showRegisterLink = document.getElementById("show-register");
const showLoginLink = document.getElementById("show-login");

if (showRegisterLink)
  showRegisterLink.addEventListener("click", (e) => {
    e.preventDefault();
    hideError("login-error");
    loginModal.classList.remove("active");
    loginModal.classList.add("hidden");
    registerModal.classList.remove("hidden");
    registerModal.classList.add("active");
    window.history.pushState({}, "", "/register");
  });

if (showLoginLink)
  showLoginLink.addEventListener("click", (e) => {
    e.preventDefault();
    hideError("register-error");
    registerModal.classList.remove("active");
    registerModal.classList.add("hidden");
    loginModal.classList.remove("hidden");
    loginModal.classList.add("active");
    window.history.pushState({}, "", "/login");
  });

async function showMainApp() {
  const isLoggedIn = await checkSession();
  if (isLoggedIn) {
    initProfile();
    loginModal.classList.remove("active");
    loginModal.classList.add("hidden");
    registerModal.classList.remove("active");
    registerModal.classList.add("hidden");
    mainApp.classList.remove("hidden");
    mainApp.classList.add("active");

    // Initialize posts functionality
    initPosts();

    // Connect WebSocket for real-time features
    const { connectWebSocket } = await import("./messages.js");
    const nickname = sessionStorage.getItem("nickname");
    if (nickname) {
      connectWebSocket(nickname);
    }

    // Setup page navigation
    setupNavigation();

    // Handle initial URL path
    const currentPath = window.location.pathname;
    const urlParams = new URLSearchParams(window.location.search);

    if (currentPath === "/posts") {
      navigateToPage("posts");
      // Handle post ID in URL if present
      if (urlParams.has("id")) {
        const { handlePostsNavigation } = await import("./posts.js");
        handlePostsNavigation();
      }
    } else if (currentPath === "/chat") {
      navigateToPage("chat");
    } else if (currentPath === "/profile") {
      navigateToPage("profile");
    } else if (currentPath === "/logout") {
      await logoutHandler();
    } else if (
      currentPath === "/" ||
      currentPath === "/login" ||
      currentPath === "/register"
    ) {
      // Valid home paths
      navigateToPage("home");
    } else {
      // Unknown route - show 404
      showErrorPage(404);
    }
  } else {
    // Not logged in - show appropriate modal
    const path = window.location.pathname;
    if (path === "/register") {
      registerModal.classList.remove("hidden");
      registerModal.classList.add("active");
      window.history.replaceState({}, "", "/register");
    } else {
      loginModal.classList.remove("hidden");
      loginModal.classList.add("active");
      window.history.replaceState({}, "", "/login");
    }
  }
}

// Navigate to a specific page
function navigateToPage(pageName) {
  const navLinks = document.querySelectorAll(".nav-link");
  const pages = document.querySelectorAll(".page");

  // Update active nav link
  navLinks.forEach((l) => l.classList.remove("active"));
  const activeLink = document.querySelector(`[data-page="${pageName}"]`);
  if (activeLink) {
    activeLink.classList.add("active");
  }

  // Show corresponding page
  pages.forEach((page) => {
    page.classList.remove("active");
    if (page.id === `${pageName}-page`) {
      page.classList.add("active");
    }
  });

  // Initialize page-specific functionality
  if (pageName === "chat") {
    import("./messages.js").then((module) => {
      module.initMessageHandlers();
    });
  } else if (pageName === "posts") {
    import("./posts.js").then((module) => {
      module.handlePostsNavigation();
    });
  }

  // Hide/show create post button based on page
  const createPostBtn = document.getElementById("create-post-btn");
  if (createPostBtn) {
    if (pageName === "chat" || pageName === "profile" || pageName === "home") {
      createPostBtn.style.display = "none";
    } else {
      createPostBtn.style.display = "flex";
    }
  }

  // Update URL only if it's different from current path
  const urlPath = pageName === "home" ? "/" : `/${pageName}`;
  const currentFullPath = window.location.pathname + window.location.search;
  const targetFullPath =
    urlPath + (pageName === "posts" ? window.location.search : "");

  if (currentFullPath !== targetFullPath && window.location.search === "") {
    window.history.pushState({}, "", urlPath);
  }
}

// Page navigation
function setupNavigation() {
  const navLinks = document.querySelectorAll(".nav-link");

  navLinks.forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      const pageName = link.dataset.page;
      navigateToPage(pageName);
    });
  });

  // Handle browser back/forward buttons
  window.addEventListener("popstate", () => {
    const path = window.location.pathname;
    const search = window.location.search;

    if (path === "/posts") {
      navigateToPage("posts");
      // Don't call handlePostsNavigation here since navigateToPage already does it
    } else if (path === "/chat") {
      navigateToPage("chat");
    } else if (path === "/profile") {
      navigateToPage("profile");
    } else if (path === "/") {
      navigateToPage("home");
    } else {
      // Show 404 for unknown routes
      showErrorPage(404);
    }
  });
}

// moved to DOMContentLoaded to ensure elements exist
