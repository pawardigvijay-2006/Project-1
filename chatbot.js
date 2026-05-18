/**
 * LaundryPro — Gemini AI Chatbot
 * Drop-in script. Add before </body> on any page:
 *   <script src="chatbot.js"></script>
 *
 * ─ Completely isolated: uses an IIFE, never touches window globals
 * ─ Matches existing design tokens from style.css
 * ─ Zero dependency on Firebase or any other project code
 */
(function () {
  "use strict";

  /* ── CONFIG ────────────────────────────────────────────────────────── */
  const GEMINI_API_KEY = "AIzaSyDkx7jJZ6ogKzfQGM0pTFnd3k-FYLzP7Ys"; // ← replace this
  const GEMINI_MODEL   = "gemini-2.5-flash";  // ✅ Fixed: 2.5-flash causes 404
  const GEMINI_URL     =
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`;

  const SYSTEM_PROMPT =
    `You are LaundryBot, a helpful and friendly AI assistant for LaundryPro — ` +
    `Pune's trusted doorstep laundry service. ` +
    `You help customers with: booking pickups, tracking orders, pricing info, ` +
    `service details (Wash & Fold, Dry Cleaning, Steam Ironing, Bedsheets & Linen, Shoe Cleaning), ` +
    `pickup hours (Mon-Sat 8AM-7PM, Sun 9AM-5PM), delivery info (free above ₹200, ₹30 below), ` +
    `minimum order ₹100, WhatsApp contact +91 78878 52991, email hello@laundrypro.in. ` +
    `Keep replies concise, warm, and helpful. ` +
    `If asked something unrelated to laundry or LaundryPro, politely redirect to laundry topics. ` +
    `Always respond in the same language the user writes in.`;

  /* ── STYLES (scoped — all prefixed with lp-cb-) ─────────────────── */
  const CSS = `
    /* ── FAB button ── */
    #lp-cb-fab {
      position: fixed;
      bottom: 28px;
      right: 28px;
      z-index: 9000;
      width: 58px;
      height: 58px;
      border-radius: 50%;
      background: linear-gradient(135deg, #2563eb, #1d4ed8);
      border: none;
      cursor: pointer;
      box-shadow: 0 8px 32px rgba(37,99,235,0.45);
      display: flex;
      align-items: center;
      justify-content: center;
      transition: transform 0.25s cubic-bezier(0.4,0,0.2,1),
                  box-shadow 0.25s cubic-bezier(0.4,0,0.2,1);
      outline: none;
    }
    #lp-cb-fab:hover {
      transform: scale(1.1);
      box-shadow: 0 12px 40px rgba(37,99,235,0.55);
    }
    #lp-cb-fab:active { transform: scale(0.96); }
    #lp-cb-fab svg { transition: transform 0.3s cubic-bezier(0.4,0,0.2,1); }
    #lp-cb-fab.open svg.lp-cb-chat-icon { display: none; }
    #lp-cb-fab.open svg.lp-cb-close-icon { display: block; }
    #lp-cb-fab svg.lp-cb-close-icon { display: none; }

    /* unread badge */
    #lp-cb-badge {
      position: absolute;
      top: 0; right: 0;
      width: 18px; height: 18px;
      background: #ef4444;
      color: white;
      font-family: 'Plus Jakarta Sans', sans-serif;
      font-size: 0.65rem;
      font-weight: 800;
      border-radius: 50%;
      display: flex; align-items: center; justify-content: center;
      border: 2px solid white;
      display: none;
    }

    /* ── Chat window ── */
    #lp-cb-window {
      position: fixed;
      bottom: 100px;
      right: 28px;
      z-index: 8999;
      width: 360px;
      height: 520px;
      background: #ffffff;
      border-radius: 20px;
      box-shadow: 0 20px 60px rgba(15,23,42,0.18), 0 0 0 1px rgba(37,99,235,0.1);
      display: flex;
      flex-direction: column;
      overflow: hidden;
      transform: scale(0.85) translateY(20px);
      transform-origin: bottom right;
      opacity: 0;
      pointer-events: none;
      transition: transform 0.3s cubic-bezier(0.4,0,0.2,1),
                  opacity 0.3s cubic-bezier(0.4,0,0.2,1);
    }
    #lp-cb-window.open {
      transform: scale(1) translateY(0);
      opacity: 1;
      pointer-events: all;
    }

    /* header */
    #lp-cb-header {
      background: linear-gradient(135deg, #1e3a8a, #2563eb);
      padding: 16px 18px;
      display: flex;
      align-items: center;
      gap: 12px;
      flex-shrink: 0;
    }
    .lp-cb-avatar {
      width: 38px; height: 38px;
      border-radius: 50%;
      background: rgba(255,255,255,0.2);
      display: flex; align-items: center; justify-content: center;
      font-size: 1.2rem;
      flex-shrink: 0;
    }
    .lp-cb-header-info { flex: 1; }
    .lp-cb-header-name {
      font-family: 'Plus Jakarta Sans', sans-serif;
      font-size: 0.95rem;
      font-weight: 700;
      color: #ffffff;
      line-height: 1.2;
    }
    .lp-cb-header-status {
      font-family: 'Plus Jakarta Sans', sans-serif;
      font-size: 0.72rem;
      color: rgba(255,255,255,0.65);
      display: flex;
      align-items: center;
      gap: 5px;
      margin-top: 2px;
    }
    .lp-cb-status-dot {
      width: 6px; height: 6px;
      background: #22c55e;
      border-radius: 50%;
      flex-shrink: 0;
      animation: lp-cb-pulse 2s infinite;
    }
    @keyframes lp-cb-pulse {
      0%,100% { opacity: 1; }
      50%      { opacity: 0.35; }
    }

    /* messages area */
    #lp-cb-messages {
      flex: 1;
      overflow-y: auto;
      padding: 16px 14px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      background: #f8fafc;
      scroll-behavior: smooth;
    }
    #lp-cb-messages::-webkit-scrollbar { width: 4px; }
    #lp-cb-messages::-webkit-scrollbar-track { background: transparent; }
    #lp-cb-messages::-webkit-scrollbar-thumb { background: #bfdbfe; border-radius: 4px; }

    /* message bubbles */
    .lp-cb-msg {
      display: flex;
      gap: 8px;
      animation: lp-cb-fadeup 0.25s ease both;
    }
    @keyframes lp-cb-fadeup {
      from { opacity: 0; transform: translateY(8px); }
      to   { opacity: 1; transform: translateY(0); }
    }
    .lp-cb-msg.user { flex-direction: row-reverse; }
    .lp-cb-msg-avatar {
      width: 28px; height: 28px;
      border-radius: 50%;
      font-size: 0.75rem;
      font-weight: 800;
      display: flex; align-items: center; justify-content: center;
      flex-shrink: 0;
      margin-top: 2px;
    }
    .lp-cb-msg.bot .lp-cb-msg-avatar  { background: #dbeafe; color: #1d4ed8; }
    .lp-cb-msg.user .lp-cb-msg-avatar { background: #2563eb; color: white; }
    .lp-cb-bubble {
      max-width: 78%;
      padding: 10px 14px;
      border-radius: 16px;
      font-family: 'Plus Jakarta Sans', sans-serif;
      font-size: 0.845rem;
      line-height: 1.55;
      word-break: break-word;
    }
    .lp-cb-msg.bot  .lp-cb-bubble { background: white; color: #334155; border: 1px solid #e2e8f0; border-bottom-left-radius: 4px; box-shadow: 0 1px 4px rgba(0,0,0,0.06); }
    .lp-cb-msg.user .lp-cb-bubble { background: #2563eb; color: white; border-bottom-right-radius: 4px; }
    .lp-cb-bubble a { color: inherit; text-decoration: underline; }

    /* timestamp */
    .lp-cb-time {
      font-family: 'Plus Jakarta Sans', sans-serif;
      font-size: 0.65rem;
      color: #94a3b8;
      margin-top: 3px;
      padding: 0 4px;
    }
    .lp-cb-msg.user .lp-cb-time { text-align: right; }

    /* typing indicator */
    #lp-cb-typing {
      display: none;
      gap: 8px;
      align-items: flex-end;
      padding: 0 4px;
    }
    #lp-cb-typing.show { display: flex; }
    .lp-cb-typing-bubble {
      background: white;
      border: 1px solid #e2e8f0;
      border-radius: 16px;
      border-bottom-left-radius: 4px;
      padding: 10px 14px;
      display: flex; gap: 4px; align-items: center;
      box-shadow: 0 1px 4px rgba(0,0,0,0.06);
    }
    .lp-cb-dot {
      width: 6px; height: 6px;
      background: #94a3b8;
      border-radius: 50%;
      animation: lp-cb-bounce 1.2s infinite;
    }
    .lp-cb-dot:nth-child(2) { animation-delay: 0.2s; }
    .lp-cb-dot:nth-child(3) { animation-delay: 0.4s; }
    @keyframes lp-cb-bounce {
      0%,60%,100% { transform: translateY(0); }
      30%          { transform: translateY(-5px); }
    }

    /* quick replies */
    #lp-cb-quick {
      padding: 8px 14px 4px;
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
      background: #f8fafc;
      border-top: 1px solid #e2e8f0;
      flex-shrink: 0;
    }
    .lp-cb-qr {
      padding: 5px 12px;
      border-radius: 50px;
      border: 1.5px solid #bfdbfe;
      background: #eff6ff;
      color: #1d4ed8;
      font-family: 'Plus Jakarta Sans', sans-serif;
      font-size: 0.75rem;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.2s;
      white-space: nowrap;
    }
    .lp-cb-qr:hover { background: #dbeafe; border-color: #2563eb; }

    /* input row */
    #lp-cb-input-row {
      padding: 10px 12px 14px;
      display: flex;
      gap: 8px;
      align-items: flex-end;
      background: white;
      border-top: 1px solid #e2e8f0;
      flex-shrink: 0;
    }
    #lp-cb-input {
      flex: 1;
      padding: 10px 14px;
      border: 2px solid #e2e8f0;
      border-radius: 50px;
      font-family: 'Plus Jakarta Sans', sans-serif;
      font-size: 0.88rem;
      color: #0f172a;
      outline: none;
      transition: border-color 0.2s, box-shadow 0.2s;
      resize: none;
      min-height: 40px;
      max-height: 100px;
      line-height: 1.4;
      background: #f8fafc;
    }
    #lp-cb-input:focus {
      border-color: #2563eb;
      background: white;
      box-shadow: 0 0 0 3px rgba(37,99,235,0.12);
    }
    #lp-cb-input::placeholder { color: #94a3b8; }
    #lp-cb-send {
      width: 40px; height: 40px;
      border-radius: 50%;
      background: #2563eb;
      border: none;
      cursor: pointer;
      display: flex; align-items: center; justify-content: center;
      flex-shrink: 0;
      transition: background 0.2s, transform 0.15s;
    }
    #lp-cb-send:hover { background: #1d4ed8; transform: scale(1.08); }
    #lp-cb-send:disabled { background: #bfdbfe; cursor: not-allowed; transform: none; }

    /* error toast inside chat */
    .lp-cb-error-bubble {
      background: #fef2f2;
      border: 1px solid #fecaca;
      color: #dc2626;
      font-family: 'Plus Jakarta Sans', sans-serif;
      font-size: 0.8rem;
      padding: 8px 12px;
      border-radius: 10px;
      text-align: center;
      width: 100%;
    }

    /* ── MOBILE ── */
    @media (max-width: 480px) {
      #lp-cb-window {
        bottom: 0;
        right: 0;
        left: 0;
        width: 100%;
        height: 92dvh;
        border-radius: 20px 20px 0 0;
        transform-origin: bottom center;
      }
      #lp-cb-fab {
        bottom: 20px;
        right: 20px;
      }
    }
  `;

  /* ── INJECT STYLES ───────────────────────────────────────────────── */
  const styleEl = document.createElement("style");
  styleEl.id    = "lp-cb-styles";
  styleEl.textContent = CSS;
  document.head.appendChild(styleEl);

  /* ── INJECT HTML ─────────────────────────────────────────────────── */
  const SEND_ICON = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>`;
  const CHAT_ICON = `<svg class="lp-cb-chat-icon" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`;
  const CLOSE_ICON= `<svg class="lp-cb-close-icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`;

  const QUICK_REPLIES = [
    "💰 Pricing",
    "📦 Book pickup",
    "🔍 Track order",
    "🕐 Pickup hours",
    "🚗 Delivery info",
  ];

  const wrapper = document.createElement("div");
  wrapper.id    = "lp-cb-root";
  wrapper.innerHTML = `
    <!-- FAB -->
    <button id="lp-cb-fab" aria-label="Open LaundryBot chat" title="Chat with LaundryBot">
      ${CHAT_ICON}${CLOSE_ICON}
      <span id="lp-cb-badge">1</span>
    </button>

    <!-- Chat Window -->
    <div id="lp-cb-window" role="dialog" aria-label="LaundryBot chat" aria-modal="true">

      <!-- Header -->
      <div id="lp-cb-header">
        <div class="lp-cb-avatar">🧺</div>
        <div class="lp-cb-header-info">
          <div class="lp-cb-header-name">LaundryBot</div>
          <div class="lp-cb-header-status">
            <span class="lp-cb-status-dot"></span>
            Online · LaundryPro AI
          </div>
        </div>
      </div>

      <!-- Messages -->
      <div id="lp-cb-messages" aria-live="polite" aria-label="Chat messages">
        <!-- welcome message injected by JS -->
        <div id="lp-cb-typing">
          <div class="lp-cb-msg-avatar" style="width:28px;height:28px;border-radius:50%;background:#dbeafe;color:#1d4ed8;font-size:0.75rem;font-weight:800;display:flex;align-items:center;justify-content:center;flex-shrink:0;margin-top:2px;">🧺</div>
          <div class="lp-cb-typing-bubble">
            <div class="lp-cb-dot"></div>
            <div class="lp-cb-dot"></div>
            <div class="lp-cb-dot"></div>
          </div>
        </div>
      </div>

      <!-- Quick Replies -->
      <div id="lp-cb-quick">
        ${QUICK_REPLIES.map(q => `<button class="lp-cb-qr" type="button">${q}</button>`).join("")}
      </div>

      <!-- Input -->
      <div id="lp-cb-input-row">
        <textarea
          id="lp-cb-input"
          placeholder="Ask me anything about laundry…"
          rows="1"
          aria-label="Type your message"
          autocomplete="off"
          spellcheck="true"
        ></textarea>
        <button id="lp-cb-send" type="button" aria-label="Send message" disabled>
          ${SEND_ICON}
        </button>
      </div>

    </div>
  `;
  document.body.appendChild(wrapper);

  /* ── ELEMENT REFS ────────────────────────────────────────────────── */
  const fab        = document.getElementById("lp-cb-fab");
  const win        = document.getElementById("lp-cb-window");
  const messages   = document.getElementById("lp-cb-messages");
  const inputEl    = document.getElementById("lp-cb-input");
  const sendBtn    = document.getElementById("lp-cb-send");
  const badge      = document.getElementById("lp-cb-badge");
  const typingEl   = document.getElementById("lp-cb-typing");
  const quickEl    = document.getElementById("lp-cb-quick");

  /* ── STATE ───────────────────────────────────────────────────────── */
  let isOpen      = false;
  let isLoading   = false;
  let hasOpened   = false;
  // Conversation history for multi-turn context
  const history   = [];  // [{ role: "user"|"model", parts: [{text}] }]

  /* ── ORDER TRACKING ─────────────────────────────────────────────────
   * chatbot.js is a plain script (not a module) so it cannot import Firebase.
   * Instead, host pages that have Firebase Auth set:
   *   window.LaundryBotContext = { user, db, collection, query, where, orderBy, limit, getDocs }
   * after onAuthStateChanged resolves. See dashboard.html for the 3-line addition.
   * ──────────────────────────────────────────────────────────────────── */

  // Keywords that indicate the user is asking about their order
  const TRACK_KW = [
    "track","order","status","laundry","pickup","delivery",
    "where","washing","ironing","ready","deliver","मेरा ऑर्डर","ट्रैक"
  ];

  function isTrackingIntent(text) {
    const lower = text.toLowerCase();
    return TRACK_KW.some(kw => lower.includes(kw));
  }

  // Human-readable descriptions for each status
  const STATUS_DESC = {
    "Pending":           "Your order has been received and is pending confirmation.",
    "Received":          "Your order has been received and confirmed.",
    "Pickup Scheduled":  "Pickup has been scheduled. Our team will arrive soon.",
    "Picked Up":         "Your clothes have been picked up and are on the way to us.",
    "Washing":           "Your clothes are currently being washed with care.",
    "Ironing":           "Your clothes are being ironed and neatly folded.",
    "Ready":             "Your order is ready and packed for delivery.",
    "Out for Delivery":  "Your clothes are out for delivery right now!",
    "Delivered":         "Your order has been delivered. Enjoy your fresh laundry! 🎉"
  };

  // Fetch the user's latest order from Firestore via window.LaundryBotContext
  // Returns order object or null — NEVER fabricates data
  async function fetchLatestOrder() {
    try {
      const ctx = window.LaundryBotContext;
      // Must have user + db + all query helpers
      if (!ctx || !ctx.user || !ctx.db || !ctx.query ||
          !ctx.collection || !ctx.where || !ctx.orderBy ||
          !ctx.limit || !ctx.getDocs) return null;

      const q = ctx.query(
        ctx.collection(ctx.db, "orders"),
        ctx.where("uid", "==", ctx.user.uid),
        ctx.orderBy("createdAt", "desc"),
        ctx.limit(1)
      );
      const snap = await ctx.getDocs(q);
      if (snap.empty) return null;
      const d = snap.docs[0];
      return { id: d.id, ...d.data() };
    } catch (e) {
      console.warn("[LaundryBot] fetchLatestOrder error:", e.code || e.message);
      return null;
    }
  }

  // Build the enriched prompt text to inject into Gemini when user asks about order
  // Returns null if no order found or user not logged in
  async function buildOrderContext(userText) {
    if (!isTrackingIntent(userText)) return null;

    const order = await fetchLatestOrder();

    // Not logged in or no orders
    if (!order) {
      const ctx = window.LaundryBotContext;
      if (!ctx || !ctx.user) {
        // User is not logged in — tell Gemini this fact so it can redirect
        return (
          "[SYSTEM: The user asked about their order but is NOT logged in. " +
          "Tell them to login at https://laundry-booking-system-1086d.web.app/login.html " +
          "to view their order status.]User message: " + userText
        );
      }
      // Logged in but no orders exist
      return (
        "[SYSTEM: The user is logged in but has NO orders yet in Firestore. " +
        "Do NOT invent any order. Tell them they haven't placed an order yet " +
        "and suggest visiting book.html to book their first pickup.]User message: " + userText
      );
    }

    // Real order data — build context block
    const items = Array.isArray(order.items)
      ? order.items.map(i => `${i.name || i.item} ×${i.qty}`).join(", ")
      : (order.service || "Laundry service");

    const statusDesc = STATUS_DESC[order.status] || `Current status: ${order.status}`;
    const placedDate = order.createdAt
      ? new Date(order.createdAt).toLocaleDateString("en-IN", { day:"numeric", month:"long" })
      : "recently";

    return (
      "[SYSTEM: The user asked about their order. Here is their REAL order data from Firestore. " +
      "Use ONLY this data. Do NOT invent or assume anything not listed here.]" +
      "Order ID: " + order.id + "" +
      "Service: " + (order.service || "Laundry") + "" +
      "Items: " + items + "" +
      "Status: " + order.status + "" +
      "Status detail: " + statusDesc + "" +
      "Pickup Date: " + (order.date || "not specified") + "" +
      "Time Slot: " + (order.time || "not specified") + ""+
      "Total: ₹" + (order.total || order.subtotal || "N/A") + ""+
      "Payment: " + (order.payMethod || "N/A") + "" +
      "Order placed: " + placedDate + "" +
      "[END REAL DATA]" +
      "User message: " + userText
    );
  }

  /* ── HELPERS ─────────────────────────────────────────────────────── */
  function now() {
    return new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
  }

  function scrollBottom() {
    messages.scrollTop = messages.scrollHeight;
  }

  // Basic markdown: **bold**, *italic*, `code`, newlines
  function renderMarkdown(text) {
    return text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/\*(.+?)\*/g, "<em>$1</em>")
      .replace(/`(.+?)`/g, "<code style='background:#f1f5f9;padding:1px 5px;border-radius:4px;font-family:monospace;font-size:0.82em'>$1</code>")
      .replace(/\n/g, "<br>");
  }

  function addMessage(role, text) {
    // Remove typing indicator before adding new message
    if (role === "bot") setTyping(false);

    const isUser   = role === "user";
    const wrapper  = document.createElement("div");
    wrapper.className = `lp-cb-msg ${isUser ? "user" : "bot"}`;

    const avatarEl = document.createElement("div");
    avatarEl.className = "lp-cb-msg-avatar";
    avatarEl.textContent = isUser ? "U" : "🧺";

    const bubble = document.createElement("div");
    bubble.className = "lp-cb-bubble";
    bubble.innerHTML = renderMarkdown(text);

    const timeEl = document.createElement("div");
    timeEl.className = "lp-cb-time";
    timeEl.textContent = now();

    const inner = document.createElement("div");
    inner.style.cssText = "display:flex;flex-direction:column;max-width:78%";
    inner.appendChild(bubble);
    inner.appendChild(timeEl);

    if (isUser) {
      wrapper.appendChild(inner);
      wrapper.appendChild(avatarEl);
    } else {
      wrapper.appendChild(avatarEl);
      wrapper.appendChild(inner);
    }

    // Insert before typing indicator
    messages.insertBefore(wrapper, typingEl);
    scrollBottom();
    return wrapper;
  }

  function addError(text) {
    const div = document.createElement("div");
    div.className = "lp-cb-error-bubble";
    div.textContent = text;
    messages.insertBefore(div, typingEl);
    scrollBottom();
    // Auto-remove after 5 s
    setTimeout(() => div.remove(), 5000);
  }

  function setTyping(show) {
    typingEl.classList.toggle("show", show);
    scrollBottom();
  }

  function setLoading(v) {
    isLoading = v;
    sendBtn.disabled = v || inputEl.value.trim() === "";
    setTyping(v);
  }

  // Auto-resize textarea
  function resizeInput() {
    inputEl.style.height = "auto";
    inputEl.style.height = Math.min(inputEl.scrollHeight, 100) + "px";
  }

  /* ── OPEN / CLOSE ────────────────────────────────────────────────── */
  function openChat() {
    isOpen = true;
    fab.classList.add("open");
    win.classList.add("open");
    badge.style.display = "none";
    inputEl.focus();
    scrollBottom();

    // Show welcome message on first open
    if (!hasOpened) {
      hasOpened = true;
      addMessage("bot",
        "👋 Hi! I'm **LaundryBot**, your LaundryPro assistant.\n\n" +
        "I can help you with pricing, booking, tracking, and anything about our laundry services.\n\n" +
        "What can I help you with today?"
      );
    }
  }

  function closeChat() {
    isOpen = false;
    fab.classList.remove("open");
    win.classList.remove("open");
  }

  fab.addEventListener("click", () => isOpen ? closeChat() : openChat());

  // Close on Escape key
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && isOpen) closeChat();
  });

  /* ── SEND MESSAGE ────────────────────────────────────────────────── */
  async function sendMessage(userText) {
    userText = userText.trim();
    if (!userText || isLoading) return;

    // Clear input
    inputEl.value = "";
    inputEl.style.height = "auto";
    sendBtn.disabled = true;

    // Hide quick replies after first interaction
    quickEl.style.display = "none";

    // Show user bubble
    addMessage("user", userText);

    // Add to history
    history.push({ role: "user", parts: [{ text: userText }] });

    setLoading(true);

    try {
      // For tracking queries, fetch real Firestore data and inject into prompt
      // contentsToSend replaces the last user turn with enriched order context
      // so Gemini answers based on REAL data, never fabricated data
      let contentsToSend = history;
      const orderCtx = await buildOrderContext(userText);
      if (orderCtx !== null) {
        // Swap last user turn with enriched version (real data injected)
        contentsToSend = [
          ...history.slice(0, -1),
          { role: "user", parts: [{ text: orderCtx }] }
        ];
      }

      const body = {
        system_instruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: contentsToSend,
        generationConfig: {
          temperature:     0.7,
          topK:            40,
          topP:            0.95,
          maxOutputTokens: 512,
        },
        safetySettings: [
          { category: "HARM_CATEGORY_HARASSMENT",        threshold: "BLOCK_MEDIUM_AND_ABOVE" },
          { category: "HARM_CATEGORY_HATE_SPEECH",       threshold: "BLOCK_MEDIUM_AND_ABOVE" },
          { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_MEDIUM_AND_ABOVE" },
          { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_MEDIUM_AND_ABOVE" },
        ]
      };

      const res = await fetch(GEMINI_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      const errMsg  = errData?.error?.message || `API error ${res.status}`;
      console.error("[LaundryBot] HTTP", res.status, "→", errMsg, errData);
      throw new Error(errMsg);
    }

      const data = await res.json();

      // Extract text from response
      const candidate = data?.candidates?.[0];
      const rawText =
      candidate?.content?.parts?.[0]?.text ||
      "Sorry, I couldn't generate a response right now.";

      if (!rawText) {
        throw new Error("Empty response from Gemini.");
      }

      // Add model reply to history for multi-turn context
      history.push({ role: "model", parts: [{ text: rawText }] });

      // Keep history manageable (last 20 turns = 40 entries)
      if (history.length > 40) history.splice(0, 2);

      setLoading(false);
      addMessage("bot", rawText);

    } catch (err) {
      console.error("[LaundryBot] Gemini error:", err);
      setLoading(false);

      let errText = "Sorry, I couldn't connect right now. Please try again or WhatsApp us at +91 78878 52991.";
      if (err.message.includes("API_KEY_INVALID") || err.message.includes("API key")) {
        errText = "⚙️ Chatbot API key not configured. Please contact the site admin.";
      } else if (err.message.includes("quota") || err.message.includes("429")) {
        errText = "I'm a bit busy right now. Please try again in a moment!";
      }

      addError(errText);

      // Remove last user message from history on error so it can be retried
      history.pop();
    }
  }

  /* ── INPUT EVENTS ────────────────────────────────────────────────── */
  inputEl.addEventListener("input", () => {
    resizeInput();
    sendBtn.disabled = inputEl.value.trim() === "" || isLoading;
  });

  // Enter to send, Shift+Enter for newline
  inputEl.addEventListener("keydown", e => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (!sendBtn.disabled) sendMessage(inputEl.value);
    }
  });

  sendBtn.addEventListener("click", () => sendMessage(inputEl.value));

  // Quick reply buttons
  quickEl.addEventListener("click", e => {
    const btn = e.target.closest(".lp-cb-qr");
    if (!btn) return;
    // Strip emoji prefix for the actual message
    const text = btn.textContent.replace(/^[\p{Emoji}\s]+/u, "").trim();
    if (!isOpen) openChat();
    sendMessage(text);
  });

  /* ── SHOW BADGE after 3 s to attract attention ───────────────────── */
  setTimeout(() => {
    if (!isOpen) badge.style.display = "flex";
  }, 3000);

})();