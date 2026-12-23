(() => {
  const $ = (s) => document.querySelector(s);
  const tokenKey = "liranqing_imagebed_admin_token";
  const loginPanel = $("#loginPanel"), appPanel = $("#appPanel");
  const fileInput = $("#fileInput"), dropzone = $("#dropzone");
  const gallery = $("#gallery"), status = $("#uploadStatus");
  const dialog = $("#resultDialog");
  let uploadedResults = [];

  $("#year").textContent = new Date().getFullYear();

  function token() { return sessionStorage.getItem(tokenKey) || ""; }
  function authHeaders(extra = {}) { return { ...extra, Authorization: `Bearer ${token()}` }; }
  async function api(path, options = {}) {
    const headers = authHeaders(options.headers || {});
    const response = await fetch(path, { ...options, headers });
    const data = await response.json().catch(() => ({}));
    if (response.status === 401) {
      logout();
      throw new Error("登录已失效，请重新登录。");
    }
    if (!response.ok) throw new Error(data.error || `请求失败 (${response.status})`);
    return data;
  }
  function showApp() {
    loginPanel.hidden = true;
    appPanel.hidden = false;
    loadImages().catch(err => setStatus(err.message, true));
  }
  function logout() {
    sessionStorage.removeItem(tokenKey);
    appPanel.hidden = true;
    loginPanel.hidden = false;
    $("#password").value = "";
  }
  function setStatus(message, error = false) {
    status.textContent = message;
    status.className = error ? "status error" : "status";
  }
  function formatBytes(n) {
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / 1024 / 1024).toFixed(2)} MB`;
  }
  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
  }
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); return true; }
    catch {
      const el = document.createElement("textarea"); el.value = text;
      document.body.appendChild(el); el.select(); const ok = document.execCommand("copy"); el.remove(); return ok;
    }
  }
  $("#loginForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const value = $("#password").value;
    if (!value) return;
    sessionStorage.setItem(tokenKey, value);
    try {
      await api("/api/list");
      $("#loginHint").textContent = "登录成功。";
      showApp();
    } catch (err) {
      sessionStorage.removeItem(tokenKey);
      $("#loginHint").textContent = err.message;
    }
  });
  $("#logoutBtn").addEventListener("click", logout);
  $("#refreshBtn").addEventListener("click", () => loadImages().catch(err => setStatus(err.message, true)));
  $("#chooseBtn").addEventListener("click", () => fileInput.click());
  dropzone.addEventListener("click", (e) => { if (e.target !== $("#chooseBtn")) fileInput.click(); });
  dropzone.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fileInput.click(); } });
  ["dragenter","dragover"].forEach(type => dropzone.addEventListener(type, e => { e.preventDefault(); dropzone.classList.add("drag"); }));
  ["dragleave","drop"].forEach(type => dropzone.addEventListener(type, e => { e.preventDefault(); dropzone.classList.remove("drag"); }));
  dropzone.addEventListener("drop", e => uploadFiles([...e.dataTransfer.files]));
  fileInput.addEventListener("change", () => { uploadFiles([...fileInput.files]); fileInput.value = ""; });

  async function uploadFiles(files) {
    if (!files.length) return;
    const accepted = files.filter(f => ["image/png","image/jpeg","image/gif","image/webp"].includes(f.type));
    const rejected = files.length - accepted.length;
    if (!accepted.length) { setStatus("请选择 PNG、JPG、GIF 或 WebP 图片。", true); return; }
    if (rejected) setStatus(`${rejected} 个文件格式不支持，已跳过。`);
    uploadedResults = [];
    $("#progressList").innerHTML = "";
    for (const file of accepted) {
      const row = document.createElement("div");
      row.className = "progress-row";
      row.innerHTML = `<span>${escapeHtml(file.name)}</span><span>上传中…</span>`;
      $("#progressList").appendChild(row);
      try {
        const form = new FormData(); form.append("file", file, file.name);
        const result = await api("/api/upload", { method: "POST", body: form });
        uploadedResults.push(result);
        row.lastElementChild.textContent = "完成";
        row.lastElementChild.className = "ok";
      } catch (err) {
        row.lastElementChild.textContent = err.message;
        row.lastElementChild.className = "status error";
      }
    }
    setStatus(`处理完成：成功 ${uploadedResults.length} 张。`);
    if (uploadedResults.length) {
      await loadImages();
      showResults(uploadedResults);
    }
  }
  function showResults(items) {
    const root = $("#resultItems"); root.innerHTML = "";
    for (const item of items) {
      const markdown = `![${item.name}](${item.url})`;
      const html = `<img src="${item.url}" alt="${item.name}">`;
      const div = document.createElement("div"); div.className = "result-item";
      div.innerHTML = `<strong>${escapeHtml(item.name)}</strong>
        <textarea readonly aria-label="Markdown">${markdown}</textarea>
        <div class="copy-line"><button type="button" data-copy="md">复制 Markdown</button></div>
        <textarea readonly aria-label="HTML">${html}</textarea>
        <div class="copy-line"><button type="button" data-copy="html">复制 HTML</button><button type="button" data-copy="url">复制直链</button></div>`;
      div.querySelector('[data-copy="md"]').addEventListener("click", () => copy(markdown).then(() => setStatus("已复制 Markdown 链接。")));
      div.querySelector('[data-copy="html"]').addEventListener("click", () => copy(html).then(() => setStatus("已复制 HTML 代码。")));
      div.querySelector('[data-copy="url"]').addEventListener("click", () => copy(item.url).then(() => setStatus("已复制图片直链。")));
      root.appendChild(div);
    }
    dialog.showModal();
  }
  $("#copyAllBtn").addEventListener("click", async () => {
    const text = uploadedResults.map(x => `![${x.name}](${x.url})`).join("\n");
    await copy(text); $("#copyAllBtn").textContent = "已复制！";
  });
  async function loadImages() {
    const data = await api("/api/list");
    const items = data.items || [];
    $("#countLabel").textContent = `共 ${items.length} 张图片`;
    if (!items.length) { gallery.innerHTML = '<div class="empty">还没有图片，上传第一张图片吧。</div>'; return; }
    gallery.innerHTML = "";
    for (const item of items) {
      const card = document.createElement("article"); card.className = "image-card";
      const thumb = document.createElement("div"); thumb.className = "thumb";
      const img = document.createElement("img"); img.loading = "lazy"; img.src = item.url; img.alt = item.name;
      thumb.appendChild(img);
      const meta = document.createElement("div"); meta.className = "image-meta";
      meta.innerHTML = `<div class="filename" title="${escapeHtml(item.name)}">${escapeHtml(item.name)}</div><div class="filesize">${formatBytes(item.size || 0)}</div>`;
      const actions = document.createElement("div"); actions.className = "card-actions";
      const copyBtn = document.createElement("button"); copyBtn.className = "btn outline"; copyBtn.textContent = "复制 Markdown";
      copyBtn.addEventListener("click", async () => { await copy(`![${item.name}](${item.url})`); copyBtn.textContent = "已复制"; setTimeout(() => copyBtn.textContent = "复制 Markdown", 1200); });
      const delBtn = document.createElement("button"); delBtn.className = "btn outline"; delBtn.textContent = "删除";
      delBtn.addEventListener("click", async () => {
        if (!confirm(`确定删除 ${item.name} 吗？此操作不可恢复。`)) return;
        try { await api("/api/delete", { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({key:item.key}) }); await loadImages(); }
        catch(err) { alert(err.message); }
      });
      actions.append(copyBtn, delBtn); meta.appendChild(actions); card.append(thumb, meta); gallery.appendChild(card);
    }
  }
  if (token()) showApp();
})();
