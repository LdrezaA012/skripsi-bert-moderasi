// =============================================
// BACKGROUND SERVICE WORKER
// =============================================

chrome.runtime.onInstalled.addListener(() => {
  console.log("[BERT Moderator] Ekstensi berhasil diinstall!");
  chrome.storage.local.set({
    isEnabled   : true,
    totalHidden : 0,
    totalChecked: 0,
    apiUrl      : "",
    commentLog  : []   // log semua komentar untuk export CSV
  });
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {

  // Tambah komentar ke log (untuk CSV export)
  if (message.type === "LOG_COMMENTS") {
    chrome.storage.local.get(["commentLog"], (data) => {
      const log     = data.commentLog || [];
      const updated = log.concat(message.entries);
      // Batasi maksimal 5000 entry agar storage tidak penuh
      const trimmed = updated.slice(-5000);
      chrome.storage.local.set({ commentLog: trimmed });
      sendResponse({ success: true, total: trimmed.length });
    });
    return true;
  }

  // Update statistik
  if (message.type === "UPDATE_STATS") {
    chrome.storage.local.get(["totalHidden", "totalChecked"], (data) => {
      chrome.storage.local.set({
        totalHidden : (data.totalHidden  || 0) + (message.hidden  || 0),
        totalChecked: (data.totalChecked || 0) + (message.checked || 0)
      });
      sendResponse({ success: true });
    });
    return true;
  }

  // Reset semua data
  if (message.type === "RESET_ALL") {
    chrome.storage.local.set({
      totalHidden : 0,
      totalChecked: 0,
      commentLog  : []
    });
    sendResponse({ success: true });
    return true;
  }

  // Simpan API URL
  if (message.type === "SAVE_API_URL") {
    chrome.storage.local.set({ apiUrl: message.url });
    sendResponse({ success: true });
    return true;
  }

  // Ambil semua data untuk CSV export
  if (message.type === "GET_CSV_DATA") {
    chrome.storage.local.get(["commentLog"], (data) => {
      sendResponse({ log: data.commentLog || [] });
    });
    return true;
  }
});
