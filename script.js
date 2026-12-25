/**
 * VORTEX SEARCH — Core Application Logic
 * Pure Vanilla JavaScript · No frameworks
 */

(() => {
  'use strict';

  // ============================================
  // CONFIGURATION
  // ============================================
  const CONFIG = {
    // Default free search provider (no API key required, CORS-enabled)
    SCAFF_ENDPOINT: 'https://search.scaff.dev/api/search',

    // Brave Search API (production-ready, requires key)
    BRAVE_WEB: 'https://api.search.brave.com/res/v1/web/search',
    BRAVE_IMAGE: 'https://api.search.brave.com/res/v1/images/search',
    BRAVE_VIDEO: 'https://api.search.brave.com/res/v1/videos/search',
    BRAVE_NEWS: 'https://api.search.brave.com/res/v1/news/search',

    // Storage keys
    STORAGE_HISTORY: 'vortex_search_history',
    STORAGE_SETTINGS: 'vortex_settings',
    STORAGE_AI_HISTORY: 'vortex_ai_history',

    MAX_HISTORY: 12,
    DEFAULT_RESULTS: 20,
  };

  // ============================================
  // STATE
  // ============================================
  const state = {
    currentQuery: '',
    currentCategory: 'all',
    isSearching: false,
    settings: {
      theme: 'dark',
      language: 'en',
      animations: true,
      safeSearch: true,
      resultsCount: 20,
      apiProvider: 'scaff', // 'scaff' | 'brave'
      braveApiKey: '',
      aiApiKey: '',
    },
    history: [],
    lastResults: null,
  };

  // ============================================
  // DOM REFERENCES
  // ============================================
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  const els = {
    app: $('#app'),
    vortexBg: $('#vortexBg'),
    particleCanvas: $('#particleCanvas'),
    searchInput: $('#searchInput'),
    searchBtn: $('#searchBtn'),
    voiceBtn: $('#voiceBtn'),
    vortexAiBtn: $('#vortexAiBtn'),
    logoBtn: $('#logoBtn'),
    settingsBtn: $('#settingsBtn'),
    heroSection: $('#heroSection'),
    resultsView: $('#resultsView'),
    suggestionsPanel: $('#suggestionsPanel'),
    suggestionChips: $('#suggestionChips'),
    recentChips: $('#recentChips'),
    clearRecentBtn: $('#clearRecentBtn'),
    resultsQueryText: $('#resultsQueryText'),
    newSearchBtn: $('#newSearchBtn'),
    loadingState: $('#loadingState'),
    errorState: $('#errorState'),
    errorMessage: $('#errorMessage'),
    emptyState: $('#emptyState'),
    retryBtn: $('#retryBtn'),
    resultsAll: $('#resultsAll'),
    resultsImages: $('#resultsImages'),
    resultsVideos: $('#resultsVideos'),
    resultsNews: $('#resultsNews'),
    resultsAi: $('#resultsAi'),
    aiMessages: $('#aiMessages'),
    aiInput: $('#aiInput'),
    aiSendBtn: $('#aiSendBtn'),
    settingsModal: $('#settingsModal'),
    closeSettingsBtn: $('#closeSettingsBtn'),
    saveSettingsBtn: $('#saveSettingsBtn'),
    clearHistoryBtn: $('#clearHistoryBtn'),
    languageSelect: $('#languageSelect'),
    animationsToggle: $('#animationsToggle'),
    safeSearchToggle: $('#safeSearchToggle'),
    resultsCountSelect: $('#resultsCountSelect'),
    apiProviderSelect: $('#apiProviderSelect'),
    braveKeyGroup: $('#braveKeyGroup'),
    braveApiKey: $('#braveApiKey'),
    aiApiKey: $('#aiApiKey'),
    toast: $('#toast'),
  };

  // ============================================
  // UTILITIES
  // ============================================
  function showToast(message, duration = 2800) {
    els.toast.textContent = message;
    els.toast.hidden = false;
    clearTimeout(els.toast._timer);
    els.toast._timer = setTimeout(() => {
      els.toast.hidden = true;
    }, duration);
  }

  function loadSettings() {
    try {
      const raw = localStorage.getItem(CONFIG.STORAGE_SETTINGS);
      if (raw) {
        const parsed = JSON.parse(raw);
        Object.assign(state.settings, parsed);
      }
    } catch (e) {
      console.warn('Failed to load settings', e);
    }
    applySettings();
  }

  function saveSettings() {
    try {
      localStorage.setItem(CONFIG.STORAGE_SETTINGS, JSON.stringify(state.settings));
    } catch (e) {
      console.warn('Failed to save settings', e);
    }
  }

  function applySettings() {
    // Theme
    document.documentElement.setAttribute('data-theme', state.settings.theme);
    $$('.theme-option').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.theme === state.settings.theme);
    });

    // Animations
    document.body.classList.toggle('no-animations', !state.settings.animations);

    // Form values
    els.languageSelect.value = state.settings.language;
    els.animationsToggle.checked = state.settings.animations;
    els.safeSearchToggle.checked = state.settings.safeSearch;
    els.resultsCountSelect.value = String(state.settings.resultsCount);
    els.apiProviderSelect.value = state.settings.apiProvider;
    els.braveApiKey.value = state.settings.braveApiKey || '';
    els.aiApiKey.value = state.settings.aiApiKey || '';
    els.braveKeyGroup.hidden = state.settings.apiProvider !== 'brave';
  }

  function loadHistory() {
    try {
      const raw = localStorage.getItem(CONFIG.STORAGE_HISTORY);
      state.history = raw ? JSON.parse(raw) : [];
    } catch {
      state.history = [];
    }
    renderRecent();
  }

  function saveHistory() {
    try {
      localStorage.setItem(CONFIG.STORAGE_HISTORY, JSON.stringify(state.history));
    } catch (e) {
      console.warn('Failed to save history', e);
    }
  }

  function addToHistory(query) {
    if (!query || !query.trim()) return;
    const q = query.trim();
    state.history = [q, ...state.history.filter((h) => h.toLowerCase() !== q.toLowerCase())].slice(
      0,
      CONFIG.MAX_HISTORY
    );
    saveHistory();
    renderRecent();
  }

  function clearHistory() {
    state.history = [];
    saveHistory();
    renderRecent();
    showToast('Search history cleared');
  }

  // ============================================
  // PARTICLE BACKGROUND
  // ============================================
  function initParticles() {
    const canvas = els.particleCanvas;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let particles = [];
    let animId;

    function resize() {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    }

    function createParticles() {
      const count = Math.min(60, Math.floor((canvas.width * canvas.height) / 18000));
      particles = Array.from({ length: count }, () => ({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        r: Math.random() * 1.8 + 0.4,
        vx: (Math.random() - 0.5) * 0.35,
        vy: (Math.random() - 0.5) * 0.35,
        alpha: Math.random() * 0.5 + 0.15,
      }));
    }

    function draw() {
      if (!state.settings.animations) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        animId = requestAnimationFrame(draw);
        return;
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const isLight = document.documentElement.getAttribute('data-theme') === 'light';
      particles.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0 || p.x > canvas.width) p.vx *= -1;
        if (p.y < 0 || p.y > canvas.height) p.vy *= -1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = isLight
          ? `rgba(99, 102, 241, ${p.alpha * 0.6})`
          : `rgba(0, 212, 255, ${p.alpha})`;
        ctx.fill();
      });
      animId = requestAnimationFrame(draw);
    }

    resize();
    createParticles();
    draw();
    window.addEventListener('resize', () => {
      resize();
      createParticles();
    });
  }

  // ============================================
  // SEARCH ENGINE
  // ============================================
  async function performSearch(query, category = 'all') {
    const q = (query || '').trim();
    if (!q) {
      showToast('Please enter a search query');
      return;
    }

    state.currentQuery = q;
    state.currentCategory = category;
    state.isSearching = true;

    // UI transitions
    els.heroSection.hidden = true;
    els.resultsView.hidden = false;
    els.resultsQueryText.textContent = q;
    hideAllResultPanels();
    els.loadingState.hidden = false;
    els.errorState.hidden = true;
    els.emptyState.hidden = true;

    // Update tabs
    $$('.tab').forEach((t) => {
      const active = t.dataset.category === category;
      t.classList.toggle('active', active);
      t.setAttribute('aria-selected', active);
    });

    addToHistory(q);

    try {
      let data;
      if (state.settings.apiProvider === 'brave' && state.settings.braveApiKey) {
        data = await searchBrave(q, category);
      } else {
        data = await searchScaff(q);
      }

      state.lastResults = data;
      state.isSearching = false;
      els.loadingState.hidden = true;

      if (!data || !data.results || data.results.length === 0) {
        els.emptyState.hidden = false;
        return;
      }

      renderResults(data, category);
      // Also pre-render suggestions if available
      if (data.suggestions && data.suggestions.length) {
        renderSuggestions(data.suggestions);
      }
    } catch (err) {
      console.error('Search error:', err);
      state.isSearching = false;
      els.loadingState.hidden = true;
      els.errorState.hidden = false;
      els.errorMessage.textContent = err.message || 'Search failed. Please try again.';
    }
  }

  async function searchScaff(query) {
    const count = state.settings.resultsCount || 20;
    const url = `${CONFIG.SCAFF_ENDPOINT}?q=${encodeURIComponent(query)}&limit=${count}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Search service returned ${res.status}`);
    const json = await res.json();
    return {
      results: (json.results || []).map((r) => ({
        title: r.title || 'Untitled',
        url: r.url || '#',
        description: r.snippet || r.description || '',
        source: 'web',
      })),
      suggestions: json.suggestions || [],
      provider: 'Scaff Search',
    };
  }

  async function searchBrave(query, category) {
    const key = state.settings.braveApiKey;
    if (!key) throw new Error('Brave API key is missing. Add it in Settings.');

    let endpoint = CONFIG.BRAVE_WEB;
    if (category === 'images') endpoint = CONFIG.BRAVE_IMAGE;
    else if (category === 'videos') endpoint = CONFIG.BRAVE_VIDEO;
    else if (category === 'news') endpoint = CONFIG.BRAVE_NEWS;

    const params = new URLSearchParams({
      q: query,
      count: String(state.settings.resultsCount || 20),
      search_lang: state.settings.language || 'en',
      safesearch: state.settings.safeSearch ? 'strict' : 'off',
    });

    const res = await fetch(`${endpoint}?${params}`, {
      headers: {
        Accept: 'application/json',
        'X-Subscription-Token': key,
      },
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Brave API error ${res.status}: ${text.slice(0, 120)}`);
    }

    const json = await res.json();
    // Normalize different Brave response shapes
    let items = [];
    if (json.web && json.web.results) items = json.web.results;
    else if (json.results) items = json.results;
    else if (Array.isArray(json)) items = json;

    return {
      results: items.map((r) => ({
        title: r.title || r.name || 'Untitled',
        url: r.url || r.link || '#',
        description: r.description || r.snippet || r.meta_url?.hostname || '',
        thumbnail: r.thumbnail?.src || r.properties?.url || null,
        source: category,
        age: r.age || r.page_age || null,
      })),
      suggestions: [],
      provider: 'Brave Search',
    };
  }

  // ============================================
  // RENDERERS
  // ============================================
  function hideAllResultPanels() {
    els.resultsAll.hidden = true;
    els.resultsImages.hidden = true;
    els.resultsVideos.hidden = true;
    els.resultsNews.hidden = true;
    els.resultsAi.hidden = true;
  }

  function renderResults(data, category) {
    hideAllResultPanels();
    const results = data.results || [];

    if (category === 'ai') {
      els.resultsAi.hidden = false;
      // AI panel is interactive; do not auto-fill from web results
      return;
    }

    if (category === 'images') {
      els.resultsImages.hidden = false;
      renderImageResults(results, els.resultsImages);
      return;
    }

    if (category === 'videos') {
      els.resultsVideos.hidden = false;
      renderVideoResults(results, els.resultsVideos);
      return;
    }

    if (category === 'news') {
      els.resultsNews.hidden = false;
      renderNewsResults(results, els.resultsNews);
      return;
    }

    // Default: All / Web
    els.resultsAll.hidden = false;
    renderWebResults(results, els.resultsAll);
  }

  function renderWebResults(results, container) {
    container.innerHTML = '';
    results.forEach((r, i) => {
      const card = document.createElement('article');
      card.className = 'result-card';
      card.style.animationDelay = `${i * 0.04}s`;
      card.innerHTML = `
        <a href="${escapeAttr(r.url)}" target="_blank" rel="noopener noreferrer">
          <h3 class="result-title">${escapeHtml(r.title)}</h3>
          <div class="result-url">${escapeHtml(truncateUrl(r.url))}</div>
          <p class="result-snippet">${escapeHtml(r.description)}</p>
        </a>
      `;
      container.appendChild(card);
    });
  }

  function renderImageResults(results, container) {
    // When using free provider we only have web results — show as list with note
    // When Brave images are available they may contain thumbnails
    container.innerHTML = '';
    const hasThumbs = results.some((r) => r.thumbnail);

    if (hasThumbs) {
      const grid = document.createElement('div');
      grid.className = 'image-grid';
      results.forEach((r) => {
        const card = document.createElement('a');
        card.className = 'image-card';
        card.href = r.url;
        card.target = '_blank';
        card.rel = 'noopener noreferrer';
        card.innerHTML = `
          <img src="${escapeAttr(r.thumbnail)}" alt="${escapeAttr(r.title)}" loading="lazy" />
          <div class="img-caption">${escapeHtml(r.title)}</div>
        `;
        grid.appendChild(card);
      });
      container.appendChild(grid);
    } else {
      // Fallback: treat as web results + notice
      const notice = document.createElement('p');
      notice.className = 'result-snippet';
      notice.style.marginBottom = '1rem';
      notice.textContent =
        'Image-specific results require Brave Search API (or another image provider). Showing related web results instead.';
      container.appendChild(notice);
      renderWebResults(results, container);
    }
  }

  function renderVideoResults(results, container) {
    container.innerHTML = '';
    const notice = document.createElement('p');
    notice.className = 'result-snippet';
    notice.style.marginBottom = '1rem';
    notice.textContent =
      'Dedicated video search is available with Brave Search API. Showing related web results.';
    container.appendChild(notice);

    results.forEach((r, i) => {
      const card = document.createElement('article');
      card.className = 'result-card video-card';
      card.style.animationDelay = `${i * 0.04}s`;
      card.innerHTML = `
        <div class="video-thumb">▶</div>
        <div>
          <a href="${escapeAttr(r.url)}" target="_blank" rel="noopener noreferrer">
            <h3 class="result-title">${escapeHtml(r.title)}</h3>
            <div class="result-url">${escapeHtml(truncateUrl(r.url))}</div>
            <p class="result-snippet">${escapeHtml(r.description)}</p>
          </a>
        </div>
      `;
      container.appendChild(card);
    });
  }

  function renderNewsResults(results, container) {
    container.innerHTML = '';
    results.forEach((r, i) => {
      const card = document.createElement('article');
      card.className = 'result-card';
      card.style.animationDelay = `${i * 0.04}s`;
      card.innerHTML = `
        <a href="${escapeAttr(r.url)}" target="_blank" rel="noopener noreferrer">
          <h3 class="result-title">${escapeHtml(r.title)}</h3>
          <div class="result-url">${escapeHtml(truncateUrl(r.url))}</div>
          <p class="result-snippet">${escapeHtml(r.description)}</p>
          ${r.age ? `<div class="news-meta">${escapeHtml(r.age)}</div>` : ''}
        </a>
      `;
      container.appendChild(card);
    });
  }

  function renderRecent() {
    els.recentChips.innerHTML = '';
    if (!state.history.length) {
      els.recentChips.innerHTML = '<span class="chip" style="cursor:default;opacity:0.5">No recent searches</span>';
      return;
    }
    state.history.forEach((q) => {
      const chip = document.createElement('button');
      chip.className = 'chip';
      chip.textContent = q;
      chip.addEventListener('click', () => {
        els.searchInput.value = q;
        performSearch(q, state.currentCategory || 'all');
      });
      els.recentChips.appendChild(chip);
    });
  }

  function renderSuggestions(list) {
    const section = $('#suggestionsSection');
    if (!section) return;
    if (!list || !list.length) {
      section.hidden = true;
      return;
    }
    section.hidden = false;
    els.suggestionChips.innerHTML = '';
    list.slice(0, 8).forEach((s) => {
      const chip = document.createElement('button');
      chip.className = 'chip';
      chip.textContent = s;
      chip.addEventListener('click', () => {
        els.searchInput.value = s;
        performSearch(s, 'all');
      });
      els.suggestionChips.appendChild(chip);
    });
  }

  // ============================================
  // VOICE SEARCH (Web Speech API)
  // ============================================
  let recognition = null;

  function initVoice() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      els.voiceBtn.title = 'Voice search not supported in this browser';
      els.voiceBtn.addEventListener('click', () => {
        showToast('Voice recognition is not supported in this browser');
      });
      return;
    }

    recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = state.settings.language === 'en' ? 'en-US' : state.settings.language;

    recognition.onstart = () => {
      els.voiceBtn.classList.add('listening');
      showToast('Listening…');
    };

    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      els.searchInput.value = transcript;
      performSearch(transcript, state.currentCategory || 'all');
    };

    recognition.onerror = (event) => {
      els.voiceBtn.classList.remove('listening');
      if (event.error !== 'aborted') {
        showToast('Voice error: ' + event.error);
      }
    };

    recognition.onend = () => {
      els.voiceBtn.classList.remove('listening');
    };

    els.voiceBtn.addEventListener('click', () => {
      try {
        recognition.lang = mapLang(state.settings.language);
        recognition.start();
      } catch (e) {
        showToast('Could not start voice recognition');
      }
    });
  }

  function mapLang(code) {
    const map = {
      en: 'en-US',
      es: 'es-ES',
      fr: 'fr-FR',
      de: 'de-DE',
      hi: 'hi-IN',
      ja: 'ja-JP',
    };
    return map[code] || 'en-US';
  }

  // ============================================
  // VORTEX AI (scaffolded for real API)
  // ============================================
  function openAiPanel(query) {
    state.currentCategory = 'ai';
    els.heroSection.hidden = true;
    els.resultsView.hidden = false;
    hideAllResultPanels();
    els.resultsAi.hidden = false;
    els.loadingState.hidden = true;
    els.errorState.hidden = true;
    els.emptyState.hidden = true;
    els.resultsQueryText.textContent = query || 'Vortex AI';

    $$('.tab').forEach((t) => {
      const active = t.dataset.category === 'ai';
      t.classList.toggle('active', active);
      t.setAttribute('aria-selected', active);
    });

    if (query) {
      els.aiInput.value = query;
      sendAiMessage(query);
    }
  }

  async function sendAiMessage(text) {
    const msg = (text || els.aiInput.value || '').trim();
    if (!msg) return;

    appendAiMessage('user', msg);
    els.aiInput.value = '';

    // Loading indicator
    const loadingId = 'ai-loading-' + Date.now();
    const loadingEl = document.createElement('div');
    loadingEl.className = 'ai-msg assistant';
    loadingEl.id = loadingId;
    loadingEl.innerHTML = '<em>Vortex AI is thinking…</em>';
    els.aiMessages.appendChild(loadingEl);
    els.aiMessages.scrollTop = els.aiMessages.scrollHeight;

    const apiKey = state.settings.aiApiKey;

    if (!apiKey) {
      // Demo / scaffolding response — clearly not a live AI
      setTimeout(() => {
        loadingEl.remove();
        appendAiMessage(
          'assistant',
          `This is a demo response. Vortex AI is ready for a real language-model API.\n\n` +
            `To enable live answers:\n` +
            `1. Open Settings\n` +
            `2. Paste an OpenAI-compatible API key\n` +
            `3. Save Settings\n\n` +
            `Your question was: “${msg}”\n\n` +
            `Once configured, this panel will stream real answers with source links.`
        );
      }, 900);
      return;
    }

    // Real API call (OpenAI-compatible)
    try {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: [
            {
              role: 'system',
              content:
                'You are Vortex AI, a helpful search assistant. Provide concise, accurate answers. When possible mention sources.',
            },
            { role: 'user', content: msg },
          ],
          temperature: 0.7,
          max_tokens: 800,
        }),
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`AI API ${res.status}: ${errText.slice(0, 150)}`);
      }

      const json = await res.json();
      const answer = json.choices?.[0]?.message?.content || 'No response generated.';
      loadingEl.remove();
      appendAiMessage('assistant', answer);
    } catch (err) {
      loadingEl.remove();
      appendAiMessage(
        'assistant',
        `Unable to reach the AI service.\n\n${err.message}\n\nCheck your API key and network, or switch to demo mode by clearing the key.`
      );
    }
  }

  function appendAiMessage(role, text) {
    const el = document.createElement('div');
    el.className = `ai-msg ${role}`;
    el.textContent = text;
    els.aiMessages.appendChild(el);
    els.aiMessages.scrollTop = els.aiMessages.scrollHeight;
  }

  // ============================================
  // CATEGORY TABS
  // ============================================
  function switchCategory(category) {
    state.currentCategory = category;
    $$('.tab').forEach((t) => {
      const active = t.dataset.category === category;
      t.classList.toggle('active', active);
      t.setAttribute('aria-selected', active);
    });

    if (category === 'ai') {
      openAiPanel(state.currentQuery);
      return;
    }

    if (state.currentQuery) {
      performSearch(state.currentQuery, category);
    } else {
      hideAllResultPanels();
      if (category === 'all') els.resultsAll.hidden = false;
      else if (category === 'images') els.resultsImages.hidden = false;
      else if (category === 'videos') els.resultsVideos.hidden = false;
      else if (category === 'news') els.resultsNews.hidden = false;
    }
  }

  // ============================================
  // NAVIGATION / HOME
  // ============================================
  function goHome() {
    state.currentQuery = '';
    state.currentCategory = 'all';
    els.resultsView.hidden = true;
    els.heroSection.hidden = false;
    els.searchInput.value = '';
    els.searchInput.focus();
    renderRecent();
  }

  // ============================================
  // SETTINGS MODAL
  // ============================================
  function openSettings() {
    applySettings(); // refresh form
    els.settingsModal.hidden = false;
  }

  function closeSettings() {
    els.settingsModal.hidden = true;
  }

  function handleSaveSettings() {
    state.settings.theme = document.querySelector('.theme-option.active')?.dataset.theme || 'dark';
    state.settings.language = els.languageSelect.value;
    state.settings.animations = els.animationsToggle.checked;
    state.settings.safeSearch = els.safeSearchToggle.checked;
    state.settings.resultsCount = parseInt(els.resultsCountSelect.value, 10) || 20;
    state.settings.apiProvider = els.apiProviderSelect.value;
    state.settings.braveApiKey = els.braveApiKey.value.trim();
    state.settings.aiApiKey = els.aiApiKey.value.trim();

    saveSettings();
    applySettings();
    closeSettings();
    showToast('Settings saved');
  }

  // ============================================
  // HELPERS
  // ============================================
  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function escapeAttr(str) {
    return escapeHtml(str).replace(/'/g, '&#39;');
  }

  function truncateUrl(url) {
    try {
      const u = new URL(url);
      return u.hostname + (u.pathname.length > 40 ? u.pathname.slice(0, 37) + '…' : u.pathname);
    } catch {
      return url.slice(0, 60);
    }
  }

  // ============================================
  // EVENT BINDINGS
  // ============================================
  function bindEvents() {
    // Search
    els.searchBtn.addEventListener('click', () => performSearch(els.searchInput.value, 'all'));
    els.searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        performSearch(els.searchInput.value, state.currentCategory === 'ai' ? 'all' : state.currentCategory);
      }
    });

    // Vortex AI button
    els.vortexAiBtn.addEventListener('click', () => {
      const q = els.searchInput.value.trim();
      openAiPanel(q || '');
    });

    // Logo / Home
    els.logoBtn.addEventListener('click', goHome);
    els.newSearchBtn.addEventListener('click', goHome);

    // Categories
    $$('.tab').forEach((tab) => {
      tab.addEventListener('click', () => switchCategory(tab.dataset.category));
    });

    // Retry
    els.retryBtn.addEventListener('click', () => {
      if (state.currentQuery) performSearch(state.currentQuery, state.currentCategory);
    });

    // Recent clear
    els.clearRecentBtn.addEventListener('click', clearHistory);

    // Settings
    els.settingsBtn.addEventListener('click', openSettings);
    els.closeSettingsBtn.addEventListener('click', closeSettings);
    els.settingsModal.addEventListener('click', (e) => {
      if (e.target === els.settingsModal) closeSettings();
    });
    els.saveSettingsBtn.addEventListener('click', handleSaveSettings);
    els.clearHistoryBtn.addEventListener('click', () => {
      clearHistory();
    });

    // Theme buttons
    $$('.theme-option').forEach((btn) => {
      btn.addEventListener('click', () => {
        $$('.theme-option').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
      });
    });

    // API provider toggle
    els.apiProviderSelect.addEventListener('change', () => {
      els.braveKeyGroup.hidden = els.apiProviderSelect.value !== 'brave';
    });

    // AI send
    els.aiSendBtn.addEventListener('click', () => sendAiMessage());
    els.aiInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendAiMessage();
      }
    });

    // Keyboard escape for modal
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !els.settingsModal.hidden) closeSettings();
    });
  }

  // ============================================
  // INIT
  // ============================================
  function init() {
    loadSettings();
    loadHistory();
    bindEvents();
    initVoice();
    initParticles();
    els.searchInput.focus();
    console.info('%c VORTEX SEARCH ready ', 'background:#0a0a1a;color:#00d4ff;padding:4px 8px;border-radius:4px');
  }

  // Start
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
