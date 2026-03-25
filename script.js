/* ──────────────────────────────────────────────────────
   VoiceScribe — script.js
   Modular, well-commented JavaScript for a professional
   speech-to-text web application.
────────────────────────────────────────────────────── */

// ════════════════════════════════════════════════════════
// STATE
// ════════════════════════════════════════════════════════
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

let recognition = null;   // Active SpeechRecognition instance
let isRecording  = false;  // Mic recording state
let activeTab    = 'mic';  // 'mic' | 'upload'
let uploadedFile = null;   // Currently selected audio File object
let toastTimer   = null;   // Timer for auto-hiding toast

// ════════════════════════════════════════════════════════
// INIT
// ════════════════════════════════════════════════════════
function init() {
  loadDarkMode();
  populateLanguages();
  renderHistory();
  bindDragDrop();
  document.getElementById('dark-toggle').addEventListener('click', toggleDarkMode);
}

// ════════════════════════════════════════════════════════
// DARK MODE
// ════════════════════════════════════════════════════════
function toggleDarkMode() {
  const isDark = document.documentElement.classList.toggle('dark');
  localStorage.setItem('vs-dark', isDark ? '1' : '0');
  document.getElementById('icon-moon').classList.toggle('hidden', isDark);
  document.getElementById('icon-sun').classList.toggle('hidden', !isDark);
}

function loadDarkMode() {
  const saved = localStorage.getItem('vs-dark');
  // Default to dark if OS prefers it and no saved preference
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const useDark = saved !== null ? saved === '1' : prefersDark;
  if (useDark) {
    document.documentElement.classList.add('dark');
    document.getElementById('icon-moon').classList.add('hidden');
    document.getElementById('icon-sun').classList.remove('hidden');
  }
}

// ════════════════════════════════════════════════════════
// LANGUAGE SELECTOR
// ════════════════════════════════════════════════════════
function populateLanguages() {
  const select = document.getElementById('language');
  languages.forEach(lang => {
    const opt = document.createElement('option');
    opt.value = lang.code;
    opt.textContent = lang.name;
    if (lang.code === 'en-US') opt.selected = true;
    select.appendChild(opt);
  });
}

// ════════════════════════════════════════════════════════
// TAB SWITCHING
// ════════════════════════════════════════════════════════
function switchTab(tab) {
  activeTab = tab;
  // Stop recording if switching away from mic
  if (tab !== 'mic' && isRecording) stopRecording();

  const micPanel    = document.getElementById('mic-panel');
  const uploadPanel = document.getElementById('upload-panel');
  const btnMic      = document.getElementById('tab-mic');
  const btnUpload   = document.getElementById('tab-upload');

  if (tab === 'mic') {
    micPanel.classList.remove('hidden');
    uploadPanel.classList.add('hidden');
    btnMic.classList.add('tab-active');
    btnUpload.classList.remove('tab-active');
  } else {
    micPanel.classList.add('hidden');
    uploadPanel.classList.remove('hidden');
    btnUpload.classList.add('tab-active');
    btnMic.classList.remove('tab-active');
  }
}

// ════════════════════════════════════════════════════════
// MICROPHONE — SPEECH RECOGNITION
// ════════════════════════════════════════════════════════
function toggleRecording() {
  if (!SpeechRecognition) {
    showToast('❌ Your browser does not support Speech Recognition. Try Chrome or Edge.', 'error');
    return;
  }
  isRecording ? stopRecording() : startRecording();
}

