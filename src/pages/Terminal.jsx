import React,{useEffect,useMemo,useRef,useState} from 'react';
import {createChart,CandlestickSeries,ColorType,CrosshairMode} from 'lightweight-charts';

const TIMEFRAMES=['1M','5M','15M','1H','4H','1D'];
const SPEEDS=[1,2,5,10];
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));

function makeHistory(tf){
 const scale=({'1M':.42,'5M':.7,'15M':1,'1H':1.45,'4H':2.1,'1D':3.1})[tf];
 const interval=({'1M':60,'5M':300,'15M':900,'1H':3600,'4H':14400,'1D':86400})[tf];
 let prev=100000;
 return Array.from({length:500},(_,i)=>{
  const drift=(Math.sin(i*.105)*12+Math.cos(i*.047)*7)*scale;
  const impulse=Math.sin(i*.61)*8*scale;
  const open=prev;
  const close=clamp(open+drift+impulse,99500,100500);
  const high=Math.max(open,close)+5+Math.abs(Math.sin(i*1.7))*(7*scale+3);
  const low=Math.min(open,close)-5-Math.abs(Math.cos(i*1.3))*(7*scale+3);
  prev=close;
  return {time:1700000000+i*interval,open,high,low,close};
 });
}

export default function Terminal({trade,balance}){
 const[tf,setTf]=useState('1H');
 const[playing,setPlaying]=useState(false);
 const[speed,setSpeed]=useState(1);
 const[step,setStep]=useState(0);
 const[position,setPosition]=useState(null);
 const chartHost=useRef(null);
 const chartRef=useRef(null);
 const candleRef=useRef(null);
 const history=useMemo(()=>makeHistory(tf),[tf]);
 const visibleEnd=180+step;
 const visibleData=history.slice(0,visibleEnd);
 const last=visibleData[visibleData.length-1];
 const currentPrice=last.close;
 const entry=position?.entry;
 const tp=entry?+(entry+(position.side==='LONG'?28:-28)):null;
 const sl=entry?+(entry+(position.side==='LONG'?-12:12)):null;

 useEffect(()=>{
  if(!chartHost.current)return;
  const chart=createChart(chartHost.current,{
   width:chartHost.current.clientWidth,
   height:420,
   layout:{background:{type:ColorType.Solid,color:'#FAF9F5'},textColor:'#77736b',fontFamily:'DM Sans, Arial, sans-serif'},
   grid:{vertLines:{color:'rgba(26,25,23,.055)'},horzLines:{color:'rgba(26,25,23,.055)'}},
   crosshair:{mode:CrosshairMode.Normal,vertLine:{color:'#D94318',width:1,style:2,labelBackgroundColor:'#D94318'},horzLine:{color:'#D94318',width:1,style:2,labelBackgroundColor:'#D94318'}},
   rightPriceScale:{borderColor:'rgba(26,25,23,.15)',scaleMargins:{top:.12,bottom:.12}},
   timeScale:{borderColor:'rgba(26,25,23,.15)',timeVisible:true,secondsVisible:false,rightOffset:8,barSpacing:9},
   handleScroll:{mouseWheel:true,pressedMouseMove:true,horzTouchDrag:true,vertTouchDrag:true},
   handleScale:{mouseWheel:true,pinch:true,axisPressedMouseMove:{time:true,price:true},axisDoubleClickReset:true},
  });
  const candles=chart.addSeries(CandlestickSeries,{
   upColor:'#0E8A55',downColor:'#D94318',borderUpColor:'#0E8A55',borderDownColor:'#D94318',
   wickUpColor:'#0E8A55',wickDownColor:'#D94318',
  });
  chartRef.current=chart;candleRef.current=candles;
  const resize=()=>{if(chartHost.current)chart.applyOptions({width:chartHost.current.clientWidth})};
  const observer=new ResizeObserver(resize);observer.observe(chartHost.current);
  return()=>{observer.disconnect();chart.remove();chartRef.current=null;candleRef.current=null};
 },[]);

 useEffect(()=>{
  if(!candleRef.current||!chartRef.current)return;
  candleRef.current.setData(visibleData);
  if(step===0)chartRef.current.timeScale().fitContent();
  else if(playing)chartRef.current.timeScale().scrollToRealTime();
 },[visibleData,step,playing]);

 useEffect(()=>{if(!playing)return;const id=setInterval(()=>setStep(v=>v>=100?0:v+1),850/speed);return()=>clearInterval(id)},[playing,speed]);
 const openPosition=side=>{setPlaying(false);setPosition({side,entry:currentPrice,openedAt:step})};
 const closePosition=result=>{if(!position)return;trade(position.side,result);setPosition(null)};
 const resetChart=()=>{chartRef.current?.timeScale().fitContent();chartRef.current?.priceScale('right').applyOptions({autoScale:true})};
 const zoomIn=()=>chartRef.current?.timeScale().applyOptions({barSpacing:14});
 const zoomOut=()=>chartRef.current?.timeScale().applyOptions({barSpacing:6});

 return <section className="terminal-workspace">
  <div className="terminal-topline"><div><span className="terminal-kicker">URXO / HISTORICAL SIMULATOR</span><h1>Торговый <em>терминал.</em></h1></div><div className="terminal-market-state"><i/> ИСТОРИЧЕСКИЙ РЕЖИМ</div></div>
  <div className="terminal-main-layout">
   <div className="terminal-chart-column">
  <article className="terminal-chart-card">
   <div className="terminal-chart-heading"><div><b>График цены</b><span> · {tf} · HISTORICAL DATA</span></div><div className="terminal-chart-tools"><small>МАСШТАБ</small><button aria-label="Уменьшить масштаб" onClick={zoomOut}>−</button><button aria-label="Увеличить масштаб" onClick={zoomIn}>+</button><button onClick={resetChart}>Сбросить</button></div></div>
   <div className="terminal-chart terminal-tv-chart"><div ref={chartHost} className="terminal-chart-canvas"/><div className="terminal-chart-footer"><span>ИСТОРИЧЕСКИЕ ДАННЫЕ · ДЕМО</span><span>СВЕЧА {visibleEnd}</span></div></div>
  </article>
   </div>
   <aside className="terminal-controls-column">
  <div className="terminal-toolbar">
   <div className="terminal-timeframes"><span>ИНТЕРВАЛ</span>{TIMEFRAMES.map(x=><button key={x} className={tf===x?'selected':''} onClick={()=>{setTf(x);setStep(0);setPlaying(false)}}>{x}</button>)}</div>
   <div className="terminal-price"><small>ТЕКУЩАЯ ЦЕНА</small><b>{currentPrice.toLocaleString('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2})}</b></div>
  </div>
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
   </aside>
  </div> </section>;
}
