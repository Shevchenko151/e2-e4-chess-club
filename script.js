const menuButton = document.querySelector('.menu-toggle');
const nav = document.querySelector('.nav');

menuButton.addEventListener('click', () => {
  const isOpen = nav.classList.toggle('open');
  menuButton.setAttribute('aria-expanded', isOpen);
  menuButton.textContent = isOpen ? '×' : '☰';
});
nav.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
  nav.classList.remove('open');
  menuButton.setAttribute('aria-expanded', 'false');
  menuButton.textContent = '☰';
}));
document.getElementById('year').textContent = new Date().getFullYear();

const CLUB_EMAIL = 'mihanoshina88@mail.ru';
const fallback = {
  title: 'Твой следующий ход — к победе!',
  intro: 'Открой для себя мир шахмат: учись думать стратегически, находи единомышленников и становись сильнее с каждой партией.',
  teacher: 'Шевченко Светлана Николаевна',
  teacherRole: 'Руководитель шахматного кружка',
  days: ['СРЕДА', 'ПЯТНИЦА'], time: '16:00–17:30', room: '304',
  announcement: 'Приходи знакомиться с шахматами, тренироваться и находить новых друзей.',
  poster: 'assets/poster.jpg'
};

function applyContent(data) {
  const c = { ...fallback, ...(data || {}) };
  const heroTitle = document.querySelector('.hero h1');
  heroTitle.textContent = c.title;
  document.querySelector('.hero .lead').textContent = c.intro;
  document.querySelectorAll('.day-name').forEach((el, i) => el.textContent = c.days[i] || fallback.days[i]);
  document.querySelectorAll('.day strong').forEach(el => el.textContent = c.time);
  document.querySelector('.place strong').textContent = `Кабинет ${c.room}`;
  document.querySelector('.join-detail').innerHTML = `♟ ${c.days.join(' и ').toLowerCase()} · ${escapeHTML(c.time)} · кабинет ${escapeHTML(c.room)}`;
  document.querySelector('.poster-copy p:not(.eyebrow)').textContent = c.announcement;
  document.querySelector('.poster-section img').src = c.poster || fallback.poster;
  document.querySelector('.poster-section img').alt = 'Афиша шахматного кружка E2-E4';
  let teacher = document.getElementById('clubTeacher');
  if (!teacher) {
    teacher = document.createElement('p'); teacher.id = 'clubTeacher';
    teacher.style.cssText = 'text-align:center;color:#aab8ca;font-size:12px;margin:12px 0 0';
    document.querySelector('.schedule-panel').after(teacher);
  }
  teacher.textContent = `${c.teacher} — ${c.teacherRole}`;
}
function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
}

async function loadClubContent() {
  if (!window.supabase || !window.SUPABASE_URL || window.SUPABASE_URL.startsWith('ВСТАВЬ')) return;
  try {
    const client = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
    const { data, error } = await client.from('site_content').select('content').eq('id', 1).single();
    if (!error && data?.content) applyContent(data.content);
  } catch (error) { console.warn('Не удалось загрузить обновления сайта:', error); }
}
loadClubContent();

document.getElementById('joinForm').addEventListener('submit', event => {
  event.preventDefault();
  const data = new FormData(event.currentTarget);
  const subject = encodeURIComponent('Заявка в шахматный кружок E2-E4');
  const body = encodeURIComponent(`Здравствуйте! Хочу записаться в шахматный кружок E2-E4.\n\nИмя: ${data.get('name')}\nГруппа: ${data.get('group') || 'Не указана'}\nКонтакт: ${data.get('contact')}\nУровень: ${data.get('level')}\n`);
  document.getElementById('formMessage').textContent = 'Открываем почтовую программу для отправки заявки.';
  window.location.href = `mailto:${CLUB_EMAIL}?subject=${subject}&body=${body}`;
});