function startRecording() {
  try {
    recognition = new SpeechRecognition();
    recognition.lang        = document.getElementById('language').value;
    recognition.continuous  = true;
    recognition.interimResults = true;

    recognition.onstart = () => {
      isRecording = true;
      setMicUI(true);
      setMicStatus('🔴 Listening… speak now');
    };

    recognition.onresult = (event) => {
      let interim = '';
      let final   = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const text = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          final += text + ' ';
        } else {
          interim += text;
        }
      }

      // Append final text to the textarea
      if (final) {
        const ta = document.getElementById('transcript');
        ta.value += final;
        updateWordCount();
        // Scroll to bottom
        ta.scrollTop = ta.scrollHeight;
      }

      // Show interim text in overlay
      const overlay = document.getElementById('interim-display');
      if (interim) {
        overlay.textContent = interim;
        overlay.classList.remove('hidden');
      } else {
        overlay.classList.add('hidden');
      }
    };

    recognition.onspeechend = () => {
      // Restart automatically if still recording (browser stops after silence)
      if (isRecording) {
        recognition.stop();
        setTimeout(() => { if (isRecording) startRecording(); }, 200);
      }
    };

    recognition.onerror = (event) => {
      if (event.error === 'aborted') return; // Intentional stop, ignore
      stopRecording();
      const msgs = {
        'no-speech':      '🔇 No speech detected. Try again.',
        'audio-capture':  '🎤 No microphone found. Please connect one.',
        'not-allowed':    '🚫 Microphone permission denied. Allow access in browser settings.',
        'network':        '🌐 Network error. Check your connection.',
      };
      showToast(msgs[event.error] || `❌ Recognition error: ${event.error}`, 'error');
    };

    recognition.start();
  } catch (err) {
    console.error('SpeechRecognition error:', err);
    showToast('❌ Failed to start recognition. ' + err.message, 'error');
    isRecording = false;
  }
}

function stopRecording() {
  if (recognition) {
    recognition.onend = null; // Prevent auto-restart
    recognition.onspeechend = null;
    try { recognition.stop(); } catch (_) {}
    recognition = null;
  }
  isRecording = false;
  setMicUI(false);
  setMicStatus('Recording stopped. Click above to start again.');
  document.getElementById('interim-display').classList.add('hidden');
}

function setMicUI(recording) {
  const btn   = document.getElementById('record-btn');
  const icon  = document.getElementById('record-icon');
  const wave  = document.getElementById('wave-bars');
  const label = document.getElementById('record-label');

  if (recording) {
    btn.classList.add('recording');
    icon.classList.add('hidden');
    wave.classList.remove('hidden');
    label.textContent = 'Stop Recording';
  } else {
    btn.classList.remove('recording');
    icon.classList.remove('hidden');
    wave.classList.add('hidden');
    label.textContent = 'Start Recording';
  }
}

function setMicStatus(msg) {
  document.getElementById('mic-status').textContent = msg;
}

// ════════════════════════════════════════════════════════
// FILE UPLOAD
// ════════════════════════════════════════════════════════
const ACCEPTED_TYPES = ['audio/mpeg','audio/wav','audio/ogg','audio/mp4','audio/webm','audio/flac','audio/aac','audio/x-m4a','audio/x-flac'];

function handleFileInputChange(input) {
  if (input.files && input.files[0]) handleFileSelect(input.files[0]);
}

function handleFileSelect(file) {
  // Validate MIME type (also check extension as fallback)
  const ext = file.name.split('.').pop().toLowerCase();
  const okExts = ['mp3','wav','ogg','m4a','webm','flac','aac'];
  if (!ACCEPTED_TYPES.includes(file.type) && !okExts.includes(ext)) {
    showToast('❌ Unsupported format. Please use MP3, WAV, OGG, M4A, FLAC, or AAC.', 'error');
    return;
  }

  uploadedFile = file;

  // Show file info
  document.getElementById('file-name').textContent = file.name;
  document.getElementById('file-size').textContent = formatBytes(file.size);
  document.getElementById('file-info').classList.remove('hidden');
  document.getElementById('file-info').style.display = 'flex';

  // Load audio into player for preview
  const player = document.getElementById('audio-player');
  player.src = URL.createObjectURL(file);
  player.classList.remove('hidden');

  // Enable transcribe button
  document.getElementById('transcribe-btn').disabled = false;
  document.getElementById('upload-status').textContent = 'Ready to transcribe. Click the button below.';
  showToast('✅ File loaded: ' + file.name, 'success');
}

