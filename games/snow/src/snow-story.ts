export type SnowChapter='journal'|'wind'|'record'|'sleep'|'sleeping'|'waking'|'clean'|'equip'|'approach'|'descent'|'river'|'crossing'|'crossed';
export type SnowCheckpoint=Exclude<SnowChapter,'sleeping'|'waking'|'crossing'>;
const key='knopik-snow-journey-v1';
const chapters:SnowCheckpoint[]=['journal','wind','record','sleep','clean','equip','approach','descent','river','crossed'];
export function loadSnowCheckpoint():SnowCheckpoint {
  try{
    const saved=localStorage.getItem(key) as SnowCheckpoint;
    if(chapters.includes(saved))return saved;
  }catch{/* Play is available with storage disabled. */}
  return 'journal';
}
export function saveSnowCheckpoint(chapter:SnowChapter){
  const next=chapter==='sleeping'?'sleep':chapter==='waking'?'clean':chapter==='crossing'?'river':chapter;
  try{localStorage.setItem(key,next);}catch{/* Continue the current journey. */}
}
export const chapterTask:Record<SnowChapter,string>={
  journal:'Прочитать журнал на столе в глубине хижины',wind:'Найти ветряк слева от хижины',record:'Вернуться в хижину и записать наблюдение',
  sleep:'Поспать до утра',sleeping:'',waking:'',clean:'Почистить лыжи',equip:'Надеть лыжи',
  approach:'Идти на восток к началу спуска',descent:'Спуститься к реке',river:'Перейти реку по льду',crossing:'Перейти реку по льду',crossed:'За рекой ждёт автобус до порта',
};

export const testPrologueStages=[
  ['approach','Начало на снежной тропе'],
  ['reveal','Конец тропы'],
  ['drift','Сугробы и густой лес'],
  ['gorge','Ущелье и поваленное дерево'],
  ['avalanche','Лавина в ущелье'],
  ['whiteout','Метель после ущелья'],
  ['shelter','Подход к хижине'],
  ['arrival','Вход в хижину'],
] as const;
export const testChapterStages=[
  ['journal','Журнал в хижине'],
  ['wind','Проверка ветра в метель'],
  ['record','Возвращение с наблюдением'],
  ['sleep','У кровати перед ночёвкой'],
  ['sleeping','Ночёвка'],
  ['waking','Пробуждение и выход из хижины'],
  ['clean','Чистка лыж'],
  ['equip','Надевание лыж'],
  ['approach','На лыжах к вершине'],
  ['descent','Начало спуска'],
  ['river','Берег ледяной реки'],
  ['crossing','На льду перед разломом'],
  ['crossed','Дальний берег реки'],
] as const satisfies readonly [SnowChapter,string][];
export type SnowTestStage=`intro:${typeof testPrologueStages[number][0]}`|`chapter:${typeof testChapterStages[number][0]}`;
