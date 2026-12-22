(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const editor = $('editor');
  const live = $('live');
  const player = $('historyVideo');
  const status = message => { $('status').textContent = message; };
  const dateText = time => new Date(time).toLocaleString('zh-CN');

  let world = 'mirror';
  let selected, parent, stream, recorder, draft;
  let entries = [];
  let busy = false;
  let stopAtCue = true;
  let historyUrl, draftUrl;
  let selection = 0;

  function run(action) {
    return Promise.resolve().then(action).catch(error => status({
      NotAllowedError: '摄像头或麦克风权限未开启，可导入视频',
      QuotaExceededError: '浏览器空间不足，视频仍可预览',
      ConstraintError: '这条提问已有回答，请重新打开页面'
    }[error?.name] || error?.message || '操作失败，请重试'));
  }

  function render() {
    const rows = journalEntries.search(entries, world, $('query').value, dateText);
    $('list').replaceChildren(...rows.map(item => {
      const button = document.createElement('button');
      button.textContent = item.title + ' · ' + dateText(item.created);
      button.setAttribute('aria-pressed', String(selected?.id === item.id));
      button.onclick = () => run(() => show(item));
      return button;
    }));
    if (!rows.length) $('list').textContent = '没有找到记录';
    updateDetails();
  }

  function updateDetails() {
    const answer = selected && entries.find(item => item.parent === selected.id);
    const locked = journalEntries.isAnswerLocked(selected, Date.now());
    $('heading').textContent = selected?.title || '面对面';
    $('details').textContent = [selected?.notes, selected?.question,
      locked ? '开放回答时间：' + dateText(selected.due) : ''].filter(Boolean).join('\n');
    $('cue').hidden = !Number.isFinite(selected?.seconds);
    $('reply').hidden = !selected?.question || locked || Boolean(answer);
    $('review').hidden = !answer;
    $('original').hidden = !selected?.parent;
  }

  async function refresh() {
    entries = (await journalStore.readEntries()).sort((a, b) => b.created - a.created);
    render();
  }

  async function show(item) {
    const ticket = ++selection;
    const video = await journalStore.readVideo(item.id);
    if (ticket !== selection) return;
    if (!video) throw new Error('找不到视频');
    if (historyUrl) URL.revokeObjectURL(historyUrl);
    historyUrl = URL.createObjectURL(video);
    player.src = historyUrl;
    selected = item;
    stopAtCue = true;
    const suffix = video.type.includes('mp4') ? '.mp4' :
      video.type.includes('webm') ? '.webm' : '';
    $('download').href = historyUrl;
    $('download').download = video.name || item.title + suffix;
    $('download').hidden = false;
    render();
  }

  function jump() {
    if (player.readyState < 1 || !Number.isFinite(selected?.seconds)) return;
    stopAtCue = false;
    player.pause();
    player.currentTime = Math.min(selected.seconds, player.duration);
  }

  player.ontimeupdate = () => {
    if (stopAtCue && Number.isFinite(selected?.seconds) && player.currentTime >= selected.seconds) jump();
  };

  function renderEditor() {
    editor.hidden = !parent && world === 'mirror';
    $('formTitle').textContent = parent ? '录制回答' : world === 'future' ? '给未来留言' : '记录此刻';
    $('notesLabel').textContent = world === 'future' && !parent ? '期待与预期回复' : '事情与触动';
    $('questionFields').hidden = Boolean(parent);
    $('camera').textContent = stream ? '关闭摄像头' : '打开摄像头';
    $('record').textContent = recorder ? '结束录像' : '开始录像';
    $('record').disabled = busy;
    $('camera').disabled = busy || Boolean(recorder);
    for (const id of ['save', 'cancel', 'file']) $(id).disabled = busy || Boolean(recorder);
  }

  function showDraft(video) {
    draft = video;
    if (draftUrl) URL.revokeObjectURL(draftUrl);
    draftUrl = video ? URL.createObjectURL(video) : null;
    live.srcObject = null;
    if (draftUrl) live.src = draftUrl;
    else live.removeAttribute('src');
    live.controls = Boolean(draftUrl);
    live.muted = !draftUrl;
  }

  async function cameraOn() {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('录像需要 HTTPS 或 localhost，可改用导入视频');
    }
    stream ??= await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: true });
    live.removeAttribute('src');
    live.srcObject = stream;
    live.controls = false;
    live.muted = true;
    await live.play();
  }

  function cameraOff() {
    stream?.getTracks().forEach(track => track.stop());
    stream = null;
    showDraft(draft);
  }

  function hasDraft() {
    return draft || ['title', 'notes', 'question', 'seconds', 'due'].some(id => $(id).value);
  }

  function clearEditor() {
    parent = null;
    editor.reset();
    showDraft(null);
  }

  for (const tab of document.querySelectorAll('nav button')) {
    tab.onclick = () => {
      if (world === tab.dataset.world) return;
      if (busy || recorder || hasDraft()) return status('请先保存或取消当前草稿');
      world = tab.dataset.world;
      for (const button of document.querySelectorAll('nav button')) {
        button.setAttribute('aria-pressed', String(button === tab));
      }
      renderEditor();
      render();
    };
  }

  $('query').oninput = render;
  $('cue').onclick = jump;
  $('review').onclick = () => run(() => show(entries.find(item => item.parent === selected.id)));
  $('original').onclick = () => run(() => show(entries.find(item => item.id === selected.parent)));

  $('reply').onclick = () => {
    if (busy || recorder || hasDraft()) return status('请先保存或取消当前草稿');
    if (!selected?.question || journalEntries.isAnswerLocked(selected, Date.now())) return;
    player.pause();
    parent = selected;
    $('title').value = '回答 · ' + selected.title.slice(0, 100);
    renderEditor();
    $('title').focus();
  };

  $('camera').onclick = () => run(async () => {
    if (busy || recorder) return;
    busy = true;
    renderEditor();
    try {
      if (stream) cameraOff();
      else await cameraOn();
    } catch (error) {
      cameraOff();
      throw error;
    } finally {
      busy = false;
      renderEditor();
    }
  });

  $('record').onclick = () => run(async () => {
    if (busy) return;
    if (recorder) {
      if (recorder.state !== 'inactive') recorder.stop();
      return;
    }
    if (draft) throw new Error('请先保存或取消当前视频草稿');
    if (typeof MediaRecorder === 'undefined') throw new Error('当前浏览器可改用导入视频');
    busy = true;
    renderEditor();
    try {
      await cameraOn();
      const capture = new MediaRecorder(stream);
      const chunks = [];
      let failed = false;
      capture.ondataavailable = event => {
        if (event.data.size) chunks.push(event.data);
      };
      capture.onerror = () => {
        failed = true;
        status('录像中断，请重试');
      };
      capture.onstop = () => {
        recorder = null;
        cameraOff();
        if (!failed && chunks.length) {
          showDraft(new Blob(chunks, { type: capture.mimeType || chunks[0].type }));
          status('录像完成，可以预览并保存');
        }
        renderEditor();
      };
      capture.start();
      recorder = capture;
      status('正在录像');
    } catch (error) {
      cameraOff();
      throw error;
    } finally {
      busy = false;
      renderEditor();
    }
  });

  $('file').onchange = () => {
    const file = $('file').files[0];
    if (!file) return;
    if (file.type && !file.type.startsWith('video/')) {
      $('file').value = '';
      return status('请选择视频文件');
    }
    cameraOff();
    showDraft(file);
  };

  $('cancel').onclick = () => {
    cameraOff();
    clearEditor();
    renderEditor();
    status('已取消草稿');
  };

  editor.onsubmit = event => {
    event.preventDefault();
    return run(async () => {
      if (busy || recorder) return;
      const title = $('title').value.trim();
      if (!title || !draft?.size) throw new Error('请填写标题，并录像或导入视频');
      if (journalEntries.isAnswerLocked(parent, Date.now())) throw new Error('这条提问还未开放回答');

      const entry = journalEntries.create({
        world,
        parent,
        title,
        notes: $('notes').value,
        question: $('question').value,
        seconds: $('seconds').value,
        due: $('due').value,
        created: Date.now(),
        newId: () => crypto.randomUUID()
      });

      busy = true;
      renderEditor();
      try {
        await journalStore.saveRecord(entry, draft);
        cameraOff();
        clearEditor();
        await refresh();
        await show(entry);
        status('视频已保存');
      } finally {
        busy = false;
        renderEditor();
      }
    });
  };

  window.addEventListener('focus', () => run(refresh));
  window.addEventListener('pagehide', () => stream?.getTracks().forEach(track => track.stop()));
  setInterval(updateDetails, 1000);
  renderEditor();
  run(refresh);
})();
