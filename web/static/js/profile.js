import { showToast, getInitials, hideError } from "./utils.js";

const editProfileBtn = document.getElementById("edit-profile-btn");
const editProfileModal = document.getElementById("edit-profile-modal");
const closeEditProfile = document.getElementById("close-edit-profile");
const cancelEditProfile = document.getElementById("cancel-edit-profile");
const editProfileForm = document.getElementById("edit-profile-form");
const profileNickname = document.getElementById("profile-nickname");
const profileFullname = document.getElementById("profile-fullname");
const profileAvatarInitials = document.getElementById(
  "profile-avatar-initials"
);

export function initProfile() {
  // Update profile info on load
  updateProfileUI();

  // Initialize post edit/delete modals
  initPostModals();

  // Load My Posts by default
  loadMyPosts();

  // Profile tab switching
  const profileTabs = document.querySelectorAll(".profile-tab");
  profileTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const tabName = tab.dataset.tab;
      switchProfileTab(tabName);
    });
  });

  // Edit profile modal handlers
  if (editProfileBtn) {
    editProfileBtn.addEventListener("click", openEditProfileModal);
  }
  if (closeEditProfile) {
    closeEditProfile.addEventListener("click", closeEditProfileModal);
  }
  if (cancelEditProfile) {
    cancelEditProfile.addEventListener("click", closeEditProfileModal);
  }
  if (editProfileModal) {
    editProfileModal
      .querySelector(".modal-overlay")
      .addEventListener("click", closeEditProfileModal);
  }
  if (editProfileForm) {
    editProfileForm.addEventListener("submit", handleEditProfile);
  }
}

export function updateProfileUI() {
  const nickname = sessionStorage.getItem("nickname");
  const fullname = sessionStorage.getItem("fullname");

  if (nickname && fullname && profileNickname && profileFullname) {
    profileNickname.textContent = `@${nickname}`;
    profileFullname.textContent = fullname;
    const initials = getInitials(fullname);
    if (profileAvatarInitials) {
      profileAvatarInitials.textContent = initials;
    }
  }
}

function openEditProfileModal() {
  // Populate form with current user data
  const nickname = sessionStorage.getItem("nickname");
  const fullname = sessionStorage.getItem("fullname");
  const age = sessionStorage.getItem("age");
  const gender = sessionStorage.getItem("gender");

  if (nickname) document.getElementById("edit-nickname").value = nickname;
  if (fullname) {
    const parts = fullname.split(" ");
    if (parts.length >= 2) {
      document.getElementById("edit-first-name").value = parts[0];
      document.getElementById("edit-last-name").value = parts
        .slice(1)
        .join(" ");
    }
  }
  if (age) document.getElementById("edit-age").value = age;
  if (gender) document.getElementById("edit-gender").value = gender;

  editProfileModal.classList.remove("hidden");
  editProfileModal.classList.add("active");
}

function closeEditProfileModal() {
  editProfileModal.classList.remove("active");
  editProfileModal.classList.add("hidden");
  hideError("edit-profile-error");
}

async function handleEditProfile(e) {
  e.preventDefault();

  const nickname = document.getElementById("edit-nickname").value.trim();
  const firstName = document.getElementById("edit-first-name").value.trim();
  const lastName = document.getElementById("edit-last-name").value.trim();
  const age = document.getElementById("edit-age").value;
  const gender = document.getElementById("edit-gender").value;

  try {
    const response = await fetch("/api/profile/change", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nickname: nickname,
        first_name: firstName,
        last_name: lastName,
        age: parseInt(age),
        gender: gender,
      }),
    });

    const data = await response.json();

    if (response.ok) {
      // Update session storage
      sessionStorage.setItem("nickname", nickname);
      sessionStorage.setItem("fullname", `${firstName} ${lastName}`);
      sessionStorage.setItem("age", age);
      sessionStorage.setItem("gender", gender);

      // Update UI
      updateProfileUI();
      const usernameDisplay = document.getElementById("user-name");
      if (usernameDisplay) {
        usernameDisplay.textContent = `Welcome, ${firstName} ${lastName}`;
      }

      closeEditProfileModal();
      showToast("Profile updated successfully!", "success");
    } else {
      const errorElement = document.getElementById("edit-profile-error");
      errorElement.textContent = data.error || "Failed to update profile";
      errorElement.classList.remove("hidden");
    }
  } catch (error) {
    console.error("Error updating profile:", error);
    const errorElement = document.getElementById("edit-profile-error");
    errorElement.textContent = "An error occurred. Please try again.";
    errorElement.classList.remove("hidden");
  }
}

