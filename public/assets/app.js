import { escapeHtml, normalizeText, buildSearchText, getFilteredScripts, validateScriptEntry, highlightCode } from "./search.js";
import { readStoredString, readStoredStringSet, writeStoredJson, writeStoredString } from "./storage.js";

const THEMES = ["system", "light", "dark"];

const state = {
  scripts: [],
  query: "",
  selectedTags: new Set(),
  language: "all",
  dependency: "all",
  favoritesOnly: false,
  favorites: readStoredStringSet("favorites"),
  sort: "updated-desc",
  theme: readStoredString("theme", "system", THEMES),
  codeCache: new Map(),
  debounceTimer: null,
  currentPage: 1,
  pageSize: 12
};

// ─── URL sync ─────────────────────────────────────────────────

function readStateFromURL() {
  const params = new URLSearchParams(location.search);
  const q = params.get("q");
  if (q !== null) state.query = q;

  const tags = params.get("tags");
  if (tags) tags.split(",").filter(Boolean).forEach((t) => state.selectedTags.add(t));

  const lang = params.get("lang");
  if (lang) state.language = lang;

  const dep = params.get("dep");
  if (dep === "stdlib") state.dependency = "stdlib";

  const fav = params.get("fav");
  if (fav === "1") state.favoritesOnly = true;

  const sort = params.get("sort");
  if (sort && ["updated-desc", "name-asc", "language-asc"].includes(sort)) state.sort = sort;

  const page = params.get("page");
  if (page && !isNaN(+page) && +page > 0) state.currentPage = +page;
}

function writeStateToURL(opts = {}) {
  const params = new URLSearchParams();

  if (state.query) params.set("q", state.query);
  if (state.selectedTags.size > 0) params.set("tags", [...state.selectedTags].join(","));
  if (state.language !== "all") params.set("lang", state.language);
  if (state.dependency === "stdlib") params.set("dep", "stdlib");
  if (state.favoritesOnly) params.set("fav", "1");
  if (state.sort !== "updated-desc") params.set("sort", state.sort);
  if (state.currentPage > 1) params.set("page", String(state.currentPage));

  const qs = params.toString();
  const url = qs ? `${location.pathname}?${qs}` : location.pathname;
  if (opts.replace !== false) {
    history.replaceState(null, "", url);
  } else {
    history.pushState(null, "", url);
  }
}

function syncURLToDOM() {
  const searchInput = document.querySelector("#searchInput");
  if (searchInput.value !== state.query) searchInput.value = state.query;

  const langSelect = document.querySelector("#languageFilter");
  if (langSelect.value !== state.language) langSelect.value = state.language;

  const sortSelect = document.querySelector("#sortSelect");
  if (sortSelect.value !== state.sort) sortSelect.value = state.sort;

  const depSelect = document.querySelector("#dependencyFilter");
  if (depSelect.value !== state.dependency) depSelect.value = state.dependency;

  const favBtn = document.querySelector("#favoritesFilter");
  favBtn.classList.toggle("is-active", state.favoritesOnly);
  favBtn.setAttribute("aria-pressed", String(state.favoritesOnly));
}

// ─── Theme ────────────────────────────────────────────────────

function applyTheme(theme) {
  const safeTheme = THEMES.includes(theme) ? theme : "system";
  document.documentElement.dataset.theme = safeTheme;
  writeStoredString("theme", safeTheme);
}

function bindThemeControls() {
  const themeSelect = document.querySelector("#themeSelect");
  themeSelect.value = state.theme;
  applyTheme(state.theme);

  themeSelect.addEventListener("change", (event) => {
    state.theme = event.target.value;
    applyTheme(state.theme);
  });

  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
    if (state.theme === "system") {
      applyTheme("system");
    }
  });
}

// ─── Data loading ─────────────────────────────────────────────

