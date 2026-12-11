const configured =
  window.SUPABASE_URL &&
  window.SUPABASE_ANON_KEY &&
  !window.SUPABASE_URL.startsWith('ВСТАВЬ') &&
  !window.SUPABASE_ANON_KEY.startsWith('ВСТАВЬ');

const loginBox = document.getElementById('loginBox');
const editorBox = document.getElementById('editorBox');
const loginStatus = document.getElementById('loginStatus');
const saveStatus = document.getElementById('saveStatus');
let db;
let currentContent = {};

if (configured && window.supabase) {
  db = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
  db.auth.getSession().then(async ({ data, error }) => {
    if (error) {
      loginStatus.textContent = 'Не удалось проверить сессию: ' + error.message;
      return;
    }
    if (data.session) await showEditor();
  });
} else {
  loginStatus.textContent = 'Не настроено подключение. Проверьте supabase-config.js.';
  document.querySelector('#loginForm button').disabled = true;
}

document.getElementById('loginForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!db) return;
  loginStatus.textContent = 'Проверяем данные…';
  const { error } = await db.auth.signInWithPassword({
    email: document.getElementById('email').value.trim(),
    password: document.getElementById('password').value
  });
  if (error) {
    loginStatus.textContent = 'Ошибка входа: ' + error.message;
    return;
  }
  await showEditor();
});

async function showEditor() {
  const { data: { session } } = await db.auth.getSession();
  if (!session) return;

  // Проверка прав выполняется в Supabase, а не только в браузере.
  const { data: isAdmin, error: roleError } = await db.rpc('is_site_admin');
  if (roleError || isAdmin !== true) {
    await db.auth.signOut();
    loginStatus.textContent = 'У этой учётной записи нет прав администратора сайта.';
    loginBox.classList.remove('hidden');
    editorBox.classList.add('hidden');
    return;
  }

  loginBox.classList.add('hidden');
  editorBox.classList.remove('hidden');

  const { data, error } = await db
    .from('site_content')
    .select('content')
    .eq('id', 1)
    .single();

  if (error) {
    saveStatus.textContent = 'Не удалось загрузить данные: ' + error.message;
    return;
  }

  currentContent = data.content || {};
  const form = document.getElementById('contentForm');
  const values = {
    ...currentContent,
    day1: currentContent.days?.[0] || '',
    day2: currentContent.days?.[1] || ''
  };
  for (const [name, value] of Object.entries(values)) {
    if (form.elements[name]) form.elements[name].value = value ?? '';
  }
}

document.getElementById('contentForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  saveStatus.textContent = 'Сохраняем…';

  const form = new FormData(event.currentTarget);
  const content = {
    ...currentContent,
    title: String(form.get('title') || '').trim(),
    intro: String(form.get('intro') || '').trim(),
    teacher: String(form.get('teacher') || '').trim(),
    teacherRole: String(form.get('teacherRole') || '').trim(),
    days: [
      String(form.get('day1') || '').trim(),
      String(form.get('day2') || '').trim()
    ],
    time: String(form.get('time') || '').trim(),
    room: String(form.get('room') || '').trim(),
    announcement: String(form.get('announcement') || '').trim()
  };

  const file = document.getElementById('posterFile').files[0];
  if (file) {
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      saveStatus.textContent = 'Выберите изображение JPG, PNG или WebP.';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      saveStatus.textContent = 'Размер афиши не должен превышать 5 МБ.';
      return;
    }

    const ext = file.type === 'image/jpeg' ? 'jpg' : file.type.split('/')[1];
    const path = `poster-${Date.now()}.${ext}`;
    const { error: uploadError } = await db.storage
      .from('club-media')
      .upload(path, file, { upsert: false, contentType: file.type });

    if (uploadError) {
      saveStatus.textContent = 'Ошибка загрузки афиши: ' + uploadError.message;
      return;
    }
    const { data: publicUrl } = db.storage.from('club-media').getPublicUrl(path);
    content.poster = publicUrl.publicUrl;
  }

  const { error } = await db
    .from('site_content')
    .upsert({ id: 1, content, updated_at: new Date().toISOString() });

  if (error) {
    saveStatus.textContent = 'Ошибка сохранения: ' + error.message;
    return;
  }

  currentContent = content;
  saveStatus.textContent = 'Готово! Изменения сохранены. Обновите главную страницу сайта.';
});

document.getElementById('logoutBtn').addEventListener('click', async () => {
  if (db) await db.auth.signOut();
  editorBox.classList.add('hidden');
  loginBox.classList.remove('hidden');
  loginStatus.textContent = 'Вы вышли из панели преподавателя.';
});
