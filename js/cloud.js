import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL = 'https://slysexgdfbmzajaoeqss.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_FmgxRA0-WuGe_lu59sJW-w_XFZQFQNu';

let supabase = null;
let currentUser = null;
let syncTimer = null;

export function isCloudConfigured() {
  return SUPABASE_ANON_KEY && !SUPABASE_ANON_KEY.startsWith('TU_');
}

export function initCloud(onUserChange) {
  if (!isCloudConfigured()) {
    onUserChange?.(null);
    return;
  }
  supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

  supabase.auth.getSession().then(({ data }) => {
    currentUser = data?.session?.user || null;
    onUserChange?.(currentUser);
  });

  supabase.auth.onAuthStateChange((_event, session) => {
    currentUser = session?.user || null;
    onUserChange?.(currentUser);
  });
}

export function getCloudUser() {
  return currentUser;
}

export async function loginCloud(email, password) {
  if (!supabase) throw new Error('Supabase no está configurado en js/cloud.js');
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password
  });
  if (error) throw error;
  currentUser = data.user;
  return data.user;
}

export async function registerCloud(email, password) {
  if (!supabase) throw new Error('Supabase no está configurado en js/cloud.js');
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password
  });
  if (error) throw error;
  currentUser = data.user;
  return data.user;
}

export async function logoutCloud() {
  if (!supabase) return;
  await supabase.auth.signOut();
  currentUser = null;
}

export async function pushSaveToCloud(payload) {
  if (!supabase || !currentUser) return false;
  const { error } = await supabase
    .from('poketeam_saves')
    .upsert({
      user_id: currentUser.id,
      profile: payload.profile,
      run: payload.run,
      updated_at: payload.updatedAt || Date.now()
    }, { onConflict: 'user_id' });

  if (error) throw error;
  return true;
}

export function scheduleCloudSync(payload) {
  if (!supabase || !currentUser) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    pushSaveToCloud(payload).catch(err => console.warn('Error sincronizando en la nube:', err));
  }, 1200);
}

export async function pullSaveFromCloud() {
  if (!supabase || !currentUser) return null;
  const { data, error } = await supabase
    .from('poketeam_saves')
    .select('profile, run, updated_at')
    .eq('user_id', currentUser.id)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;
  return {
    profile: data.profile,
    run: data.run,
    updatedAt: data.updated_at || 0
  };
}