async function loadIndex() {
  const response = await fetch("/scripts/index.json", { cache: "no-cache" });
  if (!response.ok) {
    throw new Error(`index.json 加载失败：${response.status}`);
  }

  const data = await response.json();
  if (!Array.isArray(data.scripts)) {
    throw new Error("index.json 格式错误：scripts 必须是数组");
  }

  const errors = [];
  const validScripts = [];
  data.scripts.forEach((script, i) => {
    const entryErrors = validateScriptEntry(script, i);
    errors.push(...entryErrors);
    if (entryErrors.length === 0) validScripts.push(script);
  });

  if (errors.length > 0) {
    console.warn("index.json 数据校验发现问题:", errors);
  }

  if (data.scripts.length > 0 && validScripts.length === 0) {
    throw new Error("index.json 中没有有效的脚本条目");
  }
  state.scripts = validScripts;
}

// ─── Filtering & rendering ────────────────────────────────────

function getFiltered() {
  return getFilteredScripts(state.scripts, {
    query: state.query,
    selectedTags: state.selectedTags,
    language: state.language,
    dependency: state.dependency,
    favoritesOnly: state.favoritesOnly,
    favorites: state.favorites,
    sort: state.sort,
  });
}

function renderTagCloud() {
  const tagCloud = document.querySelector("#tagCloud");
  const tags = [...new Set(state.scripts.flatMap((s) => s.tags || []))].sort((a, b) =>
    a.localeCompare(b, "zh-Hans-CN")
  );

  tagCloud.innerHTML = tags
    .map((tag) => {
      const active = state.selectedTags.has(tag);
      return `
      <button
        class="tag-filter ${active ? "is-active" : ""}"
        type="button"
        data-tag="${escapeHtml(tag)}"
        aria-pressed="${active}"
      >
        #${escapeHtml(tag)}
      </button>
    `;
    })
    .join("");

  tagCloud.querySelectorAll("[data-tag]").forEach((button) => {
    button.addEventListener("click", (event) => {
      toggleTag(event.currentTarget.dataset.tag);
    });
  });
}

function refreshAndRender() {
  state.currentPage = 1;
  writeStateToURL();
  renderScripts();
}

function toggleTag(tag) {
  if (state.selectedTags.has(tag)) {
    state.selectedTags.delete(tag);
  } else {
    state.selectedTags.add(tag);
  }

  renderTagCloud();
  refreshAndRender();
}

function bindToolbarControls() {
  const searchInput = document.querySelector("#searchInput");
  searchInput.addEventListener("input", (event) => {
    clearTimeout(state.debounceTimer);
    state.debounceTimer = setTimeout(() => {
      state.query = searchInput.value;
      refreshAndRender();
    }, 300);
  });

  document.querySelector("#languageFilter").addEventListener("change", (event) => {
    state.language = event.target.value;
    refreshAndRender();
  });

  document.querySelector("#sortSelect").addEventListener("change", (event) => {
    state.sort = event.target.value;
    refreshAndRender();
  });

  document.querySelector("#dependencyFilter").addEventListener("change", (event) => {
    state.dependency = event.target.value;
    refreshAndRender();
  });
}

function populateLanguageFilter() {
  const select = document.querySelector("#languageFilter");
  const languages = [...new Set(state.scripts.map((s) => s.language).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b));

  for (const language of languages) {
    const option = document.createElement("option");
    option.value = language;
    option.textContent = language;
    select.appendChild(option);
  }
}

function renderScripts() {
  const grid = document.querySelector("#scriptGrid");
  const empty = document.querySelector("#emptyState");
  const pagination = document.querySelector("#pagination");
  const allScripts = getFiltered();
  const totalPages = Math.ceil(allScripts.length / state.pageSize) || 1;

  if (state.currentPage > totalPages) {
    state.currentPage = totalPages;
  }

  const start = (state.currentPage - 1) * state.pageSize;
  const scripts = allScripts.slice(start, start + state.pageSize);

  grid.innerHTML = "";
  empty.hidden = allScripts.length > 0;

  if (allScripts.length === 0) {
    pagination.hidden = true;
    return;
  }

  pagination.hidden = totalPages <= 1;

  const fragment = document.createDocumentFragment();

  for (const script of scripts) {
    fragment.appendChild(createScriptCard(script));
  }

  grid.appendChild(fragment);
  renderPagination(totalPages, allScripts.length);
}

