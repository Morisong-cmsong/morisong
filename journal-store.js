import {base, publishableKey} from './journal-config.js?v=20261203-login2';

export const configured = /^https:\/\/[a-z0-9]+\.supabase\.co$/.test(base) &&
  /^sb_publishable_[A-Za-z0-9_-]+$/.test(publishableKey);
export const seoulDate = (d = new Date()) => new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Seoul', year:'numeric', month:'2-digit', day:'2-digit'
}).format(d);

async function request(path, {method='GET', access, data, prefer}={}) {
  if (!configured) throw new Error('Not configured');
  const headers = {apikey: publishableKey};
  if (access) headers.Authorization = 'Bearer '+access;
  if (data) headers['Content-Type'] = 'application/json';
  if (prefer) headers.Prefer = prefer;
  const response = await fetch(base+path,{method,headers,
    body: data ? JSON.stringify(data) : undefined,cache:'no-store',
    redirect:'error',signal:AbortSignal.timeout(12000)});
  if (!response.ok) throw Object.assign(new Error('Request failed'),{status:response.status});
  if (response.status === 204 || prefer === 'return=minimal') return null;
  return response.json();
}

export async function signIn(email,password) {
  const result = await request('/auth/v1/token?grant_type=password',{method:'POST',data:{email,password}});
  if (!result?.access_token || !result?.expires_in) throw new Error('No session');
  return {access:result.access_token, expires:Date.now()+result.expires_in*1000};
}

export async function publish(access,{id,title,body}) {
  try {
    await request('/rest/v1/journal_posts',{method:'POST',access,data:{id,title,body},prefer:'return=minimal'});
  } catch (error) {
    // The same draft ID may already exist if the first network reply was lost.
    if (error.status !== 409) throw error;
    const rows = await request('/rest/v1/journal_posts?select=title,body&id=eq.'+encodeURIComponent(id),{access});
    if (rows.length !== 1 || rows[0].title !== title || rows[0].body !== body) throw error;
  }
}

export async function readPublished() {
  if (!configured) return [];
  const posts = [];
  const pageSize = 100;
  for (let offset=0;;offset+=pageSize) {
    const page = await request('/rest/v1/journal_posts?select=title,body,published_at&order=published_at.asc,id.asc&limit='+pageSize+'&offset='+offset);
    if (!Array.isArray(page)) throw new Error('Invalid posts');
    posts.push(...page.map(({title,body,published_at})=>({title,body,date:seoulDate(new Date(published_at))})));
    if (page.length < pageSize) return posts;
  }
}

export async function readManagePage(access, offset=0, limit=20) {
  const rows = await request('/rest/v1/journal_posts?select=id,title,body,published_at&order=published_at.desc,id.desc&limit='+limit+'&offset='+offset,{access});
  if (!Array.isArray(rows)) throw new Error('Invalid list');
  return rows;
}

export async function removePublished(access,id) {
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) throw new Error('Invalid post');
  const removed=await request('/rest/v1/journal_posts?select=id&id=eq.'+encodeURIComponent(id),{method:'DELETE',access,prefer:'return=representation'});
  if (!Array.isArray(removed) || removed.length!==1 || removed[0].id!==id) throw new Error('Post not removed');
}
