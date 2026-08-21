// DSA Mentor In-Page Content Script
(function () {
  if (document.getElementById('dsa-mentor-root')) return;

  const API_ENDPOINT = 'http://localhost:5059/nijex/chat';
  let isDrawerOpen = false;
  let isAnalyzing = false;
  let currentSessionId = null;
  let selectedLanguage = 'C++';
  let messages = [];

  // Create UI Root
  const root = document.createElement('div');
  root.id = 'dsa-mentor-root';
  root.innerHTML = `
    <!-- Floating Trigger Pill on page -->
    <div id="dsa-pill" class="dsa-floating-pill" title="Open DSA Mentor (Ctrl + Space)">
      <span>⚡ DSA Mentor</span>
      <kbd>Ctrl+Space</kbd>
    </div>

    <!-- On-Page Slide-Over Drawer -->
    <div id="dsa-drawer" class="dsa-sidebar-drawer">
      
      <!-- Drawer Header -->
      <div class="dsa-drawer-header">
        <div class="dsa-brand">
          <span>⚡</span> DSA Mentor AI
        </div>
        <div class="dsa-header-actions">
          <select id="dsa-lang-select" class="dsa-lang-select">
            <option value="C++" selected>C++</option>
            <option value="JavaScript">JavaScript</option>
            <option value="C#">C# (.NET)</option>
            <option value="Python">Python</option>
            <option value="Java">Java</option>
          </select>
          <button id="dsa-close-btn" class="dsa-close-btn">&times;</button>
        </div>
      </div>

      <!-- Action Bar -->
      <div class="dsa-action-bar">
        <button id="dsa-scan-btn" class="dsa-scan-btn">
          <span>📸</span>
          <span id="dsa-scan-btn-text">Auto-Scan & Solve Page</span>
        </button>
      </div>

      <!-- Chat Messages Body -->
      <div id="dsa-chat-body" class="dsa-chat-body">
        <div class="dsa-msg-assistant">
          <strong>👋 Ready to solve!</strong><br/>
          Click <em>"Auto-Scan & Solve Page"</em> or press <kbd>Ctrl+Space</kbd> on any coding problem or chat to get instant line-by-line solutions in <strong><span id="dsa-active-lang-badge">C++</span></strong>.
        </div>
      </div>

      <!-- Bottom Chat Input -->
      <div class="dsa-chat-footer">
        <input 
          id="dsa-chat-input" 
          type="text" 
          class="dsa-chat-input" 
          placeholder="Ask mentor (dry-run, optimize, explain)..." 
        />
        <button id="dsa-send-btn" class="dsa-send-btn">Send</button>
      </div>

    </div>
  `;

  document.body.appendChild(root);

  // DOM Elements
  const pill = document.getElementById('dsa-pill');
  const drawer = document.getElementById('dsa-drawer');
  const closeBtn = document.getElementById('dsa-close-btn');
  const scanBtn = document.getElementById('dsa-scan-btn');
  const scanBtnText = document.getElementById('dsa-scan-btn-text');
  const langSelect = document.getElementById('dsa-lang-select');
  const activeLangBadge = document.getElementById('dsa-active-lang-badge');
  const chatBody = document.getElementById('dsa-chat-body');
  const chatInput = document.getElementById('dsa-chat-input');
  const sendBtn = document.getElementById('dsa-send-btn');

  // Toggle Drawer
  function openDrawer() {
    isDrawerOpen = true;
    drawer.classList.add('dsa-open');
    pill.style.display = 'none';
  }

  function closeDrawer() {
    isDrawerOpen = false;
    drawer.classList.remove('dsa-open');
    pill.style.display = 'flex';
  }

  pill.addEventListener('click', openDrawer);
  closeBtn.addEventListener('click', closeDrawer);

  langSelect.addEventListener('change', (e) => {
    selectedLanguage = e.target.value;
    activeLangBadge.textContent = selectedLanguage;
  });

  // Global Keyboard Shortcut: Ctrl + Space or Alt + S
  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey && e.code === 'Space') || (e.altKey && (e.key === 's' || e.key === 'S'))) {
      e.preventDefault();
      if (!isDrawerOpen) openDrawer();
      if (!isAnalyzing) handleScanAndSolve();
    }
  });

  /**
   * Scrape active problem text from LeetCode/Teams/HackerRank DOM
   */
  function extractPageContext() {
    let problemText = '';

    // LeetCode Problem Statement selector
    const lcDesc = document.querySelector('[data-track-load="description_content"]') 
                || document.querySelector('.elfjS') 
                || document.querySelector('.content__u3I1')
                || document.querySelector('.question-content__JfgR');
    
    if (lcDesc) {
      problemText = lcDesc.innerText;
    }

    // LeetCode Title
    const titleEl = document.querySelector('[data-cy="question-title"]') 
                 || document.querySelector('div.text-title-large')
                 || document.querySelector('h4');
    const title = titleEl ? titleEl.innerText : document.title;

    // Fallback: Selected text or general page text
    const selectedText = window.getSelection()?.toString()?.trim();
    if (selectedText && selectedText.length > 20) {
      problemText = `Selected Text:\n${selectedText}\n\n` + problemText;
    }

    return {
      title,
      content: problemText || document.body.innerText.slice(0, 3000)
    };
  }

  /**
   * Auto-Scan and Solve
   */
  async function handleScanAndSolve() {
    if (isAnalyzing) return;
    isAnalyzing = true;
    scanBtn.disabled = true;
    scanBtnText.textContent = 'Analyzing Screen...';

    const pageData = extractPageContext();

    // Append User Message to Chat
    appendMessage('user', `📸 Scanned: ${pageData.title}`);

    // Request screenshot from background worker
    let imageBase64 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAA=';
    try {
      if (typeof chrome !== 'undefined' && chrome.runtime?.sendMessage) {
        const response = await new Promise((resolve) => {
          chrome.runtime.sendMessage({ action: 'CAPTURE_ACTIVE_TAB' }, (res) => resolve(res));
        });
        if (response?.imageBase64) {
          imageBase64 = response.imageBase64;
        }
      }
    } catch (err) {
      console.warn('Screenshot capture fallback to DOM text:', err);
    }

    // Create Assistant Message Bubble for Streaming
    const assistantBubble = document.createElement('div');
    assistantBubble.className = 'dsa-msg-assistant';
    assistantBubble.innerHTML = '<span style="color:#818cf8;">Thinking & generating solution...</span>';
    chatBody.appendChild(assistantBubble);
    chatBody.scrollTop = chatBody.scrollHeight;

    let fullMarkdown = '';

    try {
      const response = await fetch(`${API_ENDPOINT}/analyze-stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetLanguage: selectedLanguage,
          imageBase64: imageBase64,
          additionalInstructions: `Active Page: ${pageData.title}\n\nPage Details:\n${pageData.content.slice(0, 2000)}`,
          sessionId: currentSessionId
        })
      });

      if (!response.ok) {
        throw new Error(`Server returned ${response.status}`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        let currentEvent = 'message';
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;

          if (trimmed.startsWith('event: ')) {
            currentEvent = trimmed.slice(7).trim();
          } else if (trimmed.startsWith('data: ')) {
            const rawData = trimmed.slice(6).trim();
            try {
              const dataObj = JSON.parse(rawData);
              if (currentEvent === 'init' && dataObj.sessionId) {
                currentSessionId = dataObj.sessionId;
              } else if (dataObj.chunk) {
                fullMarkdown += dataObj.chunk;
                renderMarkdown(assistantBubble, fullMarkdown);
              }
            } catch (e) {
              fullMarkdown += rawData;
              renderMarkdown(assistantBubble, fullMarkdown);
            }
          }
        }
      }

    } catch (err) {
      assistantBubble.innerHTML = `<span style="color:#ef4444;">⚠️ Error: ${err.message}</span>`;
    } finally {
      isAnalyzing = false;
      scanBtn.disabled = false;
      scanBtnText.textContent = 'Auto-Scan & Solve Page';
    }
  }

  /**
   * Follow-up Q&A
   */
  async function handleSendFollowUp() {
    const text = chatInput.value.trim();
    if (!text || isAnalyzing) return;

    chatInput.value = '';
    appendMessage('user', text);

    const assistantBubble = document.createElement('div');
    assistantBubble.className = 'dsa-msg-assistant';
    assistantBubble.innerHTML = '<span style="color:#818cf8;">Thinking...</span>';
    chatBody.appendChild(assistantBubble);
    chatBody.scrollTop = chatBody.scrollHeight;

    isAnalyzing = true;
    sendBtn.disabled = true;

    let fullMarkdown = '';

    try {
      const response = await fetch(`${API_ENDPOINT}/chat-followup-stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: currentSessionId,
          message: text,
          targetLanguage: selectedLanguage
        })
      });

      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (trimmed.startsWith('data: ')) {
            const rawData = trimmed.slice(6).trim();
            try {
              const dataObj = JSON.parse(rawData);
              if (dataObj.chunk) {
                fullMarkdown += dataObj.chunk;
                renderMarkdown(assistantBubble, fullMarkdown);
              }
            } catch (e) {
              fullMarkdown += rawData;
              renderMarkdown(assistantBubble, fullMarkdown);
            }
          }
        }
      }
    } catch (err) {
      assistantBubble.innerHTML = `<span style="color:#ef4444;">⚠️ Error: ${err.message}</span>`;
    } finally {
      isAnalyzing = false;
      sendBtn.disabled = false;
    }
  }

  sendBtn.addEventListener('click', handleSendFollowUp);
  chatInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') handleSendFollowUp();
  });
  scanBtn.addEventListener('click', handleScanAndSolve);

  function appendMessage(role, text) {
    const msg = document.createElement('div');
    msg.className = role === 'user' ? 'dsa-msg-user' : 'dsa-msg-assistant';
    msg.textContent = text;
    chatBody.appendChild(msg);
    chatBody.scrollTop = chatBody.scrollHeight;
  }

  /**
   * Convert markdown to clean HTML with copyable code blocks
   */
  function renderMarkdown(element, mdText) {
    let html = mdText
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    // Code blocks ```lang ... ```
    html = html.replace(/```(\w+)?\n([\s\S]*?)```/g, (match, lang, code) => {
      const escapedCode = code.trim();
      return `
        <div style="position:relative; margin: 10px 0;">
          <pre><code>${escapedCode}</code></pre>
          <button class="dsa-code-copy-btn" onclick="navigator.clipboard.writeText(\`${escapedCode.replace(/`/g, '\\`').replace(/\\/g, '\\\\')}\`); this.textContent='Copied!'; setTimeout(()=>this.textContent='Copy', 1500);">Copy</button>
        </div>
      `;
    });

    // Inline code `code`
    html = html.replace(/`([^`]+)`/g, '<code style="background:rgba(99,102,241,0.2); color:#a5b4fc; padding:2px 4px; border-radius:4px;">$1</code>');

    // Headers
    html = html.replace(/^#### (.*$)/gim, '<h4>$1</h4>');
    html = html.replace(/^### (.*$)/gim, '<h3>$1</h3>');
    html = html.replace(/^## (.*$)/gim, '<h2>$1</h2>');
    html = html.replace(/^# (.*$)/gim, '<h1>$1</h1>');

    // Bold & italic
    html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/\*(.*?)\*/g, '<em>$1</em>');

    // Line breaks
    html = html.replace(/\n\n/g, '<br/><br/>');
    html = html.replace(/\n/g, '<br/>');

    element.innerHTML = html;
    chatBody.scrollTop = chatBody.scrollHeight;
  }

})();
