import {useState} from 'react';
import {testPrologueStages,testChapterStages,type SnowTestStage} from '../src/snow-story';
import {Icon} from './pixel-ui';

const groups=[
  ['Вступление','intro',testPrologueStages],
  ['Северный перевал','chapter',testChapterStages],
  ['Путь на Корду','passage',[['port','Автобус и морской переход']]],
  ['01 · Три вспышки','storm',[
    ['call','Рация на берегу'],['run','Дорога к пирсу'],['pier','Завалы на пирсе'],
    ['signal','Сигнальные огни'],['arrival','Прибытие «Четверга»']]],
  ['02 · Стук в чаще','patrol',[
    ['gift','Взять старый пистолет'],['road','Дорога в лес'],['fight','Лесной дозор'],
    ['recover','Забрать аптечку'],['bottle','Найти бутылку'],['ignite','Поджечь хижину'],['burn','Пожар в поселении'],['done','После пожара']]],
  ['03 · До рассвета','watch',[
    ['search','Сигнал бедствия'],['aid','Красный дым'],['tow','Спасти Яна'],['pass','Дорога на перевал'],
    ['fight','Оборона генератора'],['cell','Вызов экипажа'],['tower','Путь к маяку'],
    ['lens','Северный маяк'],['pilot','Шлюпка среди рифов'],['home','Возвращение в гавань'],['done','Свободная игра']]]
] as const;
const ids=groups.flatMap(([,prefix,items])=>items.map(([id])=>prefix+':'+id));
const search=new URLSearchParams(location.search);
const requested=search.get('stage')??(search.get('mission')==='2'?'patrol:gift':'');
export const selection=ids.includes(requested)?requested:'';
export const snowStage=/^(intro|chapter):/.test(selection)?selection as SnowTestStage:null;
export function navigate(route='',stage=''){
  const url=new URL(location.href);
  url.searchParams.delete('mission');url.searchParams.delete('stage');
  if(stage)url.searchParams.set('stage',stage);
  url.hash=route;
  // Reload even between checkpoints that use the same scene.
  history.replaceState(null,'',url);
  location.reload();
}
export function mainMenu(){navigate()}
export function stageStorage(stage:string){
  const [chapter,id]=stage.split(':');
  return {
    getItem(key:string){
      if(key==='korda.storm.v1')return chapter==='patrol'||chapter==='watch'?'done':id;
      if(key==='korda.watch.v1'&&chapter==='watch')return id;
      if(key==='korda.patrol.v1'&&chapter==='watch')return 'done';
      if(key==='korda.patrol.v1'&&chapter==='patrol')return id;
      return null;
    },
    setItem(){},removeItem(){}
  };
}
const journeyKeys=['knopik-snow-started','knopik-snow-intro-v1','knopik-snow-journey-v1','knopik-snow-crossing-film-v1','korda.storm.v1','korda.patrol.v1','korda.watch.v1'];
export function savedRoute(){
  try{
    if(journeyKeys.slice(3).some(key=>localStorage.getItem(key)))return 'island';
    if(journeyKeys.some(key=>localStorage.getItem(key)))return 'snow';
  }catch{}
  return '';
}
export function newJourney(){
  try{for(const key of [...journeyKeys,'korda.explored.v1'])localStorage.removeItem(key)}catch{}
  navigate('snow');
}
export function StagePicker(){
  const [choice,set]=useState(selection||ids[0]);
  const launch=()=>navigate(choice.startsWith('passage:')?'passage':/^(storm|patrol|watch):/.test(choice)?'island':'snow',choice);
  return <div className="stage-picker">
    <label htmlFor="story-stage">Этап игры</label>
    <select id="story-stage" value={choice} onChange={e=>set(e.target.value)}>
      {groups.map(([name,prefix,items])=><optgroup key={prefix} label={name}>
        {items.map(([id,label])=><option key={id} value={prefix+':'+id}>{label}</option>)}
      </optgroup>)}
    </select>
    <small>Выбранный этап откроется отдельно. Основное сохранение останется на месте.</small>
    <button className="primary" onClick={launch}><Icon name="play"/>Запустить этап</button>
    {selection&&savedRoute()&&<button onClick={()=>navigate(savedRoute())}>Вернуться к сохранению</button>}
  </div>
}
