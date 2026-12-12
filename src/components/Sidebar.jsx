import React from 'react';
import {Home,ChartCandlestick,Archive,ChartNoAxesCombined,UserRound} from 'lucide-react';

const nav=[['Обзор',Home],['Терминал',ChartCandlestick],['Архив 2017–2024',Archive],['Аналитика',ChartNoAxesCombined]];

export default function Sidebar({page,setPage,balance}){
  return <aside className="sidebar collapsed">
    <div className="sidebar-main">
      <div className="sidebar-heading">
        <div className="brand-mark">U</div>
      </div>
      <nav className="sidebar-nav">
        {nav.map(([name,Icon])=><button key={name} title={name} aria-label={name} className={page===name?'active':''} onClick={()=>setPage(name)}>
          <Icon size={18}/>
        </button>)}
      </nav>
      <div className="sidebar-bottom">
        <div className="profile" title={`Трейдер · ${balance.toLocaleString('ru-RU')} PTS`}>
          <i><UserRound size={17}/></i>
        </div>
      </div>
    </div>
  </aside>
}
