import { updateOnlineUsersUI, showToast, showErrorPage } from "./utils.js";

let socket = null;
let currentChatUser = null;
let currentUserNickname = null;
let isTyping = false;
let typingTimeout = null;
let hideTypingTimeout = null;
let typingVisibleSince = 0;
const MIN_TYPING_VISIBLE_MS = 600;


export function connectWebSocket(nickname) {
  if (socket !== null) {
    console.warn("WebSocket is already connected.");
    return;
  }

  currentUserNickname = nickname;

  // Use window.location.host to work on both localhost and network IP
  const wsProtocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  const wsHost = window.location.host || "localhost:8080";
  socket = new WebSocket(`${wsProtocol}//${wsHost}/ws`);

  socket.onopen = function (event) {
    console.log("WebSocket connection established.");
  };

  socket.onmessage = function (event) {
    const data = JSON.parse(event.data);
    if (data.error) {
      showErrorPage(500, data.error);
      return;
    }
    handleWSMessage(data);
  };

  socket.onclose = function (event) {
    console.log("WebSocket connection closed.");
    socket = null;
  };

  socket.onerror = function (error) {
    console.error("WebSocket error: ", error);
  };
}

function handleWSMessage(data) {
  switch (data.type) {
    case "online_users":
      updateOnlineUsersUI(data.users);
      updateUsersList(data.users);
      break;

    case "new_message":
      displayIncomingMessage(data);
      break;

    case "loaded_messages":
      const shouldPrepend = !isInitialLoad;
      displayLoadedMessages(data.messages, shouldPrepend);
      if (isInitialLoad) {
        isInitialLoad = false;
      }
      break;
    case "offline":
      showToast(data.message, "error");
      break;
    case "typing_start":
      if (currentChatUser && data.sender_id === currentChatUser.user_id) {
        showTypingIndicator(data.sender_name);
      }
      break;

    case "typing_stop":
      if (currentChatUser && data.sender_id === currentChatUser.user_id) {
        hideTypingIndicator();
      }
      break;

    default:
      console.log("Unknown WS event:", data);
  }
}

export function sendMessage() {
  const input = document.getElementById("message-input");
  const text = input.value.trim();
  if (!text || !currentChatUser || !socket) return;

  if (isTyping) {
    socket.send(
      JSON.stringify({
        type: "typing_stop",
        receiver_id: currentChatUser.user_id,
        sender_name: currentUserNickname,
      })
    );
    isTyping = false;
  }

  socket.send(
    JSON.stringify({
      type: "send_message",
      receiver_id: currentChatUser.user_id,
      content: text,
    })
  );

  input.value = "";
  document.querySelector(".btn-send").disabled = true;
}

function displayLoadedMessages(messages, prepend = false) {
  const messagesArea = document.getElementById("messages-area");

  // Only delay for older messages (prepend), show initial messages immediately
  const delay = prepend ? 500 : 0;

  setTimeout(() => {
    // Remove loading indicator if present
    const loadingIndicator = messagesArea.querySelector(".loading-indicator");
    if (loadingIndicator) {
      loadingIndicator.remove();
    }

    if (!messages || messages.length === 0) {
      allMessagesLoaded = true;
      loadingMessages = false;

      // Show empty state if this is initial load and no messages
      if (!prepend && messagesArea.children.length === 0) {
        messagesArea.innerHTML = `
          <div class="empty-state" style="display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100%; color: var(--muted-foreground);">
            <p style="font-size: 1rem;">No messages yet. Start the conversation!</p>
          </div>
        `;
      }
      return;
    }

    const scrollPosBefore = messagesArea.scrollHeight;

    if (prepend) {
      // Reverse messages to prepend in correct order (oldest first)
      messages.reverse().forEach((msg) => {
        const isSent = msg.sender_name === currentUserNickname;
        const messageType = isSent ? "sent" : "received";
        const messageEl = createMessageElement(msg, messageType);
        messagesArea.prepend(messageEl);
      });
      // Maintain scroll position
      messagesArea.scrollTop = messagesArea.scrollHeight - scrollPosBefore;
    } else {
      messages.forEach((msg) => {
        const isSent = msg.sender_name === currentUserNickname;
        const messageType = isSent ? "sent" : "received";
        const messageEl = createMessageElement(msg, messageType);
        messagesArea.appendChild(messageEl);
      });
      messagesArea.scrollTop = messagesArea.scrollHeight;
    }

    loadingMessages = false;
  }, delay);
}

function createMessageElement(msg, type) {
  const div = document.createElement("div");
  div.className = `message ${type}`;
  const senderName = type === "sent" ? "You" : msg.sender_name;
  const initials = getInitials(senderName);

  div.innerHTML = `
    <div class="message-avatar">${initials}</div>
    <div class="message-content">
      <div class="message-bubble">${escapeHtml(msg.content)}</div>
      <div class="message-time">${formatTime(msg.timestamp)}</div>
    </div>
  `;
  return div;
}

