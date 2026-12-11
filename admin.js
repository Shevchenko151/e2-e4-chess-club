const configured = window.SUPABASE_URL && !window.SUPABASE_URL.startsWith('ВСТАВЬ') && window.SUPABASE_ANON_KEY && !window.SUPABASE_ANON_KEY.startsWith('ВСТАВЬ');
const loginBox = document.getElementById('loginBox');
const editorBox = document.getElementById('editorBox');
const loginStatus = document.getElementById('loginStatus');
const saveStatus = document.getElementById('saveStatus');
let db;
let currentContent;

if (configured && window.supabase) {
  db = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
  db.auth.getSession().then(({ data }) => { if (data.session) showEditor(); });
} else {
  loginStatus.textContent = 'Сначала настройте supabase-config.js по инструкции в README.';
  document.querySelector('#loginForm button').disabled = true;
}

document.getElementById('loginForm').addEventListener('submit', async e => {
  e.preventDefault(); loginStatus.textContent = 'Проверяем данные…';
  const { error } = await db.auth.signInWithPassword({ email: document.getElementById('email').value, password: document.getElementById('password').value });
  if (error) { loginStatus.textContent = 'Ошибка входа: ' + error.message; return; }
  await showEditor();
});

async function showEditor() {
  const { data: { session } } = await db.auth.getSession();
  if (!session) return;
  loginBox.classList.add('hidden'); editorBox.classList.remove('hidden');
  const { data, error } = await db.from('site_content').select('content').eq('id', 1).single();
  if (error) { saveStatus.textContent = 'Не удалось загрузить данные: ' + error.message; return; }
  currentContent = data.content || {};
  const form = document.getElementById('contentForm');
  for (const [name, value] of Object.entries({ ...currentContent, day1: currentContent.days?.[0], day2: currentContent.days?.[1] })) {
    if (form.elements[name]) form.elements[name].value = value ?? '';
  }
}

document.getElementById('contentForm').addEventListener('submit', async e => {
  e.preventDefault(); saveStatus.textContent = 'Сохраняем…';
  const form = new FormData(e.currentTarget);
  const content = {
    ...currentContent,
    title: form.get('title').trim(), intro: form.get('intro').trim(),
    teacher: form.get('teacher').trim(), teacherRole: form.get('teacherRole').trim(),
    days: [form.get('day1').trim(), form.get('day2').trim()],
    time: form.get('time').trim(), room: form.get('room').trim(),
    announcement: form.get('announcement').trim()
  };
  const file = document.getElementById('posterFile').files[0];
  if (file) {
    const ext = file.name.split('.').pop().toLowerCase();
    const path = `poster-${Date.now()}.${ext}`;
    const { error: uploadError } = await db.storage.from('club-media').upload(path, file, { upsert: false, contentType: file.type });
    if (uploadError) { saveStatus.textContent = 'Ошибка загрузки афиши: ' + uploadError.message; return; }
    const { data } = db.storage.from('club-media').getPublicUrl(path);
    content.poster = data.publicUrl;
  }
  const { error } = await db.from('site_content').upsert({ id: 1, content, updated_at: new Date().toISOString() });
  if (error) { saveStatus.textContent = 'Ошибка сохранения: ' + error.message; return; }
  currentContent = content;
  saveStatus.textContent = 'Готово! Изменения сохранены. Обновите главную страницу сайта.';
});

document.getElementById('logoutBtn').addEventListener('click', async () => {
  await db.auth.signOut(); editorBox.classList.add('hidden'); loginBox.classList.remove('hidden');
});