function switchProfileTab(tabName) {
  // Update tab buttons
  const tabs = document.querySelectorAll(".profile-tab");
  tabs.forEach((tab) => {
    tab.classList.toggle("active", tab.dataset.tab === tabName);
  });

  // Update content
  const contents = document.querySelectorAll(".profile-tab-content");
  contents.forEach((content) => {
    content.classList.remove("active");
  });
  document.getElementById(`${tabName}-content`).classList.add("active");

  // Load appropriate data
  if (tabName === "my-posts") {
    loadMyPosts();
  } else if (tabName === "liked-posts") {
    loadLikedPosts();
  }
}

async function loadMyPosts() {
  try {
    const response = await fetch("/api/posts/my");

    if (response.status === 403) {
      const { showErrorPage } = await import("./utils.js");
      showErrorPage(403);
      return;
    }

    if (response.status >= 500) {
      const { showErrorPage } = await import("./utils.js");
      showErrorPage(500);
      return;
    }

    if (!response.ok) throw new Error("Failed to fetch posts");
    const posts = await response.json();
    renderProfilePosts(posts, "my-posts-feed");
  } catch (error) {
    console.error("Error loading my posts:", error);
    document.getElementById("my-posts-feed").innerHTML =
      '<div class="no-posts">Failed to load posts</div>';
  }
}

async function loadLikedPosts() {
  try {
    const response = await fetch("/api/posts/liked");

    if (response.status === 403) {
      const { showErrorPage } = await import("./utils.js");
      showErrorPage(403);
      return;
    }

    if (response.status >= 500) {
      const { showErrorPage } = await import("./utils.js");
      showErrorPage(500);
      return;
    }

    if (!response.ok) throw new Error("Failed to fetch liked posts");
    const posts = await response.json();
    renderProfilePosts(posts, "liked-posts-feed");
  } catch (error) {
    console.error("Error loading liked posts:", error);
    document.getElementById("liked-posts-feed").innerHTML =
      '<div class="no-posts">Failed to load liked posts</div>';
  }
}

function renderProfilePosts(posts, containerId) {
  const container = document.getElementById(containerId);
  container.innerHTML = "";

  if (!posts || posts.length === 0) {
    container.innerHTML = '<div class="no-posts">No posts to display</div>';
    return;
  }

  const isMyPosts = containerId === "my-posts-feed";
  posts.forEach((post) => {
    const postCard = createPostCard(post, isMyPosts);
    container.appendChild(postCard);
  });

  // Add event listeners for post menu
  if (isMyPosts) {
    initPostMenus(container);
  }

  // Add click handlers for post actions
  container.querySelectorAll(".post-card").forEach((card) => {
    card.style.cursor = "pointer";
    card.addEventListener("click", async (e) => {
      // Don't navigate if clicking on menu
      if (e.target.closest(".post-menu")) {
        return;
      }

      // Handle post actions (like, dislike, comment)
      const action = e.target.closest(".post-action");
      if (action) {
        e.stopPropagation();
        const postId = parseInt(card.dataset.postId);
        const actionType = action.dataset.action;

        if (actionType === "comment") {
          // Navigate to posts page and show this post
          const { setPendingPost } = await import("./posts.js");
          setPendingPost(postId);
          const { navigateToPage } = await import("./app.js");
          navigateToPage("posts");
        } else if (actionType === "like" || actionType === "dislike") {
          // Handle vote
          await handlePostVote(card, postId, actionType);
        }
        return;
      }

      // Click on card body - navigate to post
      const postId = parseInt(card.dataset.postId);

      // Set the post to be shown
      const { setPendingPost } = await import("./posts.js");
      setPendingPost(postId);

      // Navigate to posts page (which will automatically show the pending post)
      const { navigateToPage } = await import("./app.js");
      navigateToPage("posts");
    });
  });
}