function displayMessage(msg, type) {
  const messagesArea = document.getElementById("messages-area");

  // Remove empty state if present
  const emptyState = messagesArea.querySelector(".empty-state");
  if (emptyState) {
    emptyState.remove();
  }

  const messageElement = document.createElement("div");
  messageElement.className = `message ${type}`;

  const senderName = type === "sent" ? "You" : msg.sender_name;
  const initials = getInitials(senderName);

  messageElement.innerHTML = `
    <div class="message-avatar">${initials}</div>
    <div class="message-content">
      <div class="message-bubble">${escapeHtml(msg.content)}</div>
      <div class="message-time">${formatTime(msg.timestamp)}</div>
    </div>
  `;

  messagesArea.appendChild(messageElement);
  messagesArea.scrollTop = messagesArea.scrollHeight;
}

function displayIncomingMessage(data) {
  // Check if we're on the chat page
  const chatPage = document.getElementById("chat-page");
  const isOnChatPage = chatPage && chatPage.classList.contains("active");

  // Check if this message belongs to the currently open chat
  const isCurrentChat =
    currentChatUser &&
    (data.sender_id === currentChatUser.user_id ||
      data.receiver_id === currentChatUser.user_id);

  // Display in chat only if on chat page AND it's the current conversation
  if (isOnChatPage && isCurrentChat) {
    const isSent = data.sender_name === currentUserNickname;
    displayMessage(data, isSent ? "sent" : "received");
  } else {
    // Show notification if not on chat page OR chatting with someone else
    showToast(`New message from ${data.sender_name}`, "info");
  }
}

function showTypingIndicator(username) {
  const el = document.getElementById("typing-indicator");
  if (!el) return;

  // Clear any pending hide operation
  if (hideTypingTimeout) {
    clearTimeout(hideTypingTimeout);
    hideTypingTimeout = null;
  }

  typingVisibleSince = Date.now();

  el.innerHTML = `
    <span class="typing-name">${username}</span>
    <span class="typing-text">is typing</span>
    <span class="typing-bubbles">
      <span></span><span></span><span></span>
    </span>
  `;

  el.classList.remove("hidden");
  el.classList.add("show");
}



function hideTypingIndicator() {
  const el = document.getElementById("typing-indicator");
  if (!el) return;

  const elapsed = Date.now() - typingVisibleSince;
  const remaining = Math.max(0, MIN_TYPING_VISIBLE_MS - elapsed);

  hideTypingTimeout = setTimeout(() => {
    el.classList.remove("show");
    hideTypingTimeout = setTimeout(() => {
      el.classList.add("hidden");
    }, 200);
  }, remaining);
}


let messageOffset = 0;
const MESSAGE_LIMIT = 10;
let allMessagesLoaded = false;
let loadingMessages = false;
let isInitialLoad = true;

export function initMessageScrollHandler() {
  const messagesArea = document.getElementById("messages-area");
  if (!messagesArea) {
    console.warn("messages-area not found");
    return;
  }

  messagesArea.addEventListener("scroll", () => {
    // Only load older messages if we're scrolled up from the bottom
    // and the initial load is complete (not at scrollTop 0 from start)
    if (
      messagesArea.scrollTop < 50 &&
      messagesArea.scrollTop > 0 &&
      !loadingMessages &&
      !allMessagesLoaded &&
      !isInitialLoad &&
      currentChatUser
    ) {
      loadOlderMessages();
    }
  });
}

function openChatWith(userID, nickname, isOnline, clickedElement) {
  currentChatUser = { user_id: userID, nickname: nickname };
  messageOffset = 0;
  allMessagesLoaded = false;
  loadingMessages = false;
  isInitialLoad = true;

  // Clear messages area
  const messagesArea = document.getElementById("messages-area");
  if (messagesArea) {
    messagesArea.innerHTML = "";
  }

  // Update chat header
  const chatHeader = document.getElementById("chat-header");
  const chatAvatar = chatHeader.querySelector(".chat-avatar");
  const chatUsername = chatHeader.querySelector(".chat-username");

  chatAvatar.textContent = getInitials(nickname);
  chatUsername.textContent = nickname;

  // Show message input
  const messageInputContainer = document.getElementById(
    "message-input-container"
  );
  messageInputContainer.style.display = "block";

  // Mark active user
  document.querySelectorAll(".user-item").forEach((item) => {
    item.classList.remove("active");
  });
  if (clickedElement) {
    clickedElement.classList.add("active");
  }

  // Mobile: Show chat area and hide users sidebar
  const messagesContainer = document.querySelector(".messages-container");
  if (messagesContainer) {
    messagesContainer.classList.add("chat-active");
  }

  // Load messages
  if (socket && socket.readyState === WebSocket.OPEN) {
    socket.send(
      JSON.stringify({
        type: "load_messages",
        with_user: userID,
        limit: MESSAGE_LIMIT,
        offset: 0,
      })
    );
    messageOffset = MESSAGE_LIMIT;
  }
}

