(() => {
  const byId = id => document.getElementById(id);
  const panel = byId('liveFather');
  const log = byId('fatherLog');
  const note = byId('fatherNote');
  const choices = byId('fatherChoices'), controls = byId('fatherControls');
  const speak = byId('fatherSpeak'), text = byId('fatherText'), form = byId('fatherComposer');
  const input = byId('fatherInput'), mute = byId('fatherMute');
  let attempt, session, generation = 0, timeout, mode, muted = false;
  const tester = new URLSearchParams(window.location.search).get('test') === 'chat';
  const clear = byId('fatherClear');
  let keepText = false;
  let resumeHistory = '';
  function clearThread() {
    keepText = false;
    resumeHistory = '';
    log.replaceChildren();
    input.value = '';
  }
  function updateChoices() {
    const canResume = keepText && log.childElementCount > 0;
    clear.hidden = !canResume;
    text.textContent = canResume ? 'Resume Text' : 'Text';
  }
  function showChoices(message) {
    clearTimeout(timeout);
    mode = null;
    updateChoices();
    choices.hidden = false;
    controls.hidden = form.hidden = true;
    note.textContent = message;
  }
  function end(message) {
    ++generation;
    attempt?.abort();
    const old = session;
    session = null;
    if (old) old.endSession().catch(() => {});
    showChoices(message);
  }
  function append(role, message) {
    const row = document.createElement('div');
    row.dataset.role = role;
    row.textContent = message;
    log.appendChild(row);
    log.scrollTop = log.scrollHeight;
  }
  function write() {
    const message = input.value.trim().slice(0,1000);
    if (!session || mode !== 'text' || !message) return;
    const outgoing = resumeHistory
      ? 'This is a continuation of the text chat shown on my screen. Use the recent dialogue below to answer my current message.\n' +
        resumeHistory + '\nMy current message: ' + message
      : message;
    try { session.sendUserMessage(outgoing); resumeHistory = ''; }
    catch { end('Message could not be sent. Reconnect to try again.'); return; }
    append('user',message);
    input.value = '';
  }
  async function start(nextMode) {
    if (mode || !panel.open) return;
    if (!window.requireChapelCandle?.()) { panel.close(); return; }
    if (navigator.onLine === false) {
      showChoices('You’re offline. Reconnect to your network, then choose Speak or Text.');
      return;
    }
    const turn = ++generation;
    if (!window.ElevenLabsClient) { showChoices('Call controls are still loading. Try again in a moment.'); return; }
    mode = nextMode;
    const voice = mode === 'voice';
    if (tester && voice) clearThread();
    const resume = !voice && keepText && log.childElementCount > 0;
    if (tester && !voice) keepText = true;
    resumeHistory = '';
    const originalGreeting = resume && log.firstElementChild?.dataset.role !== 'user' ? log.firstElementChild?.textContent : '';
    let firstReply = true;
    attempt = new AbortController();
    let micReady = false;
    choices.hidden = true;
    controls.hidden = false;
    mute.hidden = true;
    muted = false;
    mute.setAttribute('aria-pressed','false');
    mute.textContent = 'Mute';
    note.textContent = voice ? 'Allow microphone access to speak with Father…' : 'Connecting to Father…';
    timeout = setTimeout(() => { if (turn === generation) end(voice && !micReady ? 'Microphone access is still pending. Allow the microphone in your browser, then tap Speak again. You can also choose Text.' : 'Connection timed out. Try Speak or Text again.'); },30000);
    try {
      const call = await ElevenLabsClient.Conversation.startSession({
        signal:attempt.signal,
        useWakeLock:false,
        onMicrophoneReady() {
          if (turn !== generation) return;
          micReady = true;
          note.textContent = 'Microphone ready. Connecting to Father…';
        },
        agentId:'agent_7101m7hs0jh8e7296b9q0hq0rys7',
        connectionType:'websocket',
        textOnly:!voice,
        workletPaths:{rawAudioProcessor:'./assets/father/rawAudioProcessor.js',audioConcatProcessor:'./assets/father/audioConcatProcessor.js'},
        libsampleratePath:'./assets/father/resampler.js',
        onMessage({source,message}) {
          if (turn !== generation || (!voice && source === 'user')) return;
          const duplicateGreeting = firstReply && originalGreeting && message === originalGreeting;
          firstReply = false;
          if (!duplicateGreeting) append(source,message);
        },
        onModeChange({mode: speaking}) {
          if (turn === generation && voice) note.textContent = speaking === 'speaking' ? 'Father is speaking. You can interrupt.' : (muted ? 'Microphone muted.' : 'Listening…');
        },
        onDisconnect(details) {
          if (turn !== generation) return;
          ++generation;
          session = null;
          showChoices(details?.reason === 'error' ? 'Connection lost. Choose Speak or Text to reconnect.' : 'Conversation ended. You can start again.');
        },
        onError() { if (turn === generation) end('Connection interrupted. Choose Speak or Text to reconnect.'); }
      });
      if (turn !== generation) { await call.endSession(); return; }
      clearTimeout(timeout);
      session = call;
      if (resume) {
        // Only the same tab's recent exchange is passed into the explicitly resumed text session.
        const recent = Array.from(log.children).slice(-20).map(row => ({
          speaker: row.dataset.role, message: row.textContent.slice(0, 1000)
        }));
        resumeHistory = JSON.stringify(recent);
      }
      mute.hidden = !voice;
      form.hidden = voice;
      if (!voice) {note.textContent = tester ? 'Connected. Write as many messages as you like. Close to pause, or End to clear this chat.' : 'Connected. Write to Father.'; input.focus();}
      else note.textContent = 'Connected. Speak when you’re ready.';
    } catch (error) {
      if (turn !== generation) return;
      const denied = /denied|permission|notallowed/i.test(String(error));
      end(denied ? 'Microphone access was denied. Allow it in your browser, or choose Text.' : 'Couldn’t connect. Check your connection, then choose Speak or Text to retry.');
    }
  }
  window.openFatherConversation = (draft = '') => {
    if (!window.requireChapelCandle?.()) return false;
    if (!panel.open) {
      if (!keepText) log.replaceChildren();
      panel.showModal();
      showChoices(keepText ? 'Your text chat is paused in this tab. Resume Text to continue.' : 'Speak naturally or write a message.');
    }
    if (draft) {input.value = draft;start('text');}
    return true;
  };
  speak.onclick = () => start('voice');
  text.onclick = () => start('text');
  mute.onclick = () => {if (!session) return; muted = !muted; session.setMicMuted(muted); mute.textContent = muted ? 'Unmute' : 'Mute'; mute.setAttribute('aria-pressed',String(muted)); note.textContent = muted ? 'Microphone muted.' : 'Listening…';};
  function finish() {
    if (tester) clearThread();
    end('Conversation ended.');
  }
  byId('fatherEnd').onclick = finish;
  clear.onclick = finish;
  byId('fatherClose').onclick = () => panel.close();
  panel.addEventListener('close', () => {end(''); if (!keepText) clearThread();});
  window.addEventListener('offline', () => {if (mode) end('Connection lost. Reconnect to your network, then try again.');});
  window.addEventListener('pagehide', () => {if (tester) clearThread(); if (mode || tester) end('Conversation ended.');});
  form.onsubmit = event => {event.preventDefault();write();};
  document.querySelectorAll('[data-live-father]').forEach(button => {button.onclick = () => window.openFatherConversation();});
})();
