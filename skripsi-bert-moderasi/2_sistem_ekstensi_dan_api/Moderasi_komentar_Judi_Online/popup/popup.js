// =============================================
// POPUP.JS — Moderasi Komentar Judi Online
// =============================================

const API_URL = "https://rezaay-moderasi-youtube-komen.hf.space";

const $ = id => document.getElementById(id);
const statusDot     = $('statusDot');
const statusText    = $('statusText');
const toggleEnabled = $('toggleEnabled');
const totalHidden   = $('totalHidden');
const totalChecked  = $('totalChecked');
const btnCsv        = $('btnCsv');
const btnReset      = $('btnReset');
const toastEl       = $('toast');

function showToast(msg, type = "") {
  toastEl.textContent = msg;
  toastEl.className   = `toast ${type} show`;
  setTimeout(() => { toastEl.className = "toast"; }, 2500);
}

async function checkBackend() {
  statusDot.className    = "dot checking";
  statusText.textContent = "Memeriksa koneksi...";
  try {
    const res  = await fetch(`${API_URL}/health`);
    const data = await res.json();
    if (data.status === "healthy") {
      statusDot.className    = "dot online";
      statusText.textContent = "Backend terhubung — Model BERT aktif";
    } else throw new Error();
  } catch {
    statusDot.className    = "dot offline";
    statusText.textContent = "Backend tidak terhubung!";
  }
}

function loadAll() {
  chrome.storage.local.get(["totalHidden", "totalChecked", "isEnabled", "commentLog"], (data) => {
    totalHidden.textContent  = data.totalHidden  || 0;
    totalChecked.textContent = data.totalChecked || 0;
    toggleEnabled.checked    = data.isEnabled !== false;
    const logLen = (data.commentLog || []).length;
    btnCsv.textContent = logLen > 0 ? `⬇ Unduh CSV (${logLen})` : "⬇ Unduh CSV";
    btnCsv.disabled    = logLen === 0;
  });
}

toggleEnabled.addEventListener('change', () => {
  const enabled = toggleEnabled.checked;
  chrome.storage.local.set({ isEnabled: enabled });
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (tabs[0]) {
      chrome.tabs.sendMessage(tabs[0].id, {
        type: "TOGGLE_EXTENSION", isEnabled: enabled
      }).catch(() => {});
    }
  });
  showToast(enabled ? "Moderasi diaktifkan" : "Moderasi dinonaktifkan");
});

btnCsv.addEventListener('click', () => {
  chrome.storage.local.get(["commentLog"], (data) => {
    const log = data.commentLog || [];
    if (log.length === 0) { showToast("Belum ada data!", "error"); return; }

    const headers = ["No", "Timestamp", "URL Video", "Komentar", "Label", "Probabilitas", "Status"];
    const rows    = log.map((e, i) => [
      i + 1,
      e.timestamp    || "",
      e.url          || "",
      `"${(e.komentar || "").replace(/"/g, '""')}"`,
      e.label        || "",
      e.probabilitas || "",
      e.status       || ""
    ]);

    const csv  = ["\uFEFF", headers.join(","), ...rows.map(r => r.join(","))].join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url  = URL.createObjectURL(blob);
    const now  = new Date();
    const ts   = `${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}`;

    chrome.downloads.download({
      url, filename: `hasil_deteksi_judol_${ts}.csv`, saveAs: false
    }, () => showToast(`CSV diunduh (${log.length} komentar)`, "success"));
  });
});

btnReset.addEventListener('click', () => {
  if (!confirm("Reset semua statistik dan log komentar?")) return;
  chrome.runtime.sendMessage({ type: "RESET_ALL" }, () => {
    totalHidden.textContent  = "0";
    totalChecked.textContent = "0";
    btnCsv.textContent       = "⬇ Unduh CSV";
    btnCsv.disabled          = true;
    showToast("Data berhasil direset.", "success");
  });
});

// Init
checkBackend();
loadAll();
setInterval(() => {
  chrome.storage.local.get(["totalHidden", "totalChecked", "commentLog"], (data) => {
    totalHidden.textContent  = data.totalHidden  || 0;
    totalChecked.textContent = data.totalChecked || 0;
    const logLen = (data.commentLog || []).length;
    btnCsv.textContent = logLen > 0 ? `⬇ Unduh CSV (${logLen})` : "⬇ Unduh CSV";
    btnCsv.disabled    = logLen === 0;
  });
}, 2000);