function clearFile() {
  uploadedFile = null;
  document.getElementById('file-input').value = '';
  document.getElementById('file-info').classList.add('hidden');
  const player = document.getElementById('audio-player');
  player.pause();
  player.src = '';
  player.classList.add('hidden');
  document.getElementById('transcribe-btn').disabled = true;
  document.getElementById('upload-status').textContent = 'Upload an audio file to begin';
}

/**
 * Transcribes the uploaded file using Web Speech API.
 * The browser plays the audio through the audio element and
 * the speech recognition listens to the system audio / microphone.
 * NOTE: for file-based transcription, the user must play the audio file
 * and keep microphone active; full server-side STT would require an API key.
 */
function transcribeFile() {
  if (!uploadedFile) {
    showToast('⚠️ No file selected.', 'warning');
    return;
  }
  if (!SpeechRecognition) {
    showToast('❌ Speech Recognition not supported in this browser.', 'error');
    return;
  }

  const player = document.getElementById('audio-player');
  document.getElementById('upload-status').textContent = '🎵 Playing audio — listening for speech…';
  showToast('🎵 Playing file. Make sure your microphone is on to capture audio.', 'info');

  // Start speech recognition alongside audio playback
  switchTab('mic');
  document.getElementById('transcript').value = '';
  updateWordCount();
  startRecording();
  player.play().catch(e => {
    showToast('⚠️ Could not auto-play audio: ' + e.message, 'warning');
  });

  // Stop recording when audio ends
  player.onended = () => {
    setTimeout(stopRecording, 1200);
    document.getElementById('upload-status').textContent = 'Transcription complete.';
    showToast('✅ Audio finished. Transcription complete.', 'success');
  };
}

// ════════════════════════════════════════════════════════
// DRAG & DROP
// ════════════════════════════════════════════════════════
function bindDragDrop() {
  const zone = document.getElementById('drop-zone');
  if (!zone) return;

  zone.addEventListener('dragover', e => {
    e.preventDefault();
    zone.classList.add('drag-over');
  });
  zone.addEventListener('dragleave', () => zone.classList.remove('drag-over'));
  zone.addEventListener('drop', e => {
    e.preventDefault();
    zone.classList.remove('drag-over');
    const file = e.dataTransfer.files[0];
    if (file) handleFileSelect(file);
  });
}

// ════════════════════════════════════════════════════════
// TRANSCRIPT ACTIONS
// ════════════════════════════════════════════════════════
function updateWordCount() {
  const text  = document.getElementById('transcript').value.trim();
  const count = text ? text.split(/\s+/).filter(Boolean).length : 0;
  document.getElementById('word-count').textContent = `${count} word${count !== 1 ? 's' : ''}`;
}

function copyToClipboard() {
  const text = document.getElementById('transcript').value.trim();
  if (!text) { showToast('⚠️ Nothing to copy yet.', 'warning'); return; }
  navigator.clipboard.writeText(text)
    .then(() => showToast('✅ Copied to clipboard!', 'success'))
    .catch(() => {
      // Fallback for older browsers
      const ta = document.getElementById('transcript');
      ta.select();
      document.execCommand('copy');
      showToast('✅ Copied!', 'success');
    });
}