function updateUsersList(users) {
  // Wait a bit for the DOM to update
  setTimeout(() => {
    const userItems = document.querySelectorAll(".user-item");

    // Add click handlers for all users
    userItems.forEach((item) => {
      // Remove old listeners by cloning
      const newItem = item.cloneNode(true);
      item.parentNode.replaceChild(newItem, item);

      newItem.addEventListener("click", function () {
        const nickname = this.querySelector(".user-nickname").textContent;
        const user = users.find((u) => u.nickname === nickname);
        if (user) {
          openChatWith(user.user_id, user.nickname, user.online, this);
        }
      });
    });
  }, 10);
}

function getInitials(name) {
  if (!name) return "?";
  const parts = name.trim().split(" ");
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return name.substring(0, 2).toUpperCase();
}

function formatTime(timestamp) {
  if (!timestamp) return "";
  const date = new Date(timestamp);
  const now = new Date();
  const diffMs = now - date;
  const diffMins = Math.floor(diffMs / 60000);

  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;

  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;

  return date.toLocaleDateString();
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

// Initialize message form
export function initMessageHandlers() {
  const messageForm = document.getElementById("message-form");
  const messageInput = document.getElementById("message-input");
  const sendButton = messageForm?.querySelector(".btn-send");

  if (!messageForm || !messageInput || !sendButton) return;

  // Initialize scroll handler for infinite scroll
  initMessageScrollHandler();

  // Back button handler for mobile
  const backButton = document.getElementById("back-to-users");
  if (backButton) {
    backButton.addEventListener("click", () => {
      const messagesContainer = document.querySelector(".messages-container");
      if (messagesContainer) {
        messagesContainer.classList.remove("chat-active");
      }
    });
  }

  // Enable/disable send button based on input
  messageInput.addEventListener("input", () => {
    const hasContent = messageInput.value.trim().length > 0;
    sendButton.disabled = !hasContent;
    autoResizeTextarea(messageInput);

    // ---- Typing indicator logic ----
    if (!currentChatUser || !socket) return;

    if (!isTyping) {
      socket.send(
        JSON.stringify({
          type: "typing_start",
          receiver_id: currentChatUser.user_id,
          sender_name: currentUserNickname,
        })
      );
      isTyping = true;
    }

    clearTimeout(typingTimeout);

    typingTimeout = setTimeout(() => {
      socket.send(
        JSON.stringify({
          type: "typing_stop",
          receiver_id: currentChatUser.user_id,
          sender_name: currentUserNickname,
        })
      );
      isTyping = false;
    }, 800);
  });

  // Handle Enter key (send message) and Shift+Enter (new line)
  messageInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (!sendButton.disabled) {
        sendMessage();
      }
    }
  });

  // Handle message form submission
  messageForm.addEventListener("submit", (e) => {
    e.preventDefault();
    sendMessage();
  });
}

function autoResizeTextarea(textarea) {
  textarea.style.height = "auto";
  textarea.style.height = textarea.scrollHeight + "px";
}

export function HandleSearchUsers(searchTerm) {
  const query = searchTerm.toLowerCase().trim();
  const allUsers = document.querySelectorAll("#users-list .user-item");

  allUsers.forEach((userItem) => {
    const nickname = userItem
      .querySelector(".user-nickname")
      .textContent.toLowerCase()
      .trim();

    userItem.style.display = nickname.includes(query) ? "flex" : "none";
  });
}

function loadOlderMessages() {
  if (!socket || socket.readyState !== WebSocket.OPEN) {
    console.log("WebSocket not ready");
    return;
  }
  if (!currentChatUser) {
    console.log("No current chat user");
    return;
  }

  console.log(`Loading messages with offset: ${messageOffset}`);
  loadingMessages = true;

  const messagesArea = document.getElementById("messages-area");
  const loadingDiv = document.createElement("div");
  loadingDiv.className = "loading-indicator";
  loadingDiv.innerHTML = `<div class="loading-spinner"></div>`;
  messagesArea.prepend(loadingDiv);

  socket.send(
    JSON.stringify({
      type: "load_messages",
      with_user: currentChatUser.user_id,
      limit: MESSAGE_LIMIT,
      offset: messageOffset,
    })
  );

  messageOffset += MESSAGE_LIMIT;
}