function renderPagination(totalPages, totalScripts) {
  const pagination = document.querySelector("#pagination");

  let html = `<span class="pagination__info">${totalScripts} 个脚本 / ${totalPages} 页</span>`;

  html += `<button class="page-button" type="button" data-page="prev" ${state.currentPage <= 1 ? "disabled" : ""} aria-label="上一页">‹</button>`;

  for (let i = 1; i <= totalPages; i++) {
    const active = i === state.currentPage ? "is-active" : "";
    html += `<button class="page-button ${active}" type="button" data-page="${i}" aria-label="第 ${i} 页">${i}</button>`;
  }

  html += `<button class="page-button" type="button" data-page="next" ${state.currentPage >= totalPages ? "disabled" : ""} aria-label="下一页">›</button>`;

  pagination.innerHTML = html;

  pagination.querySelectorAll("[data-page]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const page = btn.dataset.page;
      if (page === "prev") {
        state.currentPage = Math.max(1, state.currentPage - 1);
      } else if (page === "next") {
        state.currentPage = Math.min(totalPages, state.currentPage + 1);
      } else {
        state.currentPage = parseInt(page, 10);
      }
      writeStateToURL();
      renderScripts();
      document.querySelector("#scriptGrid").scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });
}

function toggleFavorite(id) {
  if (state.favorites.has(id)) {
    state.favorites.delete(id);
  } else {
    state.favorites.add(id);
  }
  writeStoredJson("favorites", [...state.favorites]);
  writeStateToURL();
  renderScripts();
}

function bindFavoritesControl() {
  const btn = document.querySelector("#favoritesFilter");
  btn.addEventListener("click", () => {
    state.favoritesOnly = !state.favoritesOnly;
    btn.setAttribute("aria-pressed", String(state.favoritesOnly));
    btn.classList.toggle("is-active", state.favoritesOnly);
    refreshAndRender();
  });
}

function renderDepsBadge(script) {
  if (!script.requires || script.requires.length === 0) {
    return `<span class="dep-badge dep-badge--stdlib">标准库</span>`;
  }
  return `<span class="dep-badge dep-badge--external" title="需要: ${escapeHtml(script.requires.join(", "))}">${script.requires.length} 个依赖</span>`;
}

function createScriptCard(script) {
  const article = document.createElement("article");
  article.className = "script-card";
  article.dataset.scriptId = script.id;
  article.tabIndex = 0;
  article.setAttribute("role", "region");
  article.setAttribute("aria-label", script.name);

  const tagsHtml = (script.tags || [])
    .map((tag) => `<button class="tag" type="button" data-tag="${escapeHtml(tag)}">#${escapeHtml(tag)}</button>`)
    .join("");

  article.innerHTML = `
    <div class="script-card__top">
      <div>
        <p class="script-card__language">${escapeHtml(script.language || "unknown")}</p>
        <h2>${escapeHtml(script.name)}</h2>
        <p class="script-card__summary">${escapeHtml(script.description?.summary || "")}</p>
      </div>
      <button class="icon-button js-toggle-card" type="button" aria-expanded="false">展开</button>
      <button class="fav-button js-fav-toggle" type="button" aria-label="收藏脚本" data-id="${escapeHtml(script.id)}">
        ${state.favorites.has(script.id) ? "★" : "☆"}
      </button>
    </div>

    <div class="script-card__meta">
      ${renderDepsBadge(script)}
      <span>更新：${escapeHtml(script.updatedAt || "unknown")}</span>
    </div>

    <div class="script-card__tags">
      ${tagsHtml}
    </div>

    <div class="script-card__body" hidden>
      ${renderDescription(script)}
      ${renderFiles(script)}
    </div>
  `;

  article.querySelector(".js-toggle-card").addEventListener("click", () => {
    const body = article.querySelector(".script-card__body");
    const button = article.querySelector(".js-toggle-card");
    const expanded = body.hidden;

    body.hidden = !expanded;
    button.setAttribute("aria-expanded", String(expanded));
    button.textContent = expanded ? "收起" : "展开";
  });

  article.querySelector(".js-fav-toggle").addEventListener("click", (event) => {
    event.stopPropagation();
    toggleFavorite(script.id);
  });

  article.querySelectorAll("[data-tag]").forEach((button) => {
    button.addEventListener("click", (event) => {
      toggleTag(event.currentTarget.dataset.tag);
    });
  });

  article.querySelectorAll(".js-load-code").forEach((button) => {
    button.addEventListener("click", () => {
      const filePath = button.dataset.path;
      const targetId = button.dataset.target;
      const downloadName = button.dataset.downloadName;
      loadAndRenderCode(filePath, targetId, button, script.language, downloadName);
    });
  });

  return article;
}

