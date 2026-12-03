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
  async function allPosts() {
    const local = await loadPosts();
    const cloud = await import('./journal-store.js');
    try {return {posts:[...local, ...await cloud.readPublished()], cloudFailed:false};}
    catch {return {posts:local, cloudFailed:true};}
  }
  const list = $('journal-list');
  if (list) {
    allPosts().then(({posts,cloudFailed}) => {
      if (!posts.length && !cloudFailed) return;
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
      if (cloudFailed) {
        const note = document.createElement('p');
        note.textContent = '새로 게시된 글을 불러오지 못했어요. 잠시 후 새로고침해 주세요.';
        cards.unshift(note);
      }
      list.replaceChildren(...cards);
    }).catch(() => { list.textContent = '글 목록을 불러오지 못했어요. 잠시 후 새로고침해 주세요.'; });
  }

})();