function createPostCard(post, isOwner = false) {
  const card = document.createElement("div");
  card.className = "post-card";
  card.dataset.postId = post.id;

  const categoriesHTML =
    post.categories && post.categories.length > 0
      ? post.categories
          .map((cat) => `<span class="post-category">${cat}</span>`)
          .join("")
      : "";

  const initials = post.nickname.charAt(0).toUpperCase();
  const timestamp = formatTimestamp(new Date(post.timestamp));

  const menuHTML = isOwner
    ? `
    <div class="post-menu">
      <button class="post-menu-btn" data-post-id="${post.id}">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
          <circle cx="12" cy="5" r="2"></circle>
          <circle cx="12" cy="12" r="2"></circle>
          <circle cx="12" cy="19" r="2"></circle>
        </svg>
      </button>
      <div class="post-menu-dropdown hidden">
        <button class="post-menu-item" data-action="edit" data-post-id="${
          post.id
        }" data-content="${encodeURIComponent(post.content)}">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
          </svg>
          Edit
        </button>
        <button class="post-menu-item delete" data-action="delete" data-post-id="${
          post.id
        }">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="3 6 5 6 21 6"></polyline>
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
          </svg>
          Delete
        </button>
      </div>
    </div>
  `
    : "";

  card.innerHTML = `
    <div class="post-header">
      <div class="post-header-left">
        <div class="post-avatar">${initials}</div>
        <div class="post-user-info">
          <div class="post-username">${post.nickname}</div>
          <div class="post-time">${timestamp}</div>
        </div>
      </div>
      <div class="post-header-right">
        <div class="post-categories">${categoriesHTML}</div>
        ${menuHTML}
      </div>
    </div>
    <div class="post-body">
      <div class="post-content">${post.content}</div>
    </div>
    <div class="post-actions">
      <button class="post-action ${
        post.userLiked ? "liked" : ""
      }" data-action="like">
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"></path>
        </svg>
        <span>${post.likes}</span>
      </button>
      <button class="post-action ${
        post.userDisliked ? "disliked" : ""
      }" data-action="dislike">
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M10 15v4a3 3 0 0 0 3 3l4-9V2H5.72a2 2 0 0 0-2 1.7l-1.38 9a2 2 0 0 0 2 2.3zm7-13h2.67A2.31 2.31 0 0 1 22 4v7a2.31 2.31 0 0 1-2.33 2H17"></path>
        </svg>
        <span>${post.dislikes}</span>
      </button>
      <button class="post-action" data-action="comment">
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
        </svg>
        <span>${post.comments}</span>
      </button>
    </div>
  `;

  return card;
}

