// =============================================
// BERT MODERATOR — content.js
// Deteksi & sembunyikan komentar judi online
// =============================================

const API_URL    = "https://rezaay-moderasi-youtube-komen.hf.space";
const BATCH_SIZE = 10;
const THRESHOLD  = 0.5;
const HEADERS    = { "Content-Type": "application/json" };

let observer          = null;
let processedComments = new WeakSet();
let debounceTimer     = null;
let isEnabled         = true;

// =============================================
// INIT
// =============================================
function init() {
  chrome.storage.local.get(["isEnabled"], (data) => {
    isEnabled = data.isEnabled !== false;
    if (!isEnabled) {
      console.log("[BERT Moderator] Moderasi dinonaktifkan.");
      return;
    }
    checkBackendAndStart();
  });
}

// =============================================
// CEK BACKEND LALU MULAI OBSERVER
// =============================================
function checkBackendAndStart() {
  fetch(`${API_URL}/health`, { headers: HEADERS })
    .then(res => res.json())
    .then(data => {
      if (data.status === "healthy") {
        console.log("[BERT Moderator] Backend terhubung. Memulai pemantauan...");
        initObserver();
      }
    })
    .catch(() => {
      console.error("[BERT Moderator] Backend tidak terhubung!");
    });
}

// =============================================
// UTILITAS DOM
// =============================================
function getCommentText(element) {
  const textEl = element.querySelector("#content-text");
  return textEl ? textEl.innerText.trim() : "";
}

function hideComment(element, probability) {
  element.style.display     = "none";
  element.dataset.judol     = "true";
  element.dataset.probJudol = probability;
}

function showComment(element) {
  element.style.display = "";
  element.dataset.judol = "false";
}

// =============================================
// KIRIM KE BACKEND & PROSES HASIL
// =============================================
async function analyzeComments(commentElements) {
  const pairs = commentElements
    .map(el => ({ el, text: getCommentText(el) }))
    .filter(p  => p.text.length > 0);

  if (pairs.length === 0) return;

  let results;
  try {
    const res = await fetch(`${API_URL}/predict`, {
      method : "POST",
      headers: HEADERS,
      body   : JSON.stringify({ comments: pairs.map(p => p.text) })
    });
    if (!res.ok) return;
    results = await res.json();
  } catch (err) {
    console.error("[BERT Moderator] Gagal menghubungi backend:", err);
    return;
  }

  // Terapkan hasil ke DOM
  let hiddenCount  = 0;
  const logEntries = [];
  const now        = new Date().toISOString();

  results.forEach((result, i) => {
    const el = pairs[i].el;
    if (result.is_gambling) {
      hideComment(el, result.probability);
      hiddenCount++;
      console.log(`[JUDOL] prob=${result.probability} | "${result.comment.substring(0, 60)}..."`);
    } else {
      showComment(el);
    }

    logEntries.push({
      timestamp   : now,
      komentar    : result.comment,
      label       : result.is_gambling ? "Judi Online" : "Normal",
      probabilitas: result.probability,
      status      : result.is_gambling ? "Disembunyikan" : "Ditampilkan",
      url         : window.location.href
    });
  });

  // Kirim log & statistik ke background
  chrome.runtime.sendMessage({ type: "LOG_COMMENTS", entries: logEntries });
  chrome.runtime.sendMessage({ type: "UPDATE_STATS", hidden: hiddenCount, checked: results.length });
}

// =============================================
// PROSES DALAM BATCH
// =============================================
async function processComments(elements) {
  for (let i = 0; i < elements.length; i += BATCH_SIZE) {
    await analyzeComments(elements.slice(i, i + BATCH_SIZE));
  }
}

// =============================================
// SCAN KOMENTAR BARU DI DOM
// =============================================
function scanAllComments() {
  if (!isEnabled) return;

  const all     = document.querySelectorAll("ytd-comment-thread-renderer");
  const newOnes = Array.from(all).filter(el => {
    if (processedComments.has(el)) return false;
    processedComments.add(el);
    return true;
  });

  if (newOnes.length > 0) {
    console.log(`[BERT Moderator] Memproses ${newOnes.length} komentar baru...`);
    processComments(newOnes);
  }
}

// =============================================
// MUTATION OBSERVER
// =============================================
function initObserver() {
  if (observer) return;
  observer = new MutationObserver(() => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(scanAllComments, 500);
  });
  observer.observe(document.body, { childList: true, subtree: true });
  console.log("[BERT Moderator] Observer aktif.");
  setTimeout(scanAllComments, 500);
}

function stopObserver() {
  if (observer) { observer.disconnect(); observer = null; }
  document.querySelectorAll("ytd-comment-thread-renderer").forEach(el => {
    if (el.dataset.judol === "true") showComment(el);
  });
  processedComments = new WeakSet();
}

// =============================================
// LISTENER DARI POPUP (toggle)
// =============================================
chrome.runtime.onMessage.addListener((message) => {
  if (message.type === "TOGGLE_EXTENSION") {
    isEnabled = message.isEnabled;
    if (isEnabled) checkBackendAndStart();
    else stopObserver();
  }
});

// =============================================
// START
// =============================================
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
