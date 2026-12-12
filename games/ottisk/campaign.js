'use strict';

// The redesigned campaign starts fresh. Leave v2 intact as evidence for BLUE ONE.
const campaignStorageKey = 'ottisk-campaign-v3';
const acts = ['Внутри станка', 'Живой след', 'За краем листа'];
const chapters = [
  [1, 0, 'Противовес', 'Толкните груз в гнездо. Для узкого прохода сбросьте чернила.', '#626c52', 49, .68, [0, null, 7, null, 3, null, 7, null]],
  [2, 0, 'Ушко', 'Перекатите шпульку в дальнее гнездо, затем верните её на место.', '#446976', 55, .59, [0, 5, null, 7, null, 5, 2, null]],
  [3, 0, 'Разрыв', 'Оставьте чернила между контактами, чтобы замкнуть цепь.', '#675b65', 46.25, .46, [0, null, 6, 7, null, 12, 6, null]],
  [7, 1, 'Мокрое место', 'Обойдите размокшую бумагу по сухому краю.', '#396d68', 49, .76, [0, null, 2, null, 7, 9, null, 2]],
  [9, 1, 'Чужой след', 'Поднимите прижим и освободите каплю.', '#805653', 65.41, .66, [0, null, 4, 7, null, 12, 7, null]],
  [10, 1, 'Вдвоём', 'Встаньте на плиту, чтобы спутник прошёл через прорезь.', '#4a6b61', 65.41, .52, [0, 4, null, 7, 12, null, 7, 4]],
  [11, 1, 'Между слоями', 'Перейдите на изнанку листа и откройте проход спутнику.', '#50597e', 46.25, .63, [0, 7, null, 3, -2, null, 5, null]],
  [12, 2, 'Подача', 'Дождитесь просвета между роликами.', '#7c6641', 58.27, .45, [0, 2, 4, null, 7, 9, null, 12]],
  [13, 2, 'Прочистка', 'Запас в резервуаре поможет пройти сквозь тягу.', '#3d6a72', 41.2, .54, [0, null, -2, 0, null, 3, -2, null]],
  [15, 2, 'Ошибка остаётся', 'Откройте прижим и выведите капли из-под него.', '#684d61', 51.91, .56, [0, 3, 7, 10, null, 12, 10, 7]],
  [16, 2, 'Поле', 'Доведите спутников до края листа.', '#5e7048', 73.42, .76, [0, 4, 7, null, 12, 11, 7, 4]],
].map(([number, act, title, instruction, color, root, step, notes], index) => ({
  number, act, title, instruction, color, cue: {root, step, notes},
  index, url: 'level' + number + '.html',
}));
const chapterByNumber = new Map(chapters.map(chapter => [chapter.number, chapter]));

function campaignProgress() {
  try {
    const data = JSON.parse((window.BLUE_GAME_STORAGE ?? localStorage).getItem(campaignStorageKey) || '{}');
    const completed = Array.isArray(data?.completed) ? [...new Set(data.completed.filter(number => chapterByNumber.has(number)))] : [];
    const resume = chapters.findIndex(chapter => chapter.number >= data?.last);
    const furthestClear = Math.max(-1, ...completed.map(number => chapterByNumber.get(number).index));
    const unlocked = Math.min(chapters.length - 1, Math.max(resume, furthestClear + 1));
    return {unlocked, completed, started: data?.started === true || resume >= 0 || completed.length > 0};
  } catch {
    return {unlocked: 0, completed: [], started: false};
  }
}

function saveChapter(number, complete = false) {
  const chapter = chapterByNumber.get(number);
  if (!chapter) return;
  const progress = campaignProgress();
  if (complete && !progress.completed.includes(number)) progress.completed.push(number);
  if (complete) window.BLUE_AURA?.claim('chapter:' + number, 1);
  const index = Math.min(chapters.length - 1, Math.max(progress.unlocked, chapter.index + Number(complete)));
  const data = {last: chapters[index].number, completed: progress.completed, started: true};
  try {(window.BLUE_GAME_STORAGE ?? localStorage).setItem(campaignStorageKey, JSON.stringify(data));} catch {}
}

function readPreference(key, fallback) {
  try {return (window.BLUE_GAME_STORAGE??localStorage).getItem('ottisk-' + key) ?? fallback;} catch {return fallback;}
}

function writePreference(key, value) {
  try {(window.BLUE_GAME_STORAGE??localStorage).setItem('ottisk-' + key, value);} catch {}
  if (key === 'less-motion') document.documentElement.toggleAttribute('data-quiet-motion', value === '1');
}

document.documentElement.toggleAttribute('data-quiet-motion', readPreference('less-motion', '0') === '1');
