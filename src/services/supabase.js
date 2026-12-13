import { createClient } from '@supabase/supabase-js';
const env = import.meta.env;
const key = env.VITE_SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_ANON_KEY;
export const supabaseEnabled = Boolean(env.VITE_SUPABASE_URL && key);
export const supabase = supabaseEnabled ? createClient(env.VITE_SUPABASE_URL,key) : null;
const db = () => { if (!supabase) throw Error('Online services are not configured.'); return supabase; };
const unwrap = ({data,error}) => { if(error) throw error; return data; };
export async function getUser(){ return supabase ? unwrap(await db().auth.getUser()).user : null; }
export async function signIn(email){ return unwrap(await db().auth.signInWithOtp({email,options:{emailRedirectTo:location.origin+'/'}})); }
export async function signOut(){ return unwrap(await db().auth.signOut()); }
export async function getMyProfile(){ const u=await getUser(); return u ? unwrap(await db().from('profiles').select('*').eq('id',u.id).maybeSingle()) : null; }
export async function saveProfile(v){ const u=await getUser(); if(!u) throw Error('Sign in first.'); const profile={id:u.id,username:v.username.trim().toLowerCase(),display_name:v.display_name.trim(),city:v.city.trim(),region:v.region.trim().toUpperCase(),country:v.country.trim().toUpperCase(),warehouse:v.warehouse.trim(),public_profile:!!v.public_profile,open_to_work:!!v.public_profile&&!!v.open_to_work}; return unwrap(await db().from('profiles').upsert(profile).select().single()); }
export async function getLeaderboard({region=null,country=null,openToWork=false}={}){ return unwrap(await db().rpc('get_leaderboard',{p_region:region,p_country:country,p_open_to_work:openToWork,p_limit:100})); }
export async function getPublicProfile(username){ return unwrap(await db().rpc('get_player_profile',{p_username:username}))[0] || null; }
export function getProfileUrl(username){return new URL('/player/'+encodeURIComponent(username),location.origin).href;}
export async function submitScore(run){ const u=await getUser(); if(!u) throw Error('Sign in first.'); if(run.mode!=='shift'||!run.certificate?.hash||run.completed!==8||run.version!=='wj-shift-v2') throw Error('A completed signed v2 shift is required.'); if(new TextEncoder().encode(JSON.stringify(run.certificate)).length>5000000) throw Error('Replay too large.'); const payload={player_id:u.id,score:run.score,xp:run.xp,duration_seconds:Math.round(run.elapsedSeconds),completed_tasks:run.completed,violations:run.violations,mode:run.mode,task_version:run.version,replay:run.certificate,record_hash:run.certificate.hash}; const result=await db().from('shift_scores').insert(payload).select('id,verification_status').single(); if(result.error?.code==='23505') return unwrap(await db().from('shift_scores').select('id,verification_status').eq('player_id',u.id).eq('record_hash',payload.record_hash).single()); return unwrap(result); }
