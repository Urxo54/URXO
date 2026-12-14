import React,{useEffect,useMemo,useRef,useState} from 'react';
import {createChart,CandlestickSeries,ColorType,CrosshairMode} from 'lightweight-charts';

const TIMEFRAMES=['MN1','W1','D1','H12','H8','H6','H4','H2','H1','M30','M15','M5','M1'];
const SPEEDS=[1,2,5,10];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const fmt=(n)=>Number(n).toLocaleString('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:5});
const tfSeconds={MN1:2592000,W1:604800,D1:86400,H12:43200,H8:28800,H6:21600,H4:14400,H2:7200,H1:3600,M30:1800,M15:900,M5:300,M1:60};

function makeBaseHistory(symbol){
 let seed=symbol.split('').reduce((a,c)=>a+c.charCodeAt(0),21613);
 const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
 let price=symbol==='EUR/USD'?1.085:symbol==='XAU/USD'?2050:17500;
 const out=[];let time=Date.UTC(2018,0,1)/1000;
 for(let i=0;i<52000;i++){
  const volatility=(symbol==='EUR/USD'?.00075:symbol==='XAU/USD'?2.8:24)/Math.sqrt(60);
  const open=price, drift=(rand()-.49)*volatility*2.8+Math.sin(i/115)*volatility*.18;
  const close=Math.max(.0001,open+drift),high=Math.max(open,close)+rand()*volatility*.8,low=Math.min(open,close)-rand()*volatility*.8;
  out.push({time,open,high,low,close});price=close;time+=60;
 }
 return out;
}
function aggregate(base,tf){
 if(tf==='M1')return base;
 const unit=tfSeconds[tf],groups=new Map();
 base.forEach(c=>{
  const d=new Date(c.time*1000);let start;
  if(tf==='MN1')start=Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1)/1000;
  else if(tf==='W1'){const day=(d.getUTCDay()+6)%7;start=Math.floor(Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()-day)/1000)}
  else if(tf==='D1')start=Math.floor(c.time/86400)*86400;
  else start=Math.floor(c.time/unit)*unit;
  const old=groups.get(start);
  if(!old)groups.set(start,{time:start,open:c.open,high:c.high,low:c.low,close:c.close});
  else{old.high=Math.max(old.high,c.high);old.low=Math.min(old.low,c.low);old.close=c.close}
 });
 return [...groups.values()];
}