function downloadTranscript() {
  const text = document.getElementById('transcript').value.trim();
  if (!text) { showToast('⚠️ Nothing to download yet.', 'warning'); return; }
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  const now  = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  a.href     = url;
  a.download = `voicescribe-${now}.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast('📥 Downloaded transcript as .txt', 'success');
}

function clearTranscript() {
  document.getElementById('transcript').value = '';
  document.getElementById('interim-display').classList.add('hidden');
  updateWordCount();
  showToast('🗑️ Transcript cleared.', 'info');
}

// ════════════════════════════════════════════════════════
// HISTORY  (localStorage)
// ════════════════════════════════════════════════════════
const HISTORY_KEY = 'vs-history';
const MAX_HISTORY = 20;

function getHistory() {
  try { return JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]'); }
  catch { return []; }
}

function saveCurrentToHistory() {
  const text = document.getElementById('transcript').value.trim();
  if (!text) { showToast('⚠️ Transcript is empty.', 'warning'); return; }

  const history = getHistory();
  history.unshift({
    id:   Date.now(),
    text: text,
    date: new Date().toLocaleString(),
    words: text.split(/\s+/).filter(Boolean).length,
  });
  if (history.length > MAX_HISTORY) history.pop();
  localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  renderHistory();
  showToast('📌 Saved to history!', 'success');
}

function renderHistory() {
  const history = getHistory();
  const list    = document.getElementById('history-list');
  const empty   = document.getElementById('history-empty');

  // Clear previous cards (keep the empty placeholder as template)
  [...list.querySelectorAll('.history-card')].forEach(el => el.remove());

  if (history.length === 0) {
    empty.classList.remove('hidden');
    return;
  }
  empty.classList.add('hidden');

  history.forEach(item => {
    const card = document.createElement('div');
    card.className = 'history-card';
    card.dataset.id = item.id;
    card.innerHTML = `
      <div class="flex items-start justify-between gap-2 mb-2">
        <span class="text-xs text-slate-400 dark:text-slate-500">${item.date}</span>
        <span class="text-xs px-2 py-0.5 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-500 dark:text-indigo-400 rounded-full font-medium shrink-0">${item.words}w</span>
      </div>
      <p class="text-sm text-slate-700 dark:text-slate-300 line-clamp-3 leading-relaxed mb-3">${escHtml(item.text)}</p>
      <div class="flex gap-2">
        <button class="flex-1 py-1.5 text-xs font-medium rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-900 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-colors"
          onclick="loadHistoryItem(${item.id})">Load</button>
        <button class="flex-1 py-1.5 text-xs font-medium rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
          onclick="copyHistoryItem(${item.id})">Copy</button>
        <button class="py-1.5 px-2 text-xs font-medium rounded-lg bg-red-50 dark:bg-red-950/30 text-red-400 border border-red-100 dark:border-red-900 hover:bg-red-100 dark:hover:bg-red-900/40 transition-colors"
          onclick="deleteHistoryItem(${item.id})" title="Delete">✕</button>
      </div>
    `;
    list.appendChild(card);
  });
}

function loadHistoryItem(id) {
  const item = getHistory().find(h => h.id === id);
  if (!item) return;
  document.getElementById('transcript').value = item.text;
  updateWordCount();
  document.getElementById('app').scrollIntoView({ behavior: 'smooth' });
  showToast('📂 Transcript loaded from history.', 'info');
}

function copyHistoryItem(id) {
  const item = getHistory().find(h => h.id === id);
  if (!item) return;
  navigator.clipboard.writeText(item.text)
    .then(() => showToast('✅ Copied to clipboard!', 'success'))
    .catch(() => showToast('❌ Copy failed.', 'error'));
}

function deleteHistoryItem(id) {
  const history = getHistory().filter(h => h.id !== id);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  renderHistory();
}

function clearAllHistory() {
  if (!confirm('Delete all saved transcripts?')) return;
  localStorage.removeItem(HISTORY_KEY);
  renderHistory();
  showToast('🗑️ All history cleared.', 'info');
}

// ════════════════════════════════════════════════════════
// TOAST NOTIFICATIONS
// ════════════════════════════════════════════════════════
function showToast(message, type = 'info', duration = 3500) {
  const toast = document.getElementById('toast');
  const msg   = document.getElementById('toast-msg');

  // Remove previous type classes
  toast.classList.remove('toast-success', 'toast-error', 'toast-info', 'toast-warning');
  toast.classList.add(`toast-${type}`);
  msg.textContent = message;
  toast.classList.remove('hidden');

  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.add('hidden'), duration);
}

// ════════════════════════════════════════════════════════
// UTILITIES
// ════════════════════════════════════════════════════════
function formatBytes(bytes) {
  if (bytes < 1024)       return bytes + ' B';
  if (bytes < 1048576)    return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / 1048576).toFixed(1) + ' MB';
}

function escHtml(str) {
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ════════════════════════════════════════════════════════
// START
// ════════════════════════════════════════════════════════
init();
