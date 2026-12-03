(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const valid = (p) => p && typeof p.title === 'string' && p.title.trim().length &&
    typeof p.body === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.date);
  async function loadPosts() {
    const response = await fetch('./posts.json', {cache: 'no-store'});
    if (!response.ok) throw new Error('Could not load posts');
    const data = await response.json();
    if (!Array.isArray(data) || !data.every(valid)) throw new Error('Invalid posts file');
    return data;
  }
  const list = $('journal-list');
  if (list) {
    loadPosts().then((posts) => {
      if (!posts.length) return;
      const cards = [...posts].reverse().sort((a,b) => b.date.localeCompare(a.date)).map((post) => {
        const box = document.createElement('details');
        const title = document.createElement('summary');
        const strong = document.createElement('strong');
        const date = document.createElement('time');
        const body = document.createElement('p');
        strong.textContent = post.title;
        date.dateTime = date.textContent = post.date;
        body.className = 'journal-body';
        body.textContent = post.body;
        title.append(strong, date);
        box.append(title, body);
        return box;
      });
      list.replaceChildren(...cards);
    }).catch(() => { list.textContent = '글 목록을 불러오지 못했어요. 잠시 후 새로고침해 주세요.'; });
  }

  const form = $('post-editor');
  if (!form) return;
  const fieldTitle = $('post-title'), fieldBody = $('post-body');
  const key = 'morisong-journal-draft-v1';
  const status = $('editor-status'), output = $('publish-data'), area = $('publish-area');
  const date = () => new Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const draft = () => ({title:fieldTitle.value.trim(),body:fieldBody.value.trim()});
  function preview() {
    const post = draft();
    $('preview-title').textContent = post.title || '제목 미리보기';
    $('preview-body').textContent = post.body || '본문을 쓰면 여기에 나타납니다.';
    $('preview-date').dateTime = $('preview-date').textContent = date();
  }
  try {
    const old = JSON.parse(localStorage.getItem(key) || '{}');
    if (old && typeof old.title === 'string') fieldTitle.value = old.title;
    if (old && typeof old.body === 'string') fieldBody.value = old.body;
  } catch {}
  preview();
  form.addEventListener('input', () => {
    area.hidden = true;
    output.value = '';
    preview();
    try {
      localStorage.setItem(key, JSON.stringify({title:fieldTitle.value,body:fieldBody.value}));
      status.textContent = '이 브라우저에 초안을 저장했어요. 아직 공개되지 않았어요.';
    } catch { status.textContent = '이 브라우저에 초안을 저장할 수 없어요.'; }
  });
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const post = draft();
    if (!post.title || !post.body) {status.textContent = '제목과 본문을 모두 입력해 주세요.';return;}
    const button = $('prepare-post');
    form.querySelectorAll('input,textarea').forEach((field) => {field.readOnly = true;});
    button.disabled = true; area.hidden = true; status.textContent = '기존 글 목록을 확인하고 있어요…';
    try {
      const posts = await loadPosts();
      const duplicate = posts.some(p => p.title === post.title && p.body === post.body);
      output.value = JSON.stringify(duplicate ? posts : [...posts, {...post,date:date()}],null,2) + '\n';
      area.hidden = false;
      status.textContent = duplicate ? '같은 제목과 본문의 글이 이미 있어요. 중복해서 추가하지 않았어요.' : '게시용 내용을 준비했어요. GitHub에서 저장하기 전에는 공개되지 않아요.';
      output.focus();
    } catch { status.textContent = '기존 글 목록을 읽을 수 없어 게시 파일을 만들지 않았어요. 새로고침 후 다시 시도해 주세요.'; }
    finally {button.disabled = false;form.querySelectorAll('input,textarea').forEach((field) => {field.readOnly = false;});}
  });
  $('copy-posts').addEventListener('click', async () => {
    try {await navigator.clipboard.writeText(output.value);status.textContent = '복사했어요. GitHub에서 기존 파일 내용을 전부 선택하고 붙여넣으세요.';}
    catch {output.focus();output.select();status.textContent = '자동 복사가 되지 않아 내용을 선택했어요. 직접 복사해 주세요.';}
  });
  $('new-draft').addEventListener('click', () => {
    if ((fieldTitle.value || fieldBody.value) && !window.confirm('이 브라우저에 저장된 초안을 지울까요? 공개된 글은 그대로 남습니다.')) return;
    form.reset();
    area.hidden = true;
    output.value = '';
    try { localStorage.removeItem(key); } catch {}
    status.textContent = '새 초안을 시작할 수 있어요.';
    preview();
    fieldTitle.focus();
  });
})();
