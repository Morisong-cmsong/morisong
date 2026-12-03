import {configured,seoulDate,signIn,publish,readManagePage,removePublished} from './journal-store.js?v=20261203-login2';

const $=id=>document.getElementById(id);
const signin=$('journal-signin'), workspace=$('journal-workspace');
const login=$('journal-login'), sessionBar=$('journal-session'), loginStatus=$('login-status');
const editor=$('post-editor'), status=$('editor-status');
const title=$('post-title'), body=$('post-body'), button=$('publish-post'), reset=$('new-draft');
const key='morisong-journal-draft-v1';
const manage=$('journal-manage'), manageList=$('manage-list'), manageStatus=$('manage-status');
const refresh=$('manage-refresh');
const pageSize=20;
let page=0, listEpoch=0, listBusy=false;
let session=null, expiryTimer, pending=false, id;
const showSession=(next)=>{
  session=next;clearTimeout(expiryTimer);
  signin.hidden=!!session;
  workspace.hidden=!session;
  $('journal-email').disabled=!configured;
  $('journal-password').disabled=!configured;
  login.querySelector('button').disabled=!configured;
  sessionBar.hidden=!session;
  button.disabled=!session || pending;
  $('journal-password').value='';
  manage.hidden=!session;
  if (session) void managePage(0);
  else {listEpoch++;listBusy=false;refresh.disabled=false;manageList.replaceChildren();manageStatus.textContent='';}
  if (session) expiryTimer=setTimeout(()=>{
    showSession(null);loginStatus.textContent='로그인이 만료됐어요. 초안은 그대로예요.';
  },Math.max(1,session.expires-Date.now()));
};
const showPreview=()=>{
  $('preview-title').textContent=title.value.trim() || '제목 미리보기';
  $('preview-body').textContent=body.value.trim() || '본문을 쓰면 여기에 나타납니다.';
  $('preview-date').dateTime=$('preview-date').textContent=seoulDate();
};
const newId=()=>crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint8Array(16)),(b,i)=>
  (i===4||i===6||i===8||i===10?'-':'')+(i===6?(b&15)|64:i===8?(b&63)|128:b).toString(16).padStart(2,'0')
).join('');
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
loginStatus.textContent=configured?'':'로그인에 필요한 설정을 불러오지 못했어요. 잠시 후 새로고침해 주세요.';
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
    if(session) void managePage(0);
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

refresh.addEventListener('click',()=>{if(!listBusy)void managePage(page);});
async function managePage(number, success='') {
  const active=session;
  if (!active) return;
  const run=++listEpoch;
  listBusy=true;refresh.disabled=true;
  manageStatus.textContent=success || '게시한 글을 불러오는 중이에요…';
  manageList.querySelectorAll('button').forEach(b=>{b.disabled=true;});
  try {
    const rows=await readManagePage(active.access,number*pageSize,pageSize+1);
    if(run!==listEpoch || session!==active) return;
    if (!rows.length && number>0) {void managePage(number-1,success);return;}
    page=number;
    const blocks=rows.slice(0,pageSize).map(post=>{
      const item=document.createElement('article');item.className='editor-preview';
      const title=document.createElement('h3');title.textContent=post.title;
      const date=document.createElement('time');date.dateTime=post.published_at;
      date.textContent=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',dateStyle:'medium',timeStyle:'short'}).format(new Date(post.published_at));
      const summary=document.createElement('p');summary.className='journal-body';
      const excerpt=Array.from(post.body.trim());summary.textContent=excerpt.slice(0,120).join('')+(excerpt.length>120?'…':'');
      const del=document.createElement('button');del.type='button';del.className='journal-button';del.textContent='삭제';
      del.setAttribute('aria-label','삭제: '+post.title);
      del.addEventListener('click',async ()=>{
        if(listBusy || session!==active || !window.confirm('‘'+post.title+'’ 글을 삭제할까요? 홈페이지에서도 내려가며 되돌릴 수 없어요.'))return;
        listBusy=true;refresh.disabled=true;manageList.querySelectorAll('button').forEach(b=>{b.disabled=true;});
        manageStatus.textContent='글을 삭제하고 있어요…';
        try {
          await removePublished(active.access,post.id);
          if(session===active){item.remove();void managePage(page,'글을 삭제했어요.');}
        } catch(error) {
          if(session!==active)return;
          if(error.status===401){showSession(null);loginStatus.textContent='로그인이 만료됐어요. 다시 로그인해 주세요.';return;}
          manageStatus.textContent='삭제를 확인하지 못했어요. 목록을 새로고침한 뒤 다시 시도해 주세요.';
          listBusy=false;refresh.disabled=false;manageList.querySelectorAll('button').forEach(b=>{b.disabled=false;});
        }
      });
      item.append(title,date,summary,del);return item;
    });
    const pager=document.createElement('div');pager.className='journal-actions';
    for(const [available,target,label] of [[number>0,number-1,'이전'],[rows.length>pageSize,number+1,'다음']]){
      if(!available)continue;
      const control=document.createElement('button');control.type='button';control.className='journal-button';control.textContent=label;
      control.addEventListener('click',()=>{if(!listBusy)void managePage(target);});pager.append(control);
    }
    manageList.replaceChildren(...blocks,pager);
    manageStatus.textContent=success || (blocks.length?'': '아직 게시한 글이 없어요.');
  } catch(error) {
    if(run!==listEpoch || session!==active)return;
    if(error.status===401){showSession(null);loginStatus.textContent='로그인이 만료됐어요. 다시 로그인해 주세요.';return;}
    manageStatus.textContent=success ? success+' 목록을 불러오지 못했어요.' : '게시한 글 목록을 불러오지 못했어요.';
  } finally {
    if(run===listEpoch && session===active){listBusy=false;refresh.disabled=false;manageList.querySelectorAll('button').forEach(b=>{b.disabled=false;});}
  }
}