function formatTimestamp(date) {
  const now = new Date();
  const diff = now - date;
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m`;
  if (hours < 24) return `${hours}h`;
  if (days < 7) return `${days}d`;
  return date.toLocaleDateString();
}

function initPostMenus(container) {
  // Toggle menu dropdown
  container.querySelectorAll(".post-menu-btn").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const dropdown = btn.nextElementSibling;
      // Close all other dropdowns
      document.querySelectorAll(".post-menu-dropdown").forEach((d) => {
        if (d !== dropdown) d.classList.add("hidden");
      });
      dropdown.classList.toggle("hidden");
    });
  });

  // Close dropdown when clicking outside
  document.addEventListener("click", () => {
    document.querySelectorAll(".post-menu-dropdown").forEach((d) => {
      d.classList.add("hidden");
    });
  });

  // Handle menu item clicks
  container.querySelectorAll(".post-menu-item").forEach((item) => {
    item.addEventListener("click", (e) => {
      e.stopPropagation();
      const action = item.dataset.action;
      const postId = item.dataset.postId;

      if (action === "edit") {
        const content = decodeURIComponent(item.dataset.content);
        openEditPostModal(postId, content);
      } else if (action === "delete") {
        openDeleteConfirmModal(postId);
      }

      // Close dropdown
      item.closest(".post-menu-dropdown").classList.add("hidden");
    });
  });
}

function openEditPostModal(postId, content) {
  const modal = document.getElementById("edit-post-modal");
  const textarea = document.getElementById("edit-post-content");
  const form = document.getElementById("edit-post-form");

  textarea.value = content;
  form.dataset.postId = postId;
  document.querySelector(
    "#edit-post-modal .char-count"
  ).textContent = `${content.length}/500`;

  modal.classList.remove("hidden");
}

function closeEditPostModal() {
  const modal = document.getElementById("edit-post-modal");
  modal.classList.add("hidden");
}

function openDeleteConfirmModal(postId) {
  const modal = document.getElementById("delete-confirm-modal");
  const confirmBtn = document.getElementById("confirm-delete-btn");

  confirmBtn.dataset.postId = postId;
  modal.classList.remove("hidden");
}

function closeDeleteConfirmModal() {
  const modal = document.getElementById("delete-confirm-modal");
  modal.classList.add("hidden");
}

async function handleEditPost(e) {
  e.preventDefault();
  const form = e.target;
  const postId = parseInt(form.dataset.postId);
  const content = document.getElementById("edit-post-content").value.trim();

  if (!content || content.length > 500) {
    showToast("Content must be between 1 and 500 characters", "error");
    return;
  }

  try {
    const response = await fetch("/api/create-post", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ post_id: postId, new_content: content }),
    });

    if (response.status === 403) {
      showToast("You do not have permission to edit this post", "error");
      return;
    }

    if (!response.ok) {
      const data = await response.json();
      throw new Error(data.error || "Failed to edit post");
    }

    closeEditPostModal();
    showToast("Post updated successfully!", "success");
    loadMyPosts();
  } catch (error) {
    console.error("Error editing post:", error);
    showToast(error.message || "Failed to edit post", "error");
  }
}

async function handleDeletePost(postId) {
  try {
    const response = await fetch("/api/create-post", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ post_id: postId }),
    });

    if (response.status === 403) {
      showToast("You do not have permission to delete this post", "error");
      return;
    }

    if (!response.ok) {
      const data = await response.json();
      throw new Error(data.error || "Failed to delete post");
    }

    closeDeleteConfirmModal();
    showToast("Post deleted successfully!", "success");
    loadMyPosts();
  } catch (error) {
    console.error("Error deleting post:", error);
    showToast(error.message || "Failed to delete post", "error");
  }
}

// Initialize modals on page load
export function initPostModals() {
  // Edit post modal
  const editPostModal = document.getElementById("edit-post-modal");
  const closeEditPost = document.getElementById("close-edit-post");
  const cancelEditPost = document.getElementById("cancel-edit-post");
  const editPostForm = document.getElementById("edit-post-form");

  if (closeEditPost)
    closeEditPost.addEventListener("click", closeEditPostModal);
  if (cancelEditPost)
    cancelEditPost.addEventListener("click", closeEditPostModal);
  if (editPostModal) {
    editPostModal
      .querySelector(".modal-overlay")
      .addEventListener("click", closeEditPostModal);
  }
  if (editPostForm) editPostForm.addEventListener("submit", handleEditPost);

  // Character counter for edit post
  const editPostContent = document.getElementById("edit-post-content");
  if (editPostContent) {
    editPostContent.addEventListener("input", (e) => {
      const count = e.target.value.length;
      document.querySelector(
        "#edit-post-modal .char-count"
      ).textContent = `${count}/500`;
    });
  }

  // Delete confirm modal
  const deleteConfirmModal = document.getElementById("delete-confirm-modal");
  const closeDeleteConfirm = document.getElementById("close-delete-confirm");
  const cancelDelete = document.getElementById("cancel-delete-btn");
  const confirmDelete = document.getElementById("confirm-delete-btn");

  if (closeDeleteConfirm)
    closeDeleteConfirm.addEventListener("click", closeDeleteConfirmModal);
  if (cancelDelete)
    cancelDelete.addEventListener("click", closeDeleteConfirmModal);
  if (deleteConfirmModal) {
    deleteConfirmModal
      .querySelector(".modal-overlay")
      .addEventListener("click", closeDeleteConfirmModal);
  }
  if (confirmDelete) {
    confirmDelete.addEventListener("click", () => {
      const postId = parseInt(confirmDelete.dataset.postId);
      handleDeletePost(postId);
    });
  }
}

// Handle post vote (like/dislike) in profile page
async function handlePostVote(postCard, postId, actionType) {
  const action = postCard.querySelector(`[data-action="${actionType}"]`);
  const isAlreadyActive = action.classList.contains(
    actionType === "like" ? "liked" : "disliked"
  );
  const vote = isAlreadyActive ? 0 : actionType === "like" ? 1 : -1;

  try {
    const response = await fetch("/api/posts/like", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ post_id: postId, vote }),
    });

    if (response.status === 403) {
      const { showErrorPage } = await import("./utils.js");
      showErrorPage(403);
      throw new Error("UNAUTHORIZED");
    }

    if (!response.ok) throw new Error("Failed to update vote");

    const data = await response.json();

    // Update the UI
    const likeBtn = postCard.querySelector('[data-action="like"]');
    const dislikeBtn = postCard.querySelector('[data-action="dislike"]');
    likeBtn.querySelector("span").textContent = data.likes;
    dislikeBtn.querySelector("span").textContent = data.dislikes;

    likeBtn.classList.remove("liked");
    dislikeBtn.classList.remove("disliked");
    if (data.userLiked) likeBtn.classList.add("liked");
    if (data.userDisliked) dislikeBtn.classList.add("disliked");
  } catch (error) {
    if (error.message !== "UNAUTHORIZED") {
      console.error("Error updating vote:", error);
      showToast("Failed to update vote", "error");
    }
  }
}
