import React from 'react';
export default function Overview({balance,go}){
  return <section className="hero">
    <div>
      <label>ТРЕНИРУЙСЯ НА ИСТОРИИ</label>
      <h1>Отрабатывай рыночную логику <em>без риска</em> депозита.</h1>
      <p>Открывай историю по одной OHLC-свече. Будущее скрыто, сделки исполняются по касанию уровней. Пока используются временные локальные данные.</p>
      <button className="primary" data-tour="tour-start" onClick={go}>Открыть симулятор →</button>
    </div>
    <article className="card" data-tour="tour-balance">
      <label>ТВОЙ БАЛАНС</label>
      <h2>{balance.toLocaleString('ru-RU')} <small>PTS</small></h2>
      <hr/>
      <p>Стартовый счёт <b className="green">100 PTS</b></p>
      <p>Результат TP <b className="green">По R:R</b></p>
    </article>
  </section>;
}
