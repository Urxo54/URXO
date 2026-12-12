import React,{useState} from 'react';
import {Home,ChartCandlestick,Archive,ChartNoAxesCombined,ChevronRight,Search,UserRound,Folder,Plus,RotateCw,Share2,Settings2} from 'lucide-react';

const nav=[['Обзор',Home],['Терминал',ChartCandlestick],['Архив 2017–2024',Archive],['Аналитика',ChartNoAxesCombined]];

export default function Sidebar({page,setPage,balance}){
  const[open,setOpen]=useState(false),[query,setQuery]=useState('');
  return <aside className={'sidebar '+(open?'expanded':'collapsed')}>
    <div className="sidebar-main">
      <div className="sidebar-heading">
        <div className="brand-mark">U</div>
        {open&&<div className="brand-copy"><strong>URXO<span>.</span></strong><small>TRADING WORKSPACE</small></div>}
        <button className="sidebar-toggle" onClick={()=>setOpen(!open)} aria-label={open?'Свернуть меню':'Развернуть меню'}><ChevronRight size={15}/></button>
      </div>
      {open&&<label className="search"><Search size={14}/><input placeholder="Поиск по разделам..." value={query} onChange={e=>setQuery(e.target.value)}/><kbd>⌘ K</kbd></label>}
      <nav className="sidebar-nav">{nav.filter(x=>x[0].toLowerCase().includes(query.toLowerCase())).map(([name,Icon])=><button key={name} title={name} className={page===name?'active':''} onClick={()=>setPage(name)}><Icon size={17}/>{open&&<span>{name}</span>}{open&&page===name&&<i/>}</button>)}</nav>
      {open&&<div className="sidebar-projects"><div className="sidebar-section-label">ИНСТРУМЕНТЫ <button title="Добавить инструмент"><Plus size={13}/></button></div>{['BTC / USDT','ETH / USDT','EUR / USD','XAU / USD'].map((x,i)=><button key={x} onClick={()=>setPage('Терминал')}><span className={'asset-dot asset-'+i}/>{x}<small>{i===0?'●':i===1?'●':i===2?'●':'●'}</small></button>)}</div>}
      <div className="sidebar-bottom">
        {open&&<div className="sidebar-plan"><div className="plan-icon">✦</div><div><b>URXO PRO</b><small>Тренируйся без ограничений</small></div><span>PRO</span></div>}
        <div className="profile"><i><UserRound size={17}/></i>{open&&<span><b>Трейдер</b><small>{balance.toLocaleString('ru-RU')} PTS</small></span>}</div>
      </div>
    </div>
    <div className="sidebar-rail"><button className="rail-main" title="Рабочее пространство"><Folder size={17}/></button><button title="Добавить"><Plus size={16}/></button><button title="Обновить"><RotateCw size={16}/></button><button title="Поделиться"><Share2 size={16}/></button><div className="rail-spacer"/><button title="Настройки"><Settings2 size={16}/></button><span className="rail-word">URXO</span></div>
  </aside>
}