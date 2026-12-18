import {useCallback, useEffect, useRef, useState} from "react";
import {createRoot} from "react-dom/client";
import {SnowGame} from "../go/app/snow-game";
import {DesktopExperience,selectDesktopUltra,useDesktopMode} from "../go/app/desktop-experience";
import {GameInputMode} from "../go/app/game-input-mode";
import {GameModal} from "../go/app/game-modal";
import {GameSettingsAccess} from "../go/app/game-settings-access";
import {setGraphicsQuality, type GraphicsPreset} from "../go/app/graphics-quality";
import {Icon} from "../lab/pixel-ui";
import {setFrameRateVisible} from "../go/app/frame-rate-visibility";
import type {FpsLimit} from "../go/app/render-preferences";
import {Passage} from "../island/passage";
import {createPassageProgress} from "../island/passage-progress.mjs";
import {IslandGame} from "../island/runtime";
import {IslandSession} from "../island/session";
import {campaignStore,islandRoute} from "../island/save";
import {validMissionSave} from "../island/missions";
import {loadSnowCheckpoint,saveSnowCheckpoint,testChapterStages,testPrologueStages,type SnowTestStage} from "./snow-story";
import type {SnowWeather} from "./snow-atmosphere";
import "./styles.css";

type Preferences = SnowWeather & {quality:GraphicsPreset; sound:boolean; showFps:boolean; limit:FpsLimit};
const storageKey = "knopik-snow-preferences";
const introKey = "knopik-snow-intro-v1";
function needsIntro(){
  try{return localStorage.getItem(introKey)!=="completed";}catch{return true;}
}
function loadPreferences():Preferences {
  const defaults:Preferences={quality:matchMedia("(pointer: coarse)").matches?"medium":"ultra",sound:true,showFps:false,limit:60,night:false,blizzard:true};
  try {
    const value=JSON.parse(localStorage.getItem(storageKey)??"null");
    if(!value)return defaults;
    return {
      quality: ["medium","low","ultra"].includes(value.quality)?value.quality:defaults.quality,
      sound: value.sound!==false, showFps: value.showFps===true,
      limit: [30,45,60,120].includes(value.limit)?value.limit:defaults.limit,
      night:value.night===true,blizzard:value.blizzard!==false,
    };
  } catch {return defaults;}
}

const initial=loadPreferences();
setGraphicsQuality(initial.quality);
setFrameRateVisible(initial.showFps);