export default function Terminal({trade,balance,symbol='EUR/USD',setSymbol}){
 const[tf,setTf]=useState('H1'),[playing,setPlaying]=useState(false),[speed,setSpeed]=useState(1),[showPlaybackWarning,setShowPlaybackWarning]=useState(false);
 const[position,setPosition]=useState(null),[pending,setPending]=useState(null),[drawMode,setDrawMode]=useState('none');
 const[annotation,setAnnotation]=useState(''),[note,setNote]=useState(''),[session,setSession]=useState(0),[analysis,setAnalysis]=useState(false);
 const chartHost=useRef(null),chartRef=useRef(null),candleRef=useRef(null),priceLines=useRef([]),drawModeRef=useRef('none'),zoneAnchorRef=useRef(null),annotationRef=useRef('');
 const baseHistory=useMemo(()=>makeBaseHistory(symbol),[symbol,session]);
 const history=useMemo(()=>aggregate(baseHistory,tf),[baseHistory,tf]);
 const [startTime,setStartTime]=useState(()=>baseHistory[Math.floor(baseHistory.length*.35)]?.time??baseHistory[0]?.time);
 const [cursor,setCursor]=useState(0),[slInput,setSlInput]=useState(''),[tpInput,setTpInput]=useState(''),[limitInput,setLimitInput]=useState('');
 const [closed,setClosed]=useState([]),[zones,setZones]=useState([]);
 useEffect(()=>{drawModeRef.current=drawMode;annotationRef.current=annotation},[drawMode,annotation]);
 const mappedStart=history.findIndex(c=>c.time>=startTime);
 const start=Math.max(2,Math.min(history.length-3,mappedStart<0?history.length-3:mappedStart));
 const visibleEnd=Math.min(history.length,cursor+1);
 const visibleData=history.slice(0,visibleEnd);
 const current=history[cursor]||history[start];
 const price=current?.close??0;
 const [marks,setMarks]=useState([]);
 const maxCursor=start;
 const risk=position?Math.abs(position.entry-position.sl):0;
 const reward=position?Math.abs(position.tp-position.entry):0;
 const rr=risk?reward/risk:0;
 const clearLines=()=>{if(chartRef.current){priceLines.current.forEach(x=>{try{candleRef.current?.removePriceLine(x)}catch{}})}priceLines.current=[]};
 const addLine=(value,color,title)=>{if(!candleRef.current||!Number.isFinite(value))return;const line=candleRef.current.createPriceLine({price:value,color,lineWidth:2,lineStyle:2,axisLabelVisible:true,title});priceLines.current.push(line)};
 useEffect(()=>{
  const randomIndex=Math.floor(baseHistory.length*(.1+Math.random()*.8));
  setStartTime(baseHistory[randomIndex]?.time??baseHistory[0]?.time);
  setCursor(0);setPlaying(false);setPosition(null);setPending(null);setClosed([]);setMarks([]);setZones([]);
 },[symbol,session]);
 useEffect(()=>{
  const index=history.findIndex(c=>c.time>=startTime);
  const target=clamp(index<0?history.length-1:index,2,history.length-1);
  setCursor(target);
  setPlaying(false);
 },[history,startTime]);
 useEffect(()=>{
  if(!chartHost.current)return;
  const chart=createChart(chartHost.current,{width:chartHost.current.clientWidth,height:441,layout:{attributionLogo:false,background:{type:ColorType.Solid,color:'#FAF9F5'},textColor:'#77736b',fontFamily:'DM Sans, Arial, sans-serif'},grid:{vertLines:{color:'rgba(26,25,23,.055)'},horzLines:{color:'rgba(26,25,23,.055)'}},crosshair:{mode:CrosshairMode.Normal,vertLine:{color:'#D94318',width:1,style:2,labelBackgroundColor:'#D94318'},horzLine:{color:'#D94318',width:1,style:2,labelBackgroundColor:'#D94318'}},rightPriceScale:{borderColor:'rgba(26,25,23,.15)',scaleMargins:{top:.15,bottom:.15}},timeScale:{borderColor:'rgba(26,25,23,.15)',timeVisible:true,secondsVisible:false,rightOffset:14,barSpacing:9},handleScroll:{mouseWheel:true,pressedMouseMove:true,horzTouchDrag:true,vertTouchDrag:true},handleScale:{mouseWheel:true,pinch:true,axisPressedMouseMove:{time:true,price:true},axisDoubleClickReset:true}});
  const series=chart.addSeries(CandlestickSeries,{upColor:'#0E8A55',downColor:'#D94318',borderUpColor:'#0E8A55',borderDownColor:'#D94318',wickUpColor:'#0E8A55',wickDownColor:'#D94318'});
  chartRef.current=chart;candleRef.current=series;
  const onChartClick=param=>{if(!param?.point)return;const mode=drawModeRef.current;if(mode==='none')return;const p=series.coordinateToPrice(param.point.y);if(!Number.isFinite(p))return;if(mode==='line'){setMarks(v=>[...v,{price:p,text:'УРОВЕНЬ'}]);setDrawMode('none');setNote('Горизонтальный уровень добавлен.')}else if(mode==='rectangle'){if(zoneAnchorRef.current==null){zoneAnchorRef.current=p;setNote('Первая граница отмечена. Кликни по графику второй раз, чтобы задать вторую границу.')}else{const first=zoneAnchorRef.current;zoneAnchorRef.current=null;setZones(v=>[...v,{high:Math.max(first,p),low:Math.min(first,p)}]);setDrawMode('none');setNote('Прямоугольная ценовая зона добавлена.')}}else if(mode==='text'){const label=annotationRef.current.trim()||'Заметка';setMarks(v=>[...v,{price:p,text:label}]);setDrawMode('none');setNote('Текстовая пометка добавлена на выбранном уровне.')}};
  chart.subscribeClick(onChartClick);
  const resize=()=>chart.applyOptions({width:chartHost.current?.clientWidth||chartHost.current.clientWidth});
  const observer=new ResizeObserver(resize);observer.observe(chartHost.current);
  return()=>{observer.disconnect();chart.unsubscribeClick(onChartClick);chart.remove();chartRef.current=null;candleRef.current=null;priceLines.current=[]};
 },[]);
 useEffect(()=>{
  if(!candleRef.current||!chartRef.current||!visibleData.length)return;
  clearLines();candleRef.current.setData(visibleData);
  const lastLogical=visibleData.length-1;
  const barsAround=Math.min(55,lastLogical);
  chartRef.current.timeScale().setVisibleLogicalRange({from:lastLogical-barsAround,to:lastLogical+barsAround});
  if(position){addLine(position.entry,'#1A1917','ENTRY');addLine(position.sl,'#D94318','SL');addLine(position.tp,'#0E8A55','TP')}
  if(pending)addLine(pending.price,'#D18B18','LIMIT');
  marks.forEach(m=>addLine(m.price,'#77736b',m.text||'MARK'));
 },[visibleData,position,pending,marks]);
 const finish=(reason,candle)=>{
  if(!position)return;
  setPlaying(false);
  const pnl=reason==='SL'?-12:reason==='TP'?Math.max(1,Math.round(12*rr*100)/100):0;
  const record={id:position.id,side:position.side,result:reason,pnl,entry:position.entry,exit:reason==='SL'?position.sl:position.tp,time:candle.time,symbol,rr};
  if(!closed.some(x=>x.id===record.id)){setClosed(v=>[record,...v]);trade?.(record)}
  setPosition(null);setPending(null);setAnalysis(true);
 };
 const advance=()=>{
  if(cursor>=maxCursor){setPlaying(false);return}
  const next=history[cursor+1];setCursor(v=>Math.min(maxCursor,v+1));
  let active=position;
  if(pending){
   const touched=next.low<=pending.price&&next.high>=pending.price;
   if(touched){active={...pending,entry:pending.price,openedAt:next.time};setPosition(active);setPending(null)}
  }
  if(active){
   const hitSL=active.side==='LONG'?next.low<=active.sl:next.high>=active.sl;
   const hitTP=active.side==='LONG'?next.high>=active.tp:next.low<=active.tp;
   if(hitSL)finish('SL',next);
   else if(hitTP)finish('TP',next);
  }
 };
 useEffect(()=>{if(!playing)return;const id=setInterval(advance,850/speed);return()=>clearInterval(id)},[playing,speed,cursor,position,pending,start,history]);
 const submitOrder=side=>{
  if(position||pending)return;
  const sl=Number(slInput),tp=Number(tpInput);
  if(!Number.isFinite(sl)||!Number.isFinite(tp)||sl<=0||tp<=0||sl===price||tp===price||((side==='LONG')&&(sl>=price||tp<=price))||((side==='SHORT')&&(sl<=price||tp>=price))){setNote('Проверь уровни: для Long SL ниже цены, TP выше; для Short — наоборот.');return}
  const order={side,entry:price,sl,tp,id:'trade-'+current.time+'-'+side+'-'+price+'-'+sl+'-'+tp};
  if(limitInput.trim()){
   const limit=Number(limitInput);
   if(!Number.isFinite(limit)||limit<=0){setNote('Укажи корректную цену отложенного ордера.');return}
   setPending({...order,price:limit});setNote('Заявка ожидает первого касания цены. Воспроизведение не остановлено.');
  }else{setPosition(order);setNote('Позиция открыта по текущей цене.')}
 };
 const seek=value=>{if(position||pending){setNote('Сначала закрой позицию или отмени отложенную заявку.');return}setPlaying(false);setCursor(clamp(Number(value),0,maxCursor))};
 const stepBack=()=>seek(Math.max(0,cursor-1));
 const stepForward=()=>{setPlaying(false);if(position||pending||cursor<maxCursor)advance();else setNote('Сначала открой сделку или выставь отложенный ордер.')};
 const restart=()=>{setPlaying(false);setPosition(null);setPending(null);setCursor(0);setClosed([]);setAnalysis(false);setSession(v=>v+1)};
 const drawLine=()=>{setDrawMode('line');setAnnotation('');setNote('Кликни по графику на нужной цене, чтобы поставить горизонтальную линию.')};
 const addMark=()=>{const p=Number(annotation);if(Number.isFinite(p)&&p>0){setMarks(v=>[...v,{price:p,text:'УРОВЕНЬ'}]);setAnnotation('');setDrawMode('none');setNote('Уровень добавлен на график.')}};
 const addZone=()=>{const parts=annotation.split(',').map(Number);const a=parts[0],b=parts[1];if(Number.isFinite(a)&&Number.isFinite(b)&&a>0&&b>0&&a!==b){setZones(v=>[...v,{high:Math.max(a,b),low:Math.min(a,b)}]);setAnnotation('');setDrawMode('none');setNote('Ценовая зона добавлена на график.')}};
 const zoomIn=()=>chartRef.current?.timeScale().applyOptions({barSpacing:14});
 const zoomOut=()=>chartRef.current?.timeScale().applyOptions({barSpacing:6});
 const resetView=()=>{if(visibleData.length)chartRef.current?.timeScale().setVisibleLogicalRange({from:Math.max(0,visibleData.length-120),to:visibleData.length+14})};
 const changeTimeframe=nextTf=>{
  if(nextTf===tf)return;
  setPlaying(false);
  setStartTime(current?.time??startTime);
  setTf(nextTf);
 };
 const togglePlayback=()=>{
  if(playing){setPlaying(false);return}
  if(cursor>=maxCursor){
   setPlaying(false);
   if(!position&&!pending){
    setShowPlaybackWarning(true);
    return;
   }
   setNote('График уже дошёл до стартовой свечи. Отмотай его назад, чтобы продолжить.');
   return;
  }
  setShowPlaybackWarning(false);
  setNote('');
  setPlaying(true);
 };
 return <section className="terminal-workspace">
  <div className="terminal-main-layout"><aside className="terminal-timeframe-rail" aria-label="Таймфреймы">{TIMEFRAMES.slice().reverse().map(x=><button key={x} className={tf===x?"selected":""} onClick={()=>changeTimeframe(x)}>{x}</button>)}</aside>
   <div className="terminal-chart-column"><article className="terminal-chart-card">
    <div className="terminal-chart-heading"><div><b>{symbol}</b><span> · {tf}</span></div><div className="terminal-chart-tools"><button onClick={zoomOut}>−</button><button onClick={zoomIn}>+</button><button onClick={resetView}>Сбросить</button></div></div>
    <div className="terminal-chart terminal-tv-chart"><div ref={chartHost} className="terminal-chart-canvas terminal-chart-stage">{zones.map((z,i)=>{const a=candleRef.current?.priceToCoordinate(z.high),b=candleRef.current?.priceToCoordinate(z.low);if(a==null||b==null)return null;return <div key={i} className="terminal-zone-overlay" style={{top:Math.min(a,b),height:Math.max(2,Math.abs(b-a))}}/>})}</div><div className="terminal-chart-footer"><span>ПОКАЗАНО {visibleData.length} / {history.length} СВЕЧЕЙ</span><span>{new Date(current.time*1000).toISOString().slice(0,16).replace('T',' ') } UTC</span></div></div>
    <div className="terminal-chart-bottom"><div><small>ТЕКУЩАЯ ЦЕНА</small><b>{fmt(price)}</b></div><div><small>ПОЗИЦИЯ В ИСТОРИИ</small><b>{Math.round(visibleEnd/history.length*100)}%</b></div></div>
   </article>
   <article className="terminal-playback">
    <div className="terminal-playback-buttons"><button className="play-main" onClick={togglePlayback}>{playing?'Ⅱ Пауза':'▶ Воспроизвести'}</button><button onClick={stepBack} disabled={cursor===0}>← Назад</button><button onClick={stepForward} disabled={cursor>=maxCursor}>Вперёд →</button><button onClick={restart}>К началу</button></div>
    <div className="terminal-speed">{SPEEDS.map(x=><button key={x} className={speed===x?'selected':''} onClick={()=>setSpeed(x)}>{x}x</button>)}</div>
    <div className="terminal-scrubber"><input aria-label="Позиция на полной шкале исторических свечей" type="range" min="0" max={history.length-1} value={cursor} onChange={e=>seek(Math.min(Number(e.target.value),maxCursor))}/><div><span>0</span><span>{cursor.toLocaleString('ru-RU')} / {(history.length-1).toLocaleString('ru-RU')}</span><span>{history.length-1}</span></div></div>
   </article>
   </div>
   <aside className="terminal-controls-column">
    <article className="terminal-order-card"><div className="terminal-card-heading"><div><span>ТОРГОВАЯ ПАНЕЛЬ</span><h2>{position?'Открытая позиция':pending?'Отложенный ордер':'Новый ордер'}</h2></div><span className={position?'position-live':'position-idle'}>{position?'В РЫНКЕ':pending?'ОЖИДАЕТ':'ГОТОВ'}</span></div>
     <label className="terminal-field">Stop Loss<input type="number" step="any" value={slInput} onChange={e=>setSlInput(e.target.value)} placeholder={fmt(price-(symbol==='EUR/USD'?.001:10))}/></label>
     <label className="terminal-field">Take Profit<input type="number" step="any" value={tpInput} onChange={e=>setTpInput(e.target.value)} placeholder={fmt(price+(symbol==='EUR/USD'?.002:20))}/></label>
     <label className="terminal-field">Цена отложенного входа <input type="number" step="any" value={limitInput} onChange={e=>setLimitInput(e.target.value)} placeholder="Пусто = рыночный ордер"/></label>
     <div className="terminal-order-buttons"><button className="terminal-long" disabled={!!position||!!pending} onClick={()=>submitOrder('LONG')}>Long ↗</button><button className="terminal-short" disabled={!!position||!!pending} onClick={()=>submitOrder('SHORT')}>Short ↘</button></div>
     {position&&<div className="terminal-position-info"><div><small>ВХОД</small><b>{fmt(position.entry)}</b></div><div><small>R:R</small><b>1 : {rr.toFixed(2)}</b></div><div><small>SL</small><b className="red">{fmt(position.sl)}</b></div><div><small>TP</small><b className="green">{fmt(position.tp)}</b></div><button className="terminal-cancel" onClick={()=>{setPosition(null);setNote('Позиция закрыта вручную без начисления очков.')}}>Закрыть вручную</button></div>}
     {pending&&<div className="terminal-pending"><b>{pending.side} LIMIT · {fmt(pending.price)}</b><button onClick={()=>{setPending(null);setNote('Отложенная заявка отменена.')}}>Отменить заявку</button></div>}
     <p className="terminal-note">{note||'Ордер исполнится по правилам исторических OHLC-свечей. При касании SL и TP в одной свече приоритет у SL.'}</p>
    </article>
    <article className="terminal-order-card"><div className="terminal-draw-tools"><button onClick={drawLine}>＋ Уровень</button><button onClick={()=>{setAnnotation('');zoneAnchorRef.current=null;setDrawMode('rectangle');setNote('Кликни по графику дважды: верхняя и нижняя границы прямоугольной зоны.')}}>Прямоугольник</button><button onClick={()=>{setAnnotation('');setDrawMode('text');setNote('Введи подпись ниже и кликни по графику на нужной цене.')}}>Текст</button><button onClick={()=>{setMarks([]);setNote('Разметка очищена.')}}>Очистить</button></div>
     {drawMode==='line'&&<div className="terminal-annotation"><input type="number" value={annotation} onChange={e=>setAnnotation(e.target.value)} placeholder="Цена уровня"/><button onClick={addMark}>Добавить отметку</button></div>}
     {drawMode==='text'&&<div className="terminal-annotation"><input value={annotation} onChange={e=>setAnnotation(e.target.value)} placeholder="Текст заметки"/><button onClick={()=>{if(annotation.trim()){setMarks(v=>[...v,{price,text:annotation.trim()}]);setAnnotation('');setDrawMode('none');setNote('Текстовая заметка добавлена.')}}}>Добавить текст</button></div>}{drawMode==='rectangle'&&<div className="terminal-annotation"><input value={annotation} onChange={e=>setAnnotation(e.target.value)} placeholder="Верхняя цена, нижняя цена"/><button onClick={addZone}>Добавить зону</button></div>}
     <p className="terminal-note">Кликни по графику, чтобы добавить разметку. Для прямоугольника нужны два клика; текст привязывается к выбранной цене.</p>
    </article>
    {analysis&&closed.length>0&&<article className="terminal-order-card"><div className="terminal-card-heading"><div><span>РАЗБОР СДЕЛКИ</span><h2>Результат</h2></div></div><p className="terminal-note">Последняя сделка: {closed[0].side} · {closed[0].result} · {closed[0].pnl>0?'+':''}{closed[0].pnl} PTS. Исторический график и текущая разметка сохранены в этой сессии.</p><button className="terminal-cancel" onClick={()=>setAnalysis(false)}>Скрыть анализ</button></article>}
   </aside>
  </div>
  {showPlaybackWarning&&<div className="terminal-warning-backdrop" role="presentation" onClick={()=>setShowPlaybackWarning(false)}>
   <div className="terminal-warning-modal" role="dialog" aria-modal="true" aria-labelledby="terminal-warning-title" onClick={e=>e.stopPropagation()}>
    <div className="terminal-warning-mark">!</div>
    <span className="terminal-warning-eyebrow">ВОСПРОИЗВЕДЕНИЕ НЕДОСТУПНО</span>
    <h2 id="terminal-warning-title">Сначала открой сделку</h2>
    <p>Чтобы запустить воспроизведение исторических свечей, открой позицию Long/Short или выставь отложенный ордер.</p>
    <button onClick={()=>setShowPlaybackWarning(false)}>Понятно</button>
   </div>
  </div>}
 </section>;
}
