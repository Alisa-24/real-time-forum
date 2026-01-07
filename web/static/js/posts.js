import { showErrorPage, showToast } from "./utils.js";

let postsCache = [];
let pendingPostId = null;

// Format timestamp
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

// Get user initials for avatar
function getInitials(nickname) {
  return nickname.charAt(0).toUpperCase();
}

// Render a single post
function renderPost(post) {
  const postCard = document.createElement("div");
  postCard.className = "post-card";
  postCard.dataset.postId = post.id;

  const categoriesHTML = (post.categories || [])
    .map((cat) => `<span class="post-category">${cat}</span>`)
    .join("");

  postCard.innerHTML = `
    <div class="post-header">
      <div class="post-header-left">
        <div class="post-avatar">${getInitials(post.nickname)}</div>
        <div class="post-user-info">
          <div class="post-username">${post.nickname}</div>
          <div class="post-time">${formatTimestamp(
            new Date(post.timestamp)
          )}</div>
        </div>
      </div>
      <div class="post-categories">${categoriesHTML}</div>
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

  return postCard;
}

// Filter state
let activeFilters = [];

// Render all posts with optional filtering
function renderPosts(filters = []) {
  const postsFeed = document.getElementById("posts-feed");
  postsFeed.innerHTML = "";

  // Filter posts if filters are active
  let postsToRender = postsCache;
  if (filters.length > 0) {
    console.log("Active filters:", filters);
    console.log(
      "Posts:",
      postsCache.map((p) => ({ id: p.id, categories: p.categories }))
    );
    postsToRender = postsCache.filter((post) => {
      const match =
        post.categories &&
        post.categories.some((cat) =>
          filters.some((f) => f.toLowerCase() === cat.toLowerCase())
        );
      console.log(
        `Post ${post.id} categories:`,
        post.categories,
        "Match:",
        match
      );
      return match;
    });
  }

  if (postsToRender.length === 0) {
    if (filters.length > 0) {
      postsFeed.innerHTML =
        '<div class="no-posts">No posts match the selected filters.</div>';
    } else {
      postsFeed.innerHTML = `
        <div class="no-posts-container">
          <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
            <polyline points="14 2 14 8 20 8"></polyline>
            <line x1="16" y1="13" x2="8" y2="13"></line>
            <line x1="16" y1="17" x2="8" y2="17"></line>
            <polyline points="10 9 9 9 8 9"></polyline>
          </svg>
          <h3>No posts yet</h3>
          <p>Be the first to share something with the community!</p>
        </div>`;
    }
    return;
  }

  postsToRender.forEach((post) => {
    const postCard = renderPost(post);
    postsFeed.appendChild(postCard);
  });
}

// Update filter badge count
function updateFilterBadge() {
  const badge = document.getElementById("active-filters-count");
  if (activeFilters.length > 0) {
    badge.textContent = activeFilters.length;
    badge.classList.remove("hidden");
  } else {
    badge.classList.add("hidden");
  }
}

// Show create post modal
function showCreatePostModal() {
  const modal = document.getElementById("create-post-modal");
  modal.classList.remove("hidden");
  document.getElementById("post-content").focus();
}

// Hide create post modal
function hideCreatePostModal() {
  const modal = document.getElementById("create-post-modal");
  modal.classList.add("hidden");
  document.getElementById("create-post-form").reset();
  document.querySelector("#create-post-modal .char-count").textContent =
    "0/500";
}

// Show single post view
export function showSinglePost(postId) {
  const post = postsCache.find((p) => p.id === postId);
  if (!post) return;

  const listView = document.getElementById("posts-list-view");
  const singleView = document.getElementById("single-post-view");
  const singlePostContainer = document.getElementById("single-post-container");
  const commentsList = document.getElementById("comments-list");

  // Hide list, show single view
  listView.classList.add("hidden");
  singleView.classList.remove("hidden");

  // Store the post ID for comment submission
  singleView.dataset.currentPostId = postId;

  // Render the post
  const categoriesHTML = (post.categories || [])
    .map((cat) => `<span class="post-category">${cat}</span>`)
    .join("");

  singlePostContainer.innerHTML = `
    <div class="post-card single-post-card">
      <div class="post-header">
        <div class="post-header-left">
          <div class="post-avatar">${getInitials(post.nickname)}</div>
          <div class="post-user-info">
            <div class="post-username">${post.nickname}</div>
            <div class="post-time">${formatTimestamp(
              new Date(post.timestamp)
            )}</div>
          </div>
        </div>
        <div class="post-categories">${categoriesHTML}</div>
      </div>
      <div class="post-body">
        <div class="post-content">${post.content}</div>
      </div>
      <div class="post-actions">
        <button class="post-action ${
          post.userLiked ? "liked" : ""
        }" data-action="like" data-post-id="${post.id}">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"></path>
          </svg>
          <span>${post.likes}</span>
        </button>
        <button class="post-action ${
          post.userDisliked ? "disliked" : ""
        }" data-action="dislike" data-post-id="${post.id}">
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
    </div>
  `;

  // Load comments
  loadComments(postId);
}

// Hide single post view
function hideSinglePost() {
  const listView = document.getElementById("posts-list-view");
  const singleView = document.getElementById("single-post-view");

  singleView.classList.add("hidden");
  listView.classList.remove("hidden");
}

// Load comments for a post
function loadComments(postId) {
  const commentsList = document.getElementById("comments-list");
  commentsList.innerHTML = "";

  fetch(`/api/comments?post_id=${postId}`)
    .then((res) => {
      if (res.status === 403) {
        throw new Error("UNAUTHORIZED");
      }
      if (!res.ok) {
        throw new Error("Failed to load comments");
      }
      return res.json();
    })
    .then((comments) => {
      if (!comments || comments.length === 0) {
        commentsList.innerHTML =
          '<p style="text-align: center; color: #999; padding: 2rem;">No comments yet. Be the first to comment!</p>';
        return;
      }

      comments.forEach((comment) => {
        const commentCard = document.createElement("div");
        commentCard.className = "comment-card";
        commentCard.innerHTML = `
          <div class="comment-header">
            <div class="comment-avatar">${getInitials(comment.nickname)}</div>
            <div>
              <div class="comment-username">${comment.nickname}</div>
              <div class="comment-time">${formatTimestamp(
                new Date(comment.timestamp)
              )}</div>
            </div>
          </div>
          <div class="comment-content">${comment.content}</div>
          <div class="comment-actions">
            <button class="comment-action like-btn ${
              comment.userLiked ? "liked" : ""
            }" data-comment-id="${comment.id}" data-post-id="${postId}">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"></path>
              </svg>
              <span>${comment.likes}</span>
            </button>
            <button class="comment-action dislike-btn ${
              comment.userDisliked ? "disliked" : ""
            }" data-comment-id="${comment.id}" data-post-id="${postId}">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M10 15v4a3 3 0 0 0 3 3l4-9V2H5.72a2 2 0 0 0-2 1.7l-1.38 9a2 2 0 0 0 2 2.3zm7-13h2.67A2.31 2.31 0 0 1 22 4v7a2.31 2.31 0 0 1-2.33 2H17"></path>
              </svg>
              <span>${comment.dislikes}</span>
            </button>
          </div>
        `;
        commentsList.appendChild(commentCard);
      });
    })
    .catch((err) => {
      console.error("Error loading comments:", err);
      if (err.message === "UNAUTHORIZED") {
        import("./utils.js").then(({ showErrorPage }) => showErrorPage(403));
      } else {
        commentsList.innerHTML =
          '<p style="text-align: center; color: #666;">Failed to load comments</p>';
      }
    });
}

const categories = [
  "General",
  "IT",
  "Sports",
  "Movies",
  "Music",
  "Science",
  "Food",
  "Other",
];

// Initialize filter functionality
function initFilterFunctionality() {
  const filterBtn = document.getElementById("filter-posts-btn");
  const filterDropdown = document.getElementById("filter-dropdown");
  const filterCheckboxes = document.querySelectorAll(
    'input[name="filter-category"]'
  );
  const clearFiltersBtn = document.getElementById("clear-filters");

  // Toggle filter dropdown
  if (filterBtn) {
    filterBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      filterDropdown.classList.toggle("hidden");
    });
  }

  // Close dropdown when clicking outside
  document.addEventListener("click", (e) => {
    if (
      filterDropdown &&
      !filterDropdown.contains(e.target) &&
      filterBtn &&
      !filterBtn.contains(e.target)
    ) {
      filterDropdown.classList.add("hidden");
    }
  });

  // Handle filter changes
  if (filterCheckboxes) {
    filterCheckboxes.forEach((checkbox) => {
      checkbox.addEventListener("change", () => {
        activeFilters = Array.from(filterCheckboxes)
          .filter((cb) => cb.checked)
          .map((cb) => cb.value);
        renderPosts(activeFilters);
        updateFilterBadge();
      });
    });
  }

  // Clear all filters
  if (clearFiltersBtn) {
    clearFiltersBtn.addEventListener("click", () => {
      filterCheckboxes.forEach((cb) => (cb.checked = false));
      activeFilters = [];
      renderPosts();
      updateFilterBadge();
    });
  }
}

// Initialize create post functionality
function initCreatePostFunctionality() {
  const createPostBtn = document.getElementById("create-post-btn");
  if (createPostBtn) {
    createPostBtn.addEventListener("click", showCreatePostModal);
  }

  const closeCreatePost = document.getElementById("close-create-post");
  if (closeCreatePost) {
    closeCreatePost.addEventListener("click", hideCreatePostModal);
  }

  const createPostOverlay = document.querySelector(
    "#create-post-modal .modal-overlay"
  );
  if (createPostOverlay) {
    createPostOverlay.addEventListener("click", hideCreatePostModal);
  }

  const createPostForm = document.getElementById("create-post-form");
  if (createPostForm) {
    createPostForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const content = document.getElementById("post-content").value.trim();
      const selectedCats = Array.from(
        document.querySelectorAll('input[name="category"]:checked')
      ).map((cb) => cb.value);
      if (selectedCats.length === 0) {
        showToast("Please select at least one category", "error");
        return;
      }
      for (let cat of selectedCats) {
        if (
          !categories.map((c) => c.toLowerCase()).includes(cat.toLowerCase())
        ) {
          showToast(`Invalid category selected: ${cat}`, "error");
          return;
        }
      }
      if (content) {
        fetch("/api/create-post", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content, categories: selectedCats }),
        })
          .then((res) => {
            if (res.status === 403) {
              import("./utils.js").then(({ showErrorPage }) =>
                showErrorPage(403)
              );
              showToast("Unauthorized to create post", "error");
              throw new Error("UNAUTHORIZED");
            }
            if (!res.ok) {
              showToast("Failed to create post", "error");
            }
            return res.json();
          })
          .then(() => {
            hideCreatePostModal();
            fetchPosts();
          })
          .catch((err) => {
            console.error("Error creating post:", err);
            if (err.message !== "UNAUTHORIZED") {
              showToast("Failed to create post. Please try again.", "error");
            }
          });
      }
    });
  }
}

// Initialize comment functionality
function initCommentFunctionality() {
  const addCommentForm = document.getElementById("add-comment-form");
  if (addCommentForm) {
    addCommentForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const content = document.getElementById("comment-content").value.trim();
      const singleView = document.getElementById("single-post-view");
      const postId = singleView?.dataset.currentPostId;

      if (content && postId) {
        fetch("/api/comments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ post_id: parseInt(postId), content }),
        })
          .then((res) => {
            if (res.status === 403) {
              import("./utils.js").then(({ showErrorPage }) =>
                showErrorPage(403)
              );
              throw new Error("UNAUTHORIZED");
            }
            if (!res.ok) throw new Error("Failed to create comment");
            return res.json();
          })
          .then(() => {
            document.getElementById("comment-content").value = "";
            document.querySelector(
              "#comments-section .char-count"
            ).textContent = "0/300";
            loadComments(parseInt(postId));
          })
          .catch((err) => {
            console.error("Error creating comment:", err);
            if (err.message !== "UNAUTHORIZED") {
              alert("Failed to create comment. Please try again.");
            }
          });
      }
    });
  }

  // Comment like/dislike actions
  const commentsList = document.getElementById("comments-list");
  if (commentsList) {
    commentsList.addEventListener("click", (e) => {
      const likeBtn = e.target.closest(".like-btn");
      const dislikeBtn = e.target.closest(".dislike-btn");
      const btn = likeBtn || dislikeBtn;
      if (!btn) return;

      const commentId = parseInt(btn.dataset.commentId);
      const isAlreadyActive = btn.classList.contains(
        likeBtn ? "liked" : "disliked"
      );
      const vote = isAlreadyActive ? 0 : likeBtn ? 1 : -1;

      fetch("/api/comments/like", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ comment_id: commentId, vote }),
      })
        .then((res) => {
          if (res.status === 403) {
            import("./utils.js").then(({ showErrorPage }) =>
              showErrorPage(403)
            );
            throw new Error("UNAUTHORIZED");
          }
          if (!res.ok) throw new Error("Failed to update vote");
          return res.json();
        })
        .then((data) => {
          const card = btn.closest(".comment-card");
          const likeB = card.querySelector(".like-btn");
          const dislikeB = card.querySelector(".dislike-btn");
          likeB.querySelector("span").textContent = data.likes;
          dislikeB.querySelector("span").textContent = data.dislikes;

          likeB.classList.remove("liked");
          dislikeB.classList.remove("disliked");
          if (data.userLiked) likeB.classList.add("liked");
          if (data.userDisliked) dislikeB.classList.add("disliked");
        })
        .catch((err) => {
          if (err.message !== "UNAUTHORIZED") {
            showToast("Failed to update vote", "error");
            console.error("Error updating comment vote:", err);
          }
        });
    });
  }
}

// Initialize post interactions (like, dislike, comment)
function initPostInteractions() {
  // Post actions (like, dislike, comment) - delegation on posts feed
  const postsFeed = document.getElementById("posts-feed");
  if (postsFeed) {
    postsFeed.addEventListener("click", (e) => {
      const action = e.target.closest(".post-action");
      const postCard = e.target.closest(".post-card");

      if (!postCard) return;

      const postId = parseInt(postCard.dataset.postId);

      if (action) {
        e.stopPropagation();
        const actionType = action.dataset.action;

        if (actionType === "comment") {
          showSinglePost(postId);
        } else if (actionType === "like" || actionType === "dislike") {
          handlePostVote(postCard, postId, actionType);
        }
      } else {
        // Clicked anywhere else on the post card
        showSinglePost(postId);
      }
    });
  }

  // Post actions in single post view - delegation
  const singlePostContainer = document.getElementById("single-post-container");
  if (singlePostContainer) {
    singlePostContainer.addEventListener("click", (e) => {
      const action = e.target.closest(".post-action");
      if (!action) return;

      const actionType = action.dataset.action;
      const postId = parseInt(action.dataset.postId);

      if (actionType === "like" || actionType === "dislike") {
        const postCard = action.closest(".post-card");
        handlePostVote(postCard, postId, actionType);
      }
    });
  }
}

// Initialize character counters
function initCharacterCounters() {
  const postContentInput = document.getElementById("post-content");
  if (postContentInput) {
    postContentInput.addEventListener("input", (e) => {
      const count = e.target.value.length;
      document.querySelector(
        "#create-post-modal .char-count"
      ).textContent = `${count}/500`;
    });
  }

  const commentContentInput = document.getElementById("comment-content");
  if (commentContentInput) {
    commentContentInput.addEventListener("input", (e) => {
      const count = e.target.value.length;
      const charCount = document.querySelector("#comments-section .char-count");
      if (charCount) {
        charCount.textContent = `${count}/300`;
      }
    });
  }
}

// Initialize posts functionality
export function initPosts() {
  fetchPosts();

  // Back to posts button
  const backBtn = document.getElementById("back-to-posts");
  if (backBtn) {
    backBtn.addEventListener("click", hideSinglePost);
  }

  initFilterFunctionality();
  initCreatePostFunctionality();
  initCommentFunctionality();
  initPostInteractions();
  initCharacterCounters();
}

// Handle post vote (like/dislike)
function handlePostVote(postCard, postId, actionType) {
  const action = postCard.querySelector(`[data-action="${actionType}"]`);
  const isAlreadyActive = action.classList.contains(
    actionType === "like" ? "liked" : "disliked"
  );
  const vote = isAlreadyActive ? 0 : actionType === "like" ? 1 : -1;

  fetch("/api/posts/like", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ post_id: postId, vote }),
  })
    .then((res) => {
      if (res.status === 403) {
        import("./utils.js").then(({ showErrorPage }) => showErrorPage(403));
        throw new Error("UNAUTHORIZED");
      }
      if (!res.ok) throw new Error("Failed to update vote");
      return res.json();
    })
    .then((data) => {
      const likeBtn = postCard.querySelector('[data-action="like"]');
      const dislikeBtn = postCard.querySelector('[data-action="dislike"]');
      likeBtn.querySelector("span").textContent = data.likes;
      dislikeBtn.querySelector("span").textContent = data.dislikes;

      likeBtn.classList.remove("liked");
      dislikeBtn.classList.remove("disliked");
      if (data.userLiked) likeBtn.classList.add("liked");
      if (data.userDisliked) dislikeBtn.classList.add("disliked");
    })
    .catch((err) => {
      if (err.message !== "UNAUTHORIZED") {
        console.error("Error liking post:", err);
      }
    });
}

// Export function to handle posts page navigation
export async function handlePostsNavigation() {
  // Load posts when navigating to posts page
  await fetchPosts();

  // Check if there's a pending post to show
  if (pendingPostId !== null) {
    const postIdToShow = pendingPostId;
    pendingPostId = null; // Clear it
    showSinglePost(postIdToShow);
  } else {
    hideSinglePost();
  }
}

// Set a post ID to be shown when posts page loads
export function setPendingPost(postId) {
  pendingPostId = postId;
}

async function fetchPosts() {
  try {
    const res = await fetch("/api/posts");

    if (!res.ok) {
      if (res.status === 403) {
        const { showErrorPage } = await import("./utils.js");
        showErrorPage(403);
        return;
      }
      if (res.status >= 500) {
        const { showErrorPage } = await import("./utils.js");
        showErrorPage(500);
        return;
      }
      throw new Error("Failed to load posts");
    }

    const posts = await res.json();
    postsCache = posts || [];
    renderPosts(activeFilters);
  } catch (e) {
    console.error("Failed to load posts", e);
    // Show user-friendly error message
    const postsContainer = document.getElementById("posts-container");
    if (postsContainer) {
      postsContainer.innerHTML =
        '<p style="text-align: center; color: #666; padding: 2rem;">Failed to load posts. Please try again later.</p>';
    }
  }
}
