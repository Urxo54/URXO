import React from 'react';
import {ArrowUpRight,Activity,Target,ChartNoAxesCombined,Wallet} from 'lucide-react';
export default function Overview({balance,go,trades=[]}){
  const wins=trades.filter(t=>Number(t.pnl)>0).length;
  const winrate=trades.length?Math.round(wins/trades.length*100):0;
  return <section className="dashboard">
    <div className="dashboard-welcome"><div><label>РАБОЧЕЕ ПРОСТРАНСТВО / URXO</label><h1>С возвращением<span>.</span></h1><p>Твоя тренировочная площадка для работы с рынком.</p></div><div className="dashboard-live"><i/> СИМУЛЯТОР ГОТОВ</div></div>
    <div className="dashboard-feature-grid">
      <article className="dashboard-feature glass-panel">
        <div className="dashboard-feature-top"><span className="glass-eyebrow">URXO TRAINING ENVIRONMENT</span><span className="dashboard-orbit"><Activity size={19}/></span></div>
        <div className="dashboard-feature-copy"><label>ТРЕНИРУЙСЯ НА ИСТОРИИ</label><h2>Отрабатывай рыночную логику <em>без риска.</em></h2><p>Открывай историю по одной OHLC-свече. Будущее скрыто, сделки исполняются по касанию уровней.</p><button className="primary dashboard-cta" onClick={go}>Открыть симулятор <ArrowUpRight size={16}/></button></div>
        <div className="dashboard-feature-glow"/>
      </article>
      <article className="dashboard-balance glass-panel"><div className="glass-eyebrow">ТВОЙ БАЛАНС</div><div className="balance-icon"><Wallet size={19}/></div><h2>{balance.toLocaleString('ru-RU')}<small>PTS</small></h2><p>Тренировочные очки</p><div className="balance-track"><span style={{width:Math.max(4,Math.min(100,balance/2))+'%'}}/></div><div className="balance-foot"><span>СТАРТ</span><b>100 PTS</b></div></article>
    </div>
    <div className="dashboard-stats">
      <article className="dashboard-stat glass-panel"><div className="stat-icon"><ChartNoAxesCombined size={17}/></div><label>ЗАВЕРШЁННЫЕ СДЕЛКИ</label><strong>{trades.length}</strong><small>В тренировочном журнале</small><span className="stat-spark spark-orange">↗</span></article>
      <article className="dashboard-stat glass-panel"><div className="stat-icon green-icon"><Target size={17}/></div><label>WIN RATE</label><strong>{winrate}<small>%</small></strong><small>Доля прибыльных сделок</small><span className="stat-spark spark-green">↗</span></article>
      <article className="dashboard-stat dashboard-stat-note glass-panel"><div className="stat-icon"><Activity size={17}/></div><label>РЕЖИМ ТРЕНИРОВКИ</label><strong>OHLC</strong><small>Пошаговое раскрытие истории · без тиковых данных</small></article>
      <article className="dashboard-stat dashboard-stat-note glass-panel"><div className="stat-icon green-icon"><Wallet size={17}/></div><label>РИСК ДЕПОЗИТА</label><strong>0 <small>₽</small></strong><small>Используются только виртуальные очки</small></article>
    </div>
    <div className="dashboard-bottomline"><span>URXO / PRACTICE WITH PURPOSE</span><span>ИСТОРИЧЕСКИЙ РЫНОК · ВИРТУАЛЬНЫЙ БАЛАНС</span></div>
  </section>;
}