function renderDescription(script) {
  const desc = script.description || {};

  return `
    <div class="description-stack">
      ${renderListSection("能干什么", desc.whatItDoes)}
      ${renderParams(desc.params)}
      ${renderListSection("示例命令", desc.usage, "code")}
      ${renderListSection("注意事项", desc.notes)}
    </div>
  `;
}

function renderListSection(title, items, mode = "text") {
  if (!Array.isArray(items) || items.length === 0) return "";

  const content = items
    .map((item) => {
      if (mode === "code") {
        return `<li><code>${escapeHtml(item)}</code></li>`;
      }
      return `<li>${escapeHtml(item)}</li>`;
    })
    .join("");

  return `
    <section class="detail-section">
      <h3>${escapeHtml(title)}</h3>
      <ul>${content}</ul>
    </section>
  `;
}

function renderParams(params) {
  if (!Array.isArray(params) || params.length === 0) return "";

  const rows = params
    .map(
      (param) => `
    <tr>
      <td><code>${escapeHtml(param.name)}</code></td>
      <td>${param.required ? "必填" : "可选"}</td>
      <td>${escapeHtml(param.desc || "")}</td>
    </tr>
  `
    )
    .join("");

  return `
    <section class="detail-section">
      <h3>参数用法</h3>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>参数</th>
              <th>是否必填</th>
              <th>说明</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </section>
  `;
}

function renderFiles(script) {
  if (!Array.isArray(script.files) || script.files.length === 0) return "";

  return script.files
    .map((file, index) => {
      const targetId = `code-${script.id}-${index}`;

      return `
      <section class="file-section">
        <div class="file-section__header">
          <h3>${escapeHtml(file.label || file.path)}</h3>
          <button
            class="button button--soft js-load-code"
            type="button"
            data-path="${escapeHtml(file.path)}"
            data-target="${escapeHtml(targetId)}"
            data-download-name="${escapeHtml(file.downloadName || file.path.split("/").pop())}"
          >
            查看代码
          </button>
        </div>

        <div id="${escapeHtml(targetId)}" class="code-slot" hidden></div>
      </section>
    `;
    })
    .join("");
}

async function loadAndRenderCode(filePath, targetId, button, language, downloadName) {
  const target = document.getElementById(targetId);
  target.hidden = false;
  target.innerHTML = `<p class="loading">正在加载代码...</p>`;

  try {
    const code = await fetchCode(filePath);
    target.innerHTML = createCodePanelHtml(filePath, code, language, downloadName);

    const copyButton = target.querySelector(".js-copy-code");
    copyButton.addEventListener("click", async () => {
      await navigator.clipboard.writeText(code);
      copyButton.textContent = "已复制";
      setTimeout(() => {
        copyButton.textContent = "复制";
      }, 1200);
    });

    button.textContent = "刷新代码";
  } catch (error) {
    target.innerHTML = `<p class="error">代码加载失败：${escapeHtml(error.message)}</p>`;
  }
}