function App(){
  const {desktop,ultra}=useDesktopMode();
  const [book]=useState(()=>campaignStore(()=>localStorage,validMissionSave));
  const [film]=useState(()=>createPassageProgress(()=>localStorage));
  const allow=useRef(false),returned=useRef(false),island=useRef<IslandSession|null>(null);
  const readRoute=()=>islandRoute(location.hash,Boolean(book.initial||island.current),loadSnowCheckpoint()==="crossed",allow.current);
  const [onIsland,setOnIsland]=useState(readRoute);
  const [passage,setPassage]=useState<"arrival"|"preview"|"replay"|null>(()=>readRoute()&&!book.initial?film.forCrossing():null);
  const land=useCallback(()=>{film.finish(passage);setPassage(null);},[film,passage]);
  useEffect(()=>{
    const refresh=()=>{const next=readRoute();setOnIsland(next);if(!next)setPassage(null);};
    window.addEventListener("hashchange",refresh);
    return()=>window.removeEventListener("hashchange",refresh);
  },[book]);
  if(onIsland&&!island.current)island.current=new IslandSession(book);
  const [preferences,setPreferences]=useState(initial);
  const [settings,setSettings]=useState<"testing"|"preferences"|null>(null);
  const [intro,setIntro]=useState(()=>loadSnowCheckpoint()==="crossed"?false:needsIntro());
  const [run,setRun]=useState(0);
  const [testStage,setTestStage]=useState<SnowTestStage|null>(null);
  const [pickedStage,setPickedStage]=useState<SnowTestStage>("intro:approach");
  const launchTest=()=>{
    setTestStage(pickedStage);
    setRun(value=>value+1);
    setSettings(null);
  };
  const returnToSave=()=>{
    setTestStage(null);
    setIntro(needsIntro());
    setRun(value=>value+1);
    setSettings(null);
  };
  useEffect(()=>{
    setGraphicsQuality(preferences.quality);
    setFrameRateVisible(preferences.showFps);
    try{localStorage.setItem(storageKey,JSON.stringify(preferences));}catch{/* Preferences still apply for this session. */}
  },[preferences]);
  const update=(patch:Partial<Preferences>)=>setPreferences(value=>({...value,...patch}));
  const enterKorda=(travelScene:boolean)=>{
    const firstEntry=!book.initial&&!island.current;
    if(firstEntry){
      // Create only an island checkpoint. The winter journey is always independent.
      island.current=new IslandSession(book);
      island.current.flush();
    }
    setPassage(travelScene?film.forCrossing(testStage!==null):null);
    allow.current=true;setTestStage(null);setSettings(null);setOnIsland(true);
    if(location.hash!=="#island")location.hash="island";
  };
  if(onIsland&&passage)return <Passage land={land} soundEnabled={preferences.sound} replay={passage==="replay"}/>;
  if(onIsland&&island.current)return <IslandGame session={island.current} soundEnabled={preferences.sound}
    onSoundChange={sound=>update({sound})} onReplayPassage={()=>setPassage("replay")} onSnow={()=>{
    const crossed=loadSnowCheckpoint()==="crossed";
    returned.current=crossed;island.current?.flush();setOnIsland(false);setTestStage(null);setIntro(!crossed&&needsIntro());location.hash="snow";
  }}/>;

  return <GameSettingsAccess.Provider value={{active:settings!==null,open:()=>setSettings("testing")}}>
    <DesktopExperience/><GameInputMode/>
    <SnowGame key={run} returnedFromIsland={returned.current} onIsland={()=>enterKorda(true)} intro={intro} testStage={testStage} onIntroComplete={()=>{
      try{localStorage.setItem(introKey,"completed");}catch{/* The session stays playable. */}
      setIntro(false);
    }} onReplayIntro={()=>{
      returned.current=false;
      try{localStorage.removeItem(introKey);}catch{/* The new run starts in this session. */}
      saveSnowCheckpoint("journal");
      setIntro(true);
      setRun(value=>value+1);
    }} fpsLimit={preferences.limit} soundEnabled={preferences.sound} night={preferences.night}
      blizzard={preferences.blizzard}
      onWeatherChange={update}/>
    {settings&&<GameModal className="settings-backdrop pixel-game theme-classic snow-settings" label="Настройки Knopik SNOW" onDismiss={()=>setSettings(null)} hideFrameRate>
      <section className="sheet">
        <header className="sheet-heading"><h2><Icon name="settings"/>Настройки</h2><button className="tool" aria-label="Закрыть настройки" onClick={()=>setSettings(null)}><Icon name="close"/></button></header>
        <nav className="snow-settings-nav" aria-label="Разделы настроек">
          <button type="button" aria-pressed={settings==="testing"} onClick={()=>setSettings("testing")}>Маршрут</button>
          <button type="button" aria-pressed={settings==="preferences"} onClick={()=>setSettings("preferences")}>Графика и звук</button>
        </nav>
        {settings==="testing"?<div key="testing" className="snow-settings-panel snow-test-settings">
          <label htmlFor="snow-test-stage">Этап игры</label>
          <select id="snow-test-stage" value={pickedStage} onChange={event=>setPickedStage(event.target.value as SnowTestStage)}>
            <optgroup label="Вступление">{testPrologueStages.map(([id,label])=><option key={id} value={`intro:${id}`}>{label}</option>)}</optgroup>
            <optgroup label="Хижина и лыжи">{testChapterStages.map(([id,label])=><option key={id} value={`chapter:${id}`}>{label}</option>)}</optgroup>
          </select>
          <div className="snow-test-actions">
            <button type="button" className="snow-test-launch primary" onClick={launchTest}><Icon name="play"/>Запустить этап</button>
            {testStage&&<button type="button" onClick={returnToSave}>Вернуться к сохранению</button>}
          </div>
          <div className="snow-test-actions snow-island-shortcut">
            <button type="button" className="snow-island-launch" onClick={()=>enterKorda(false)}><Icon name="goal"/>{book.initial||island.current?"Продолжить на Корде":"Перейти на Корду"}</button>
            <small>Без прохождения пролога. Сохранение зимы не изменится.</small>
          </div>
        </div>:<div key="preferences" className="snow-settings-panel">
          <div className="snow-settings-controls">
            <label><span>Графика</span><select value={desktop&&ultra&&preferences.quality==='ultra'?'pc':preferences.quality}
              onChange={event=>{
                const level=event.target.value;
                if(desktop)selectDesktopUltra(level==='pc');
                update({quality:level==='pc'?'ultra':level as GraphicsPreset});
              }}>
              <option value="low">Низкая</option><option value="medium">Средняя</option><option value="ultra">Высокая</option>
              {desktop&&<option value="pc">Ультра</option>}
            </select></label>
            <label><span>Частота кадров</span><select value={preferences.limit} onChange={event=>update({limit:Number(event.target.value) as FpsLimit})}>{[30,45,60,120].map(limit=><option key={limit} value={limit}>{limit} FPS</option>)}</select></label>
            <label><span>Звуки игры</span><input type="checkbox" checked={preferences.sound} onChange={event=>update({sound:event.target.checked})}/></label>
            <label><span>Показывать FPS</span><input type="checkbox" checked={preferences.showFps} onChange={event=>update({showFps:event.target.checked})}/></label>
          </div>
          <button className="primary" onClick={()=>setSettings(null)}>Готово</button>
        </div>}
      </section>
    </GameModal>}
  </GameSettingsAccess.Provider>;
}
createRoot(document.getElementById("root")!).render(<App/>);
