import {configured,seoulDate,signIn,publish} from './journal-store.js';

const $=id=>document.getElementById(id);
const login=$('journal-login'), sessionBar=$('journal-session'), loginStatus=$('login-status');
const editor=$('post-editor'), status=$('editor-status');
const title=$('post-title'), body=$('post-body'), button=$('publish-post'), reset=$('new-draft');
const key='morisong-journal-draft-v1';
let session=null, expiryTimer, pending=false, id;
const showSession=(next)=>{
  session=next;clearTimeout(expiryTimer);
  login.hidden=!!session || !configured;
  sessionBar.hidden=!session;
  button.disabled=!session || pending;
  $('journal-password').value='';
  if (session) expiryTimer=setTimeout(()=>{
    showSession(null);loginStatus.textContent='로그인이 만료됐어요. 초안은 그대로예요.';
  },Math.max(1,session.expires-Date.now()));
};
const showPreview=()=>{
  $('preview-title').textContent=title.value.trim() || '제목 미리보기';
  $('preview-body').textContent=body.value.trim() || '본문을 쓰면 여기에 나타납니다.';
  $('preview-date').dateTime=$('preview-date').textContent=seoulDate();
};
const newId=()=>crypto.randomUUID();
try {
  const saved=JSON.parse(localStorage.getItem(key)||'{}');
  if (typeof saved?.title==='string') title.value=saved.title;
  if (typeof saved?.body==='string') body.value=saved.body;
  if (/^[0-9a-f-]{36}$/i.test(saved?.id||'')) id=saved.id;
} catch {}
id ||= newId();
const saveDraft=()=>{
  try {
    localStorage.setItem(key,JSON.stringify({id,title:title.value,body:body.value}));
    return true;
  } catch {return false;}
};
showPreview();showSession(null);
if (!configured) loginStatus.textContent='게시 연결을 준비 중이에요. 초안은 작성할 수 있어요.';
editor.addEventListener('input',()=>{
  id=newId();showPreview();
  status.textContent=saveDraft()?'이 브라우저에 초안을 저장했어요.':'초안을 저장하지 못했어요. 새로고침하기 전에 내용을 복사해 주세요.';
});
login.addEventListener('submit',async event=>{
  event.preventDefault();
  const account=$('journal-email'), password=$('journal-password'), submit=login.querySelector('button');
  if (submit.disabled || !configured) return;
  submit.disabled=true;loginStatus.textContent='로그인 중이에요…';
  try {
    showSession(await signIn(account.value.trim(),password.value));
    loginStatus.textContent='';title.focus();
  } catch {
    password.value='';loginStatus.textContent='로그인하지 못했어요. 이메일과 비밀번호를 확인하고 다시 시도해 주세요.';
  } finally {submit.disabled=false;}
});
$('journal-logout').addEventListener('click',()=>{
  if (pending) return;
  showSession(null);loginStatus.textContent='로그아웃했어요.';
});
editor.addEventListener('submit',async event=>{
  event.preventDefault();
  if (!session || pending) return;
  const draft={id,title:title.value.trim(),body:body.value.trim()};
  if (!draft.title || !draft.body) {status.textContent='제목과 본문을 입력해 주세요.';return;}
  if (!window.confirm('이 글을 홈페이지에 공개할까요?')) return;
  pending=true;button.disabled=reset.disabled=true;title.readOnly=body.readOnly=true;
  status.textContent='게시 중이에요…';
  try {
    await publish(session.access,draft);
    editor.reset();id=newId();showPreview();
    try {localStorage.removeItem(key);} catch {}
    status.replaceChildren('게시했어요. ');
    const link=document.createElement('a');link.href='./#journal-heading';link.textContent='모리의 글에서 확인하기';status.append(link);
  } catch (error) {
    if(error.status===401) showSession(null);
    status.textContent=error.status===401?'로그인이 만료됐어요. 다시 로그인해 주세요.':
      error.status===403?'이 계정에 게시 권한이 없어요. 초안은 지우지 않았어요.':'게시를 확인하지 못했어요. 초안을 그대로 두었으니 다시 시도해 주세요.';
  } finally {pending=false;button.disabled=!session;reset.disabled=false;title.readOnly=body.readOnly=false;}
});
reset.addEventListener('click',()=>{
  if ((title.value || body.value) && !window.confirm('이 브라우저에 저장된 초안을 지울까요?')) return;
  editor.reset();id=newId();showPreview();
  try {localStorage.removeItem(key);} catch {}
  status.textContent='새 초안을 시작할 수 있어요.';title.focus();
});
