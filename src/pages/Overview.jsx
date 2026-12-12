import React from 'react';
export default function Overview({balance,go}){
  return <section className="hero">
    <div>
      <label>ТРЕНИРУЙСЯ НА ИСТОРИИ</label>
      <h1>Отрабатывай реальный рынок <em>без риска</em> депозита.</h1>
      <p>Торгуй на исторических котировках, проверяй стратегию и получай очки за результат. Никаких реальных денег — только практика.</p>
      <button className="primary" data-tour="tour-start" onClick={go}>Открыть симулятор →</button>
    </div>
    <article className="card" data-tour="tour-balance">
      <label>ТВОЙ БАЛАНС</label>
      <h2>{balance.toLocaleString('ru-RU')} <small>PTS</small></h2>
      <hr/>
      <p>Take Profit <b className="green">+28 PTS</b></p>
      <p>Stop Loss <b className="red">−12 PTS</b></p>
    </article>
  </section>;
}
