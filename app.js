(() => {
  'use strict';

  const STORAGE_KEY = 'neon-lounge-state-v1';
  const MAX_MESSAGES = 150;
  const ROOMS = {
    lounge: { title: 'Общий зал', description: 'Знакомься, делись мыслями и оставайся на связи.' },
    flavor: { title: 'Вкусы и находки', description: 'Делимся открытиями и обсуждаем новинки.' },
    gear: { title: 'Гаджеты', description: 'Техника, впечатления и полезные советы.' }
  };
  const initialState = () => ({ profile: null, room: 'lounge', messages: [] });
  let state = initialState();
  let saveAvailable = Boolean(window.gryphon && window.gryphon.storage);
  let toastTimer;
  const $ = (id) => document.getElementById(id);
  const ui = { messages: $('messages'), input: $('messageInput'), send: $('sendButton'), modal: $('modalBackdrop'), name: $('nameInput'), modalError: $('modalError'), toast: $('toast') };

  function notify(text) {
    ui.toast.textContent = text;
    ui.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => ui.toast.classList.remove('show'), 2800);
  }

  function validMessage(item) {
    return item && typeof item.id === 'string' && typeof item.room === 'string' && Object.hasOwn(ROOMS, item.room) &&
      typeof item.author === 'string' && item.author.length <= 24 && typeof item.text === 'string' &&
      item.text.length > 0 && item.text.length <= 500 && Number.isFinite(item.time) &&
      (item.profileId === null || typeof item.profileId === 'string');
  }

  function validateState(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return initialState();
    const profile = value.profile && typeof value.profile.name === 'string' && value.profile.name.trim().length > 0 &&
      value.profile.name.length <= 24 && typeof value.profile.id === 'string'
      ? { id: value.profile.id, name: value.profile.name.trim() } : null;
    const room = Object.hasOwn(ROOMS, value.room) ? value.room : 'lounge';
    const messages = Array.isArray(value.messages) ? value.messages.filter(validMessage).slice(-MAX_MESSAGES) : [];
    return { profile, room, messages };
  }

  async function persist() {
    if (!saveAvailable) return;
    try {
      await window.gryphon.storage.set(STORAGE_KEY, state);
    } catch (error) {
      saveAvailable = false;
      notify('Не удалось сохранить данные. Продолжай, но изменения могут не сохраниться.');
      console.warn('Neon Lounge storage save failed', error);
    }
  }

  async function restore() {
    if (!saveAvailable) {
      notify('Сохранение недоступно в этом просмотре; чат работает только до закрытия страницы.');
      return;
    }
    try {
      const saved = await window.gryphon.storage.get(STORAGE_KEY);
      if (saved != null) state = validateState(saved);
    } catch (error) {
      saveAvailable = false;
      notify('Не удалось загрузить сохранённый профиль. Можно продолжить без сохранения.');
      console.warn('Neon Lounge storage load failed', error);
    }
    render();
  }

  function safeText(tag, text, className) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    node.textContent = text;
    return node;
  }

  function formatTime(timestamp) {
    return new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit' }).format(timestamp);
  }

  function renderMessages() {
    ui.messages.replaceChildren();
    const messages = state.messages.filter((message) => message.room === state.room);
    $('messageCount').textContent = String(messages.length).padStart(2, '0');
    if (!messages.length) {
      const empty = safeText('div', '', 'empty-state');
      empty.append(safeText('div', '✧', 'empty-orb'), safeText('h3', 'Здесь начинается разговор'),
        safeText('p', 'Сообщения видны только в этой версии сайта. Для общего чата между пользователями понадобится серверная синхронизация.'));
      ui.messages.append(empty);
      return;
    }
    const fragment = document.createDocumentFragment();
    for (const message of messages) {
      const row = safeText('article', '', `message${state.profile && state.profile.id === message.profileId ? ' mine' : ''}`);
      const avatar = safeText('div', (message.author[0] || '?').toUpperCase(), 'avatar');
      avatar.setAttribute('aria-hidden', 'true');
      const body = safeText('div', '', 'message-body');
      const meta = safeText('div', '', 'message-meta');
      const author = safeText('strong', message.author);
      const time = safeText('time', formatTime(message.time));
      time.dateTime = new Date(message.time).toISOString();
      meta.append(author, time);
      body.append(meta, safeText('p', message.text));
      row.append(avatar, body);
      fragment.append(row);
    }
    ui.messages.append(fragment);
    ui.messages.scrollTop = ui.messages.scrollHeight;
  }

  function render() {
    const room = ROOMS[state.room];
    $('roomTitle').firstChild.textContent = `${room.title} `;
    $('roomTitle').querySelector('.live-pill').innerHTML = '<i></i> ЛОКАЛЬНО';
    $('roomDescription').textContent = room.description;
    $('topName').textContent = state.profile ? state.profile.name : 'Создать профиль';
    $('topAvatar').textContent = state.profile ? state.profile.name[0].toUpperCase() : '?';
    $('statusText').textContent = state.profile ? `Ты в комнате как ${state.profile.name}` : 'Создай профиль, чтобы отправить сообщение';
    $('onlineCount').textContent = 'локальная версия';
    document.querySelectorAll('.nav-item').forEach((button) => {
      const selected = button.dataset.room === state.room;
      button.classList.toggle('selected', selected);
      if (selected) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
    renderMessages();
  }

  function openProfile() {
    if (state.profile) {
      ui.name.value = state.profile.name;
      $('modalTitle').textContent = 'Изменить профиль';
      $('modalCopy').textContent = 'Обнови имя, которое отображается в локальной истории.';
      $('saveProfile').firstChild.textContent = 'Сохранить профиль ';
    } else {
      ui.name.value = '';
      $('modalTitle').textContent = 'Твой профиль';
      $('modalCopy').textContent = 'Выбери имя для этой версии чата.';
      $('saveProfile').firstChild.textContent = 'Войти в Neon Lounge ';
    }
    ui.modalError.textContent = '';
    ui.modal.hidden = false;
    setTimeout(() => ui.name.focus(), 0);
  }

  async function saveProfile() {
    const name = ui.name.value.trim().replace(/\s+/g, ' ');
    if (name.length < 2 || name.length > 24) {
      ui.modalError.textContent = 'Имя должно содержать от 2 до 24 символов.';
      ui.name.focus();
      return;
    }
    state.profile = { id: state.profile?.id || (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`), name };
    ui.modal.hidden = true;
    render();
    await persist();
    notify('Профиль готов. Добро пожаловать!');
    ui.input.focus();
  }

  async function sendMessage() {
    const text = ui.input.value.trim();
    if (!state.profile) { openProfile(); return; }
    if (!text || text.length > 500) return;
    state.messages.push({
      id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      room: state.room, profileId: state.profile.id, author: state.profile.name, text, time: Date.now()
    });
    state.messages = state.messages.slice(-MAX_MESSAGES);
    ui.input.value = '';
    $('charCount').textContent = '0/500';
    renderMessages();
    await persist();
  }

  document.querySelectorAll('.nav-item').forEach((button) => button.addEventListener('click', async () => {
    if (!Object.hasOwn(ROOMS, button.dataset.room)) return;
    state.room = button.dataset.room;
    render();
    await persist();
  }));
  $('profileButton').addEventListener('click', openProfile);
  $('saveProfile').addEventListener('click', saveProfile);
  ui.name.addEventListener('keydown', (event) => { if (event.key === 'Enter') saveProfile(); });
  ui.send.addEventListener('click', sendMessage);
  ui.input.addEventListener('input', () => { $('charCount').textContent = `${ui.input.value.length}/500`; });
  ui.input.addEventListener('keydown', (event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); sendMessage(); } });
  $('modalClose').addEventListener('click', () => { ui.modal.hidden = true; });
  ui.modal.addEventListener('click', (event) => { if (event.target === ui.modal) ui.modal.hidden = true; });
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape') ui.modal.hidden = true; });
  $('noticeClose').addEventListener('click', () => $('noticeClose').parentElement.remove());
  $('emojiButton').addEventListener('click', () => { ui.input.value += ' ✦'; ui.input.dispatchEvent(new Event('input')); ui.input.focus(); });
  $('aboutButton').addEventListener('click', () => notify('Neon Lounge — первая версия сообщества.'));
  $('rulesButton').addEventListener('click', () => notify('Будь уважительным, не публикуй личные данные и соблюдай местные правила.'));

  render();
  restore();
})();