async function fetchCode(filePath) {
  if (state.codeCache.has(filePath)) {
    return state.codeCache.get(filePath);
  }

  const response = await fetch(`/${filePath}`, { cache: "no-cache" });
  if (!response.ok) {
    throw new Error(`${filePath} 返回 ${response.status}`);
  }

  const text = await response.text();
  state.codeCache.set(filePath, text);
  return text;
}

function createCodePanelHtml(filePath, code, language, downloadName) {
  const fileName = filePath.split("/").pop() || "script.txt";
  const lang = language || "unknown";
  const highlighted = highlightCode(code, lang);

  return `
    <div class="code-panel">
      <div class="code-actions">
        <span class="code-lang-label">${escapeHtml(lang)}</span>
        <button class="mini-button js-copy-code" type="button" aria-label="复制代码">复制</button>
        <a class="mini-button" href="/${escapeHtml(filePath)}" download="${escapeHtml(downloadName || fileName)}" aria-label="下载源码">下载</a>
      </div>
      <pre><code class="hl-${escapeHtml(lang)}">${highlighted}</code></pre>
    </div>
  `;
}

// ─── Keyboard navigation ──────────────────────────────────────

function bindKeyboardNav() {
  const searchInput = document.querySelector("#searchInput");

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      clearTimeout(state.debounceTimer);
      state.debounceTimer = null;
      searchInput.value = "";
      state.query = "";
      state.selectedTags.clear();
      state.language = "all";
      state.dependency = "all";
      state.favoritesOnly = false;
      document.querySelector("#languageFilter").value = "all";
      document.querySelector("#dependencyFilter").value = "all";
      const favBtn = document.querySelector("#favoritesFilter");
      favBtn.classList.remove("is-active");
      favBtn.setAttribute("aria-pressed", "false");
      renderTagCloud();
      refreshAndRender();
      return;
    }

    if (event.target.closest("input, select, textarea")) return;

    if (event.key === "/" || (event.key === "k" && (event.ctrlKey || event.metaKey))) {
      event.preventDefault();
      searchInput.focus();
      searchInput.select();
      return;
    }

    const cards = [...document.querySelectorAll(".script-card")];
    if (cards.length === 0) return;

    const focusedIndex = cards.indexOf(document.activeElement);

    if (event.key === "j" || event.key === "ArrowDown") {
      event.preventDefault();
      const next = focusedIndex < cards.length - 1 ? focusedIndex + 1 : 0;
      cards[next].focus();
      return;
    }

    if (event.key === "k" || event.key === "ArrowUp") {
      event.preventDefault();
      const prev = focusedIndex > 0 ? focusedIndex - 1 : cards.length - 1;
      cards[prev].focus();
      return;
    }

    if (event.key === "Enter" && focusedIndex >= 0) {
      event.preventDefault();
      cards[focusedIndex].querySelector(".js-toggle-card").click();
      return;
    }
  });
}

// ─── Init ─────────────────────────────────────────────────────

async function init() {
  readStateFromURL();
  bindThemeControls();
  bindToolbarControls();
  bindFavoritesControl();
  bindKeyboardNav();

  try {
    await loadIndex();
    populateLanguageFilter();
    syncURLToDOM();
    renderTagCloud();
    writeStateToURL();
    renderScripts();
  } catch (error) {
    document.querySelector("#scriptGrid").innerHTML = `
      <article class="script-card script-card--error">
        <h2>加载失败</h2>
        <p>${escapeHtml(error.message)}</p>
      </article>
    `;
  }
}

document.addEventListener("DOMContentLoaded", init);

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("/sw.js").catch(() => {});
}
