import React,{useEffect,useState} from 'react';
import {UserRound,RotateCcw} from 'lucide-react';
import Sidebar from './components/Sidebar.jsx';
import Overview from './pages/Overview.jsx';
import Terminal from './pages/Terminal.jsx';
import Archive from './pages/Archive.jsx';
import Analytics from './pages/Analytics.jsx';
const tourSteps=[
{page:'Обзор',target:'tour-start',title:'Добро пожаловать в URXO',text:'Здесь ты можешь опробовать свою торговую стратегию на исторических данных — без риска для реального депозита.'},
{page:'Обзор',target:'tour-balance',title:'Твой баланс',text:'Здесь отображаются твои тренировочные очки. Это виртуальный баланс, а не реальные деньги.'},
{page:'Архив 2017–2024',target:'tour-archive',title:'Архив рынка',text:'Выбирай исторические периоды и инструменты, чтобы тренироваться на разных рыночных ситуациях.'},
{page:'Аналитика',target:'tour-analytics',title:'Твоя статистика',text:'Следи за балансом, процентом прибыльных сделок и историей результатов.'},
{page:'Мой профиль',target:'tour-profile',title:'Мой профиль',text:'Здесь собрана информация о твоём аккаунте и текущем прогрессе.'},
{page:'Настройки',target:'tour-settings',title:'Настройки',text:'Управляй подсказками и параметрами интерфейса. Обучение можно запустить повторно в любой момент.'}
];
function GuidedTour({index,onNext,onSkip}){
 const step=tourSteps[index],[pos,setPos]=useState(null);
 useEffect(()=>{
  const el=document.querySelector('[data-tour="'+step.target+'"]');
  if(!el)return;
  el.classList.add('tour-highlight');
  return()=>el.classList.remove('tour-highlight');
 },[step.target]);
 useEffect(()=>{const update=()=>{const el=document.querySelector('[data-tour="'+step.target+'"]');if(!el){setPos({top:window.innerHeight/2-80,left:window.innerWidth/2-160});return}const r=el.getBoundingClientRect();setPos({top:Math.min(window.innerHeight-205,Math.max(14,r.bottom+14)),left:Math.min(window.innerWidth-340,Math.max(82,r.left))})};const timer=setTimeout(update,120);window.addEventListener('resize',update);window.addEventListener('scroll',update,true);return()=>{clearTimeout(timer);window.removeEventListener('resize',update);window.removeEventListener('scroll',update,true)}},[step,index]);
 useEffect(()=>{document.querySelector('[data-tour="'+step.target+'"]')?.scrollIntoView?.({behavior:'smooth',block:'nearest',inline:'nearest'})},[step]);
 return <div className="tour-layer"><div className="tour-dim"/>{pos&&<div className="tour-tip" style={{top:pos.top,left:pos.left}}><div className="tour-tip-arrow"/><div className="tour-progress">ЗНАКОМСТВО С URXO · {index+1}/{tourSteps.length}</div><h3>{step.title}</h3><p>{step.text}</p><div className="tour-actions"><button className="tour-skip" onClick={onSkip}>Пропустить</button><button className="primary" onClick={onNext}>{index===tourSteps.length-1?'Завершить':'Далее →'}</button></div></div>}</div>
}
function SettingsPage({hints,setHints,onRestart}){return <section className="settings-page" data-tour="tour-settings"><h1>Настройки <em>интерфейса.</em></h1><article className="card settings-row"><div><b>Вспомогательные уведомления</b><p>Показывать подсказки при первом входе и обучающие сообщения.</p></div><button className={hints?'setting-toggle on':'setting-toggle'} onClick={()=>setHints(v=>{localStorage.setItem('urxo-hints',v?'off':'on');return !v})}>{hints?'Включены':'Выключены'}</button></article><article className="card settings-row"><div><b>Обучение по интерфейсу</b><p>Пройди знакомство с основными разделами URXO ещё раз.</p></div><button className="primary" onClick={onRestart}><RotateCcw size={14}/> Повторить обучение</button></article></section>}
function ProfilePage({balance,trades}){const wins=trades.filter(t=>t.pnl>0).length;return <section className="profile-page" data-tour="tour-profile"><h1>Мой <em>профиль.</em></h1><article className="card profile-hero"><div className="profile-avatar"><UserRound size={30}/></div><div><label>АККАУНТ URXO</label><h2>Трейдер</h2><p>Участник тренировочной платформы</p></div></article><section className="metrics"><article className="card"><label>БАЛАНС</label><h2>{balance.toLocaleString('ru-RU')} PTS</h2></article><article className="card"><label>СДЕЛОК</label><h2>{trades.length}</h2></article><article className="card"><label>ПРИБЫЛЬНЫХ</label><h2>{wins}</h2></article></section></section>}
export default function App(){
 const[entered,setEntered]=useState(false),[page,setPage]=useState('Обзор'),[balance,setBalance]=useState(()=>Number(localStorage.getItem('urxo-balance')||100)),[symbol,setSymbol]=useState(()=>localStorage.getItem('urxo-symbol')||'EUR/USD'),[trades,setTrades]=useState(()=>{try{return JSON.parse(localStorage.getItem('urxo-trades')||'[]')}catch{return []}}),[hints,setHints]=useState(()=>localStorage.getItem('urxo-hints')!=='off'),[tourIndex,setTourIndex]=useState(0),[tourActive,setTourActive]=useState(false);
 useEffect(()=>{const fn=e=>{if(e.data?.type==='urxo-enter'){setEntered(true);setPage('Обзор')}};window.addEventListener('message',fn);return()=>window.removeEventListener('message',fn)},[]);
 useEffect(()=>{
  const root=document.documentElement;
  const move=e=>{root.style.setProperty('--cursor-x',e.clientX+'px');root.style.setProperty('--cursor-y',e.clientY+'px');document.body.classList.add('cursor-aura-active')};
  const leave=()=>document.body.classList.remove('cursor-aura-active');
  window.addEventListener('pointermove',move,{passive:true});
  window.addEventListener('pointerleave',leave);
  const frame=document.querySelector('.intro-frame');
  const attachFrame=()=>frame?.contentWindow?.addEventListener('pointermove',move,{passive:true});
  frame?.addEventListener('load',attachFrame);
  if(frame?.contentDocument?.readyState==='complete')attachFrame();
  return()=>{window.removeEventListener('pointermove',move);window.removeEventListener('pointerleave',leave);frame?.removeEventListener('load',attachFrame);try{frame?.contentWindow?.removeEventListener('pointermove',move)}catch{};document.body.classList.remove('cursor-aura-active')};
 },[]);

 useEffect(()=>{if(!entered||!hints||tourActive)return;if(localStorage.getItem('urxo-tour-complete')!=='yes'){setTourIndex(0);setPage('Обзор');setTourActive(true)}},[entered]);
 const trade=(record)=>{if(!record?.id)return;let saved=[];try{saved=JSON.parse(localStorage.getItem('urxo-trades')||'[]')}catch{}if(saved.some(t=>t.id===record.id))return;const nextTrades=[{...record,symbol},...saved];const nextBalance=Number(localStorage.getItem('urxo-balance')||100)+Number(record.pnl||0);localStorage.setItem('urxo-trades',JSON.stringify(nextTrades));localStorage.setItem('urxo-balance',String(nextBalance));setTrades(nextTrades);setBalance(nextBalance)};
 const open=s=>{setSymbol(s);localStorage.setItem('urxo-symbol',s);setPage('Терминал')};
 const startTour=()=>{setPage('Обзор');setTourIndex(0);setTourActive(true)};
 const nextTour=()=>{if(tourIndex===tourSteps.length-1){setTourActive(false);localStorage.setItem('urxo-tour-complete','yes');return}const next=tourIndex+1;setTourIndex(next);setPage(tourSteps[next].page)};
 const skipTour=()=>{setTourActive(false);localStorage.setItem('urxo-tour-complete','yes')};
 return <>{!entered?<iframe className="intro-frame" src="/intro.html" title="URXO intro"/>:<div className="layout"><Sidebar page={page} setPage={setPage} balance={balance} onProfile={()=>setPage('Мой профиль')} onSettings={()=>setPage('Настройки')}/><main><header><div><label>URXO / SIMULATOR</label><h2>{page}</h2></div><button onClick={()=>setEntered(false)}>Повторить интро</button></header>
 {page==='Обзор'&&<Overview balance={balance} trades={trades} go={()=>setPage('Терминал')}/>}
 {page==='Терминал'&&<Terminal symbol={symbol} setSymbol={s=>{setSymbol(s);localStorage.setItem('urxo-symbol',s)}} trade={trade} balance={balance}/>}
 {page==='Архив 2017–2024'&&<Archive open={open}/>}
 {page==='Аналитика'&&<Analytics balance={balance} trades={trades}/>}
 {page==='Мой профиль'&&<ProfilePage balance={balance} trades={trades}/>}
 {page==='Настройки'&&<SettingsPage hints={hints} setHints={setHints} onRestart={startTour}/>}
 </main>{tourActive&&<GuidedTour index={tourIndex} onNext={nextTour} onSkip={skipTour}/>}</div>}</>
}