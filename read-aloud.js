// Read-aloud buttons for Shawn's site.
// Mark a block with data-read and it gets a "朗讀" button that reads the block's Chinese text.
// If the block also has English text (elements with lang="en"), it gets an "English" button too.
// Put an empty <span class="read-slot"></span> inside the block to choose where the buttons go.
(function () {
  const synth = window.speechSynthesis;
  if (!synth || typeof SpeechSynthesisUtterance === 'undefined') return;

  const ICON = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  const STOP = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/></svg>';

  const LANGS = {
    zh: { prefs: ['zh-TW', 'zh-HK', 'zh-CN', 'zh'], fallback: 'zh-TW', rate: 0.9,
          label: '朗讀', aria: '朗讀這一段', stop: '停止', stopAria: '停止朗讀' },
    en: { prefs: ['en-US', 'en-GB', 'en'], fallback: 'en-US', rate: 0.9,
          label: 'English', aria: 'Read this part in English', stop: 'Stop', stopAria: 'Stop reading' }
  };
  const voices = { zh: null, en: null };
  function pickVoices() {
    const all = synth.getVoices();
    for (const key of Object.keys(LANGS)) {
      voices[key] = null;
      for (const p of LANGS[key].prefs) {
        const v = all.find(v => v.lang && v.lang.replace('_', '-').toLowerCase().startsWith(p.toLowerCase()));
        if (v) { voices[key] = v; break; }
      }
    }
  }
  pickVoices();
  if (typeof synth.addEventListener === 'function') synth.addEventListener('voiceschanged', pickVoices);

  let active = null; // { block, btn, lang }

  function setIdle(btn, lang) {
    const L = LANGS[lang];
    btn.innerHTML = ICON + '<span>' + L.label + '</span>';
    btn.setAttribute('aria-label', L.aria);
  }
  function setPlaying(btn, lang) {
    const L = LANGS[lang];
    btn.innerHTML = STOP + '<span>' + L.stop + '</span>';
    btn.setAttribute('aria-label', L.stopAria);
  }
  function stop() {
    synth.cancel();
    if (active) {
      active.block.classList.remove('reading');
      setIdle(active.btn, active.lang);
      active = null;
    }
  }

  // innerText needs layout, so measure a copy off-screen.
  function visibleText(node) {
    node.style.position = 'absolute';
    node.style.left = '-9999px';
    document.body.appendChild(node);
    const t = node.innerText;
    node.remove();
    return t.replace(/\s+/g, ' ').trim();
  }

  function chineseText(block) {
    if (block.dataset.readText) return block.dataset.readText;
    const copy = block.cloneNode(true);
    copy.querySelectorAll('.read-btn, [aria-hidden="true"], [lang="en"], button').forEach(n => n.remove());
    return visibleText(copy);
  }

  function englishText(block) {
    if (block.dataset.readTextEn) return block.dataset.readTextEn;
    const parts = [];
    block.querySelectorAll('[lang="en"]').forEach(el => {
      if (el.closest('[aria-hidden="true"], button')) return;
      // skip English inside another English element, it is read with its parent
      if (el.parentElement && el.parentElement.closest('[lang="en"]') && block.contains(el.parentElement.closest('[lang="en"]'))) return;
      let t = visibleText(el.cloneNode(true));
      if (!t) return;
      if (!/[.!?:]$/.test(t)) t += '.';
      parts.push(t);
    });
    return parts.join(' ');
  }

  // Some browsers stop long speech after ~15 seconds, so speak one sentence at a time.
  function chunks(text) {
    return text.split(/(?<=[。！？!?；;.])\s*/).map(s => s.trim()).filter(Boolean);
  }

  function play(block, btn, lang) {
    stop();
    const text = lang === 'en' ? englishText(block) : chineseText(block);
    const parts = chunks(text);
    if (!parts.length) return;
    active = { block, btn, lang };
    block.classList.add('reading');
    setPlaying(btn, lang);
    const voice = voices[lang];
    parts.forEach((part, i) => {
      const u = new SpeechSynthesisUtterance(part);
      u.lang = voice ? voice.lang : LANGS[lang].fallback;
      if (voice) u.voice = voice;
      u.rate = LANGS[lang].rate;
      if (i === parts.length - 1) {
        u.onend = () => { if (active && active.btn === btn) stop(); };
      }
      u.onerror = () => { if (active && active.btn === btn) stop(); };
      synth.speak(u);
    });
  }

  function makeButton(block, lang) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'read-btn' + (lang === 'en' ? ' read-btn-en' : '');
    if (lang === 'en') btn.lang = 'en';
    setIdle(btn, lang);
    btn.addEventListener('click', () => {
      if (active && active.btn === btn) stop();
      else play(block, btn, lang);
    });
    return btn;
  }

  document.querySelectorAll('[data-read]').forEach(block => {
    const hasEn = !!(block.dataset.readTextEn || block.querySelector('[lang="en"]'));
    const slot = block.querySelector('.read-slot');
    const zhBtn = makeButton(block, 'zh');
    const enBtn = hasEn ? makeButton(block, 'en') : null;
    if (slot) {
      slot.appendChild(zhBtn);
      if (enBtn) slot.appendChild(enBtn);
    } else {
      if (enBtn) block.prepend(enBtn);
      block.prepend(zhBtn);
    }
  });

  window.addEventListener('pagehide', () => synth.cancel());
})();
