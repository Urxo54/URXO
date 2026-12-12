import React,{useEffect,useMemo,useState} from 'react';

const TIMEFRAMES=['1M','5M','15M','1H','4H','1D'];
const SPEEDS=[1,2,5,10];
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));

export default function Terminal({trade,balance}){
 const[tf,setTf]=useState('1H');
 const[playing,setPlaying]=useState(false);
 const[speed,setSpeed]=useState(1);
 const[step,setStep]=useState(48);
 const[position,setPosition]=useState(null);
 const[view,setView]=useState({x:0,y:0,w:1000,h:400});
 const[dragging,setDragging]=useState(false);
 const dragRef=React.useRef(null);
 const candles=useMemo(()=>{
  const scale=({'1M':.42,'5M':.7,'15M':1,'1H':1.45,'4H':2.1,'1D':3.1})[tf];
  let prev=190;
  return Array.from({length:72},(_,i)=>{
   const drift=Math.sin((i+step)*.105)*12*scale+Math.cos((i+step)*.047)*7*scale;
   const impulse=Math.sin((i+step)*.61)*8*scale;
   const open=prev;
   const close=clamp(open+drift+impulse,45,345);
   const high=Math.max(open,close)+5+Math.abs(Math.sin(i*1.7+step))*(7*scale+3);
   const low=Math.min(open,close)-5-Math.abs(Math.cos(i*1.3+step))*(7*scale+3);
   prev=close;
   return {open,close,high,low};
  });
 },[tf,step]);
 const last=candles[candles.length-1];
 const currentPrice=(100000+(350-last.close)*18).toFixed(2);
 const entry=position?.entry;
 const tp=entry?+(entry+(position.side==='LONG'?28:-28)*18).toFixed(2):null;
 const sl=entry?+(entry+(position.side==='LONG'?-12:12)*18).toFixed(2):null;
 useEffect(()=>{if(!playing)return;const id=setInterval(()=>setStep(v=>v>=100?0:v+1),850/speed);return()=>clearInterval(id)},[playing,speed]);
 const openPosition=side=>{setPlaying(false);setPosition({side,entry:+currentPrice,openedAt:step})};
 const closePosition=result=>{if(!position)return;trade(position.side,result);setPosition(null)};
 const chartY=v=>v;
 const zoomChart=(factor,anchorX=view.x+view.w/2,anchorY=view.y+view.h/2)=>{
  setView(v=>{const w=clamp(v.w*factor,360,1600),h=clamp(v.h*factor,144,640);const rx=(anchorX-v.x)/v.w,ry=(anchorY-v.y)/v.h;return{x:anchorX-rx*w,y:anchorY-ry*h,w,h}});
 };
 const handleWheel=e=>{e.preventDefault();const rect=e.currentTarget.getBoundingClientRect();const px=(e.clientX-rect.left)/rect.width,py=(e.clientY-rect.top)/rect.height;zoomChart(e.deltaY<0?.88:1.14,view.x+px*view.w,view.y+py*view.h)};
 const handlePointerDown=e=>{if(e.button!==0)return;e.currentTarget.setPointerCapture(e.pointerId);dragRef.current={pointerId:e.pointerId,x:e.clientX,y:e.clientY,viewX:view.x,viewY:view.y};setDragging(true)};
 const handlePointerMove=e=>{const d=dragRef.current;if(!d||d.pointerId!==e.pointerId)return;const rect=e.currentTarget.getBoundingClientRect();setView(v=>({...v,x:d.viewX-(e.clientX-d.x)/rect.width*v.w,y:d.viewY-(e.clientY-d.y)/rect.height*v.h}))};
 const handlePointerUp=e=>{if(dragRef.current?.pointerId===e.pointerId){dragRef.current=null;setDragging(false)}};
 const resetChart=()=>setView({x:0,y:0,w:1000,h:400});
 const xFor=i=>28+i*13.15;
 const yTicks=[70,140,210,280,350];
 return <section className="terminal-workspace">
  <div className="terminal-topline"><div><span className="terminal-kicker">URXO / HISTORICAL SIMULATOR</span><h1>Торговый <em>терминал.</em></h1></div><div className="terminal-market-state"><i/> ИСТОРИЧЕСКИЙ РЕЖИМ</div></div>
  <div className="terminal-toolbar">
   <div className="terminal-timeframes"><span>ИНТЕРВАЛ</span>{TIMEFRAMES.map(x=><button key={x} className={tf===x?'selected':''} onClick={()=>{setTf(x);setPlaying(false)}}>{x}</button>)}</div>
   <div className="terminal-price"><small>ТЕКУЩАЯ ЦЕНА</small><b>{Number(currentPrice).toLocaleString('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2})}</b></div>
  </div>
  <article className="terminal-chart-card">
   <div className="terminal-chart-heading"><div><b>График цены</b><span> · {tf} · HISTORICAL DATA</span></div><div className="terminal-chart-tools"><small>МАСШТАБ</small><button aria-label="Уменьшить масштаб" onClick={()=>zoomChart(1.2)}>−</button><button aria-label="Увеличить масштаб" onClick={()=>zoomChart(.84)}>+</button><button onClick={resetChart}>Сбросить</button></div></div>
   <div className="terminal-chart">
    <svg viewBox={view.x+" "+view.y+" "+view.w+" "+view.h} preserveAspectRatio="none" role="img" aria-label="Интерактивный график исторических свечей" className={dragging?"is-dragging":""} onWheel={handleWheel} onPointerDown={handlePointerDown} onPointerMove={handlePointerMove} onPointerUp={handlePointerUp} onPointerCancel={handlePointerUp}>
     {yTicks.map(y=><g key={y}><line x1="20" x2="930" y1={chartY(y)} y2={chartY(y)} stroke="#1a1917" opacity=".09" strokeDasharray="3 6"/><text x="950" y={y+4} fill="#77736b" fontSize="11">{(100000+(350-y)*18).toFixed(0)}</text></g>)}
     {Array.from({length:10},(_,i)=><line key={i} x1={20+i*100} x2={20+i*100} y1="25" y2="365" stroke="#1a1917" opacity=".045" strokeDasharray="2 7"/>)}
     {candles.map((c,i)=>{const x=xFor(i),up=c.close<c.open,color=up?'#0E8A55':'#D63D1A';return <g key={i}><line x1={x+4} x2={x+4} y1={c.high} y2={c.low} stroke={color} strokeWidth="1.5"/><rect x={x} y={Math.min(c.open,c.close)} width="8" height={Math.max(2,Math.abs(c.close-c.open))} fill={color}/></g>})}
     {position&&<g><line x1="20" x2="930" y1={last.close} y2={last.close} stroke="#D94318" strokeDasharray="5 5" strokeWidth="1.5"/><text x="35" y={last.close-8} fill="#D94318" fontSize="12">ВХОД {position.side==='LONG'?'LONG':'SHORT'}</text></g>}
     <line x1="20" x2="930" y1={last.close} y2={last.close} stroke="#77736b" strokeDasharray="3 4" opacity=".55"/>
    </svg>
    <div className="terminal-chart-footer"><span>ИСТОРИЧЕСКИЕ ДАННЫЕ · ДЕМО</span><span>СВЕЧА {step+1}</span></div>
   </div>
  </article>
  <div className="terminal-playback">
   <div className="terminal-playback-buttons"><button className="play-main" onClick={()=>setPlaying(v=>!v)}>{playing?'Ⅱ Пауза':'▶ Воспроизвести'}</button><button onClick={()=>{setPlaying(false);setStep(v=>v>=100?0:v+1)}}>Следующая свеча →</button></div>
   <div className="terminal-speed">{SPEEDS.map(x=><button key={x} className={speed===x?'selected':''} onClick={()=>setSpeed(x)}>{x}x</button>)}</div>
   <div className="terminal-scrubber"><input aria-label="Позиция исторического графика" type="range" min="0" max="100" value={step} onChange={e=>{setPlaying(false);setStep(+e.target.value)}}/><div><span>НАЧАЛО ИСТОРИИ</span><span>ТЕКУЩАЯ ПОЗИЦИЯ</span></div></div>
  </div>
  <div className="terminal-lower">
   <article className="terminal-order-card">
    <div className="terminal-card-heading"><div><span>ТОРГОВАЯ ПАНЕЛЬ</span><h2>{position?'Открытая позиция':'Новая сделка'}</h2></div><span className={position?'position-live':'position-idle'}>{position?'ПОЗИЦИЯ ОТКРЫТА':'ОЖИДАНИЕ'}</span></div>
    {!position?<><div className="terminal-risk-row"><span>Take Profit</span><b className="green">+28 PTS</b></div><div className="terminal-risk-row"><span>Stop Loss</span><b className="red">−12 PTS</b></div><div className="terminal-order-buttons"><button className="terminal-long" onClick={()=>openPosition('LONG')}>Открыть Long ↗</button><button className="terminal-short" onClick={()=>openPosition('SHORT')}>Открыть Short ↘</button></div><p className="terminal-note">Выбери направление сделки. Результат можно зафиксировать по TP или SL.</p></>:<><div className="terminal-position-info"><div><small>НАПРАВЛЕНИЕ</small><b className={position.side==='LONG'?'green':'red'}>{position.side}</b></div><div><small>ЦЕНА ВХОДА</small><b>{entry.toLocaleString('ru-RU')}</b></div><div><small>TAKE PROFIT</small><b className="green">{tp.toLocaleString('ru-RU')}</b></div><div><small>STOP LOSS</small><b className="red">{sl.toLocaleString('ru-RU')}</b></div></div><div className="terminal-order-buttons"><button className="terminal-long" onClick={()=>closePosition('TP')}>Закрыть по Take Profit</button><button className="terminal-short" onClick={()=>closePosition('SL')}>Закрыть по Stop Loss</button></div><p className="terminal-note">Закрытие сделки изменит тренировочный баланс.</p></>}
   </article>
   <article className="terminal-balance-card"><span>ТРЕНИРОВОЧНЫЙ БАЛАНС</span><strong>{balance.toLocaleString('ru-RU')} <small>PTS</small></strong><div className="terminal-balance-divider"/><div><span>Take Profit</span><b className="green">+28 PTS</b></div><div><span>Stop Loss</span><b className="red">−12 PTS</b></div><p>Только виртуальные очки. Реальные деньги не используются.</p></article>
  </div>
 </section>;
}
