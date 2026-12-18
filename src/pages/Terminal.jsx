import React,{useEffect,useMemo,useRef,useState} from 'react';
import {createChart,CandlestickSeries,ColorType,CrosshairMode} from 'lightweight-charts';
import { createChartAnchor, projectAnchor, projectDrawings } from '../drawing/DrawingEngine.js';
import { loadMarketHistory } from '../data/marketData.js';

const TIMEFRAMES=['MN1','W1','D1','H12','H8','H6','H4','H2','H1','M30','M15','M5','M1'];
const SPEEDS=[1,2,5,10];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const fmt=(n)=>Number(n).toLocaleString('ru-RU',{minimumFractionDigits:5,maximumFractionDigits:5});
const tfSeconds={MN1:2592000,W1:604800,D1:86400,H12:43200,H8:28800,H6:21600,H4:14400,H2:7200,H1:3600,M30:1800,M15:900,M5:300,M1:60};

function periodStart(time,tf){
 const d=new Date(time*1000);
 if(tf==='MN1')return Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1)/1000;
 if(tf==='W1'){
  const day=(d.getUTCDay()+6)%7;
  return Math.floor(Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()-day)/1000);
 }
 if(tf==='D1')return Math.floor(time/86400)*86400;
 return Math.floor(time/tfSeconds[tf])*tfSeconds[tf];
}
function aggregate(base,tf){
 if(tf==='M1')return base;
 const groups=new Map();
 base.forEach(c=>{
  const start=periodStart(c.time,tf);
  const old=groups.get(start);
  if(!old)groups.set(start,{time:start,open:c.open,high:c.high,low:c.low,close:c.close});
  else{old.high=Math.max(old.high,c.high);old.low=Math.min(old.low,c.low);old.close=c.close;}
 });
 return [...groups.values()];
}
function indexAtOrBefore(data,time){
 let lo=0,hi=data.length-1,best=-1;
 while(lo<=hi){
  const mid=(lo+hi)>>1;
  if(data[mid].time<=time){best=mid;lo=mid+1;}
  else hi=mid-1;
 }
 return best;
}
function indexAtOrAfter(data,time){
 let lo=0,hi=data.length;
 while(lo<hi){
  const mid=(lo+hi)>>1;
  if(data[mid].time<time)lo=mid+1;
  else hi=mid;
 }
 return lo;
}

export default function Terminal({trade,balance,symbol='EUR/USD',setSymbol,initialTime=null}){
 const[tf,setTf]=useState('H1'),[playing,setPlaying]=useState(false),[speed,setSpeed]=useState(1),[showPlaybackWarning,setShowPlaybackWarning]=useState(false);
 const[position,setPosition]=useState(null),[pending,setPending]=useState(null),[drawMode,setDrawMode]=useState('none');
 const[annotation,setAnnotation]=useState(''),[note,setNote]=useState(''),[analysis,setAnalysis]=useState(false);
 const[editDrawingId,setEditDrawingId]=useState(null),[editPointIndex,setEditPointIndex]=useState(null),[noteModal,setNoteModal]=useState(false),[noteDraft,setNoteDraft]=useState(''),[noteAnchor,setNoteAnchor]=useState(null),[editingTextId,setEditingTextId]=useState(null);
 const chartHost=useRef(null),chartRef=useRef(null),candleRef=useRef(null),priceLines=useRef([]),drawModeRef=useRef('cursor'),annotationRef=useRef('');
 const[baseHistory,setBaseHistory]=useState([]),[dataLoading,setDataLoading]=useState(true),[dataError,setDataError]=useState('');
 const[replayTime,setReplayTime]=useState(null),[replayStartTime,setReplayStartTime]=useState(null);
 const[slInput,setSlInput]=useState(''),[tpInput,setTpInput]=useState(''),[limitInput,setLimitInput]=useState('');
 const[closed,setClosed]=useState([]),[zones,setZones]=useState([]);
 const[drawings,setDrawings]=useState([]),[draftPoint,setDraftPoint]=useState(null),[selectedDrawing,setSelectedDrawing]=useState(null),[viewVersion,setViewVersion]=useState(0),[renderedDrawings,setRenderedDrawings]=useState([]),[renderedDraft,setRenderedDraft]=useState(null),[drawingArea,setDrawingArea]=useState({width:1,height:1});
 const[marks,setMarks]=useState([]);
 const draftPointRef=useRef(null),drawingsRef=useRef([]),editDrawingRef=useRef(null),editPointIndexRef=useRef(null),dragHandleRef=useRef(null);
 const renderedDrawingsRef=useRef([]),selectedDrawingRef=useRef(null);
 renderedDrawingsRef.current=renderedDrawings;selectedDrawingRef.current=selectedDrawing;
 useEffect(()=>{drawModeRef.current=drawMode;annotationRef.current=annotation;draftPointRef.current=draftPoint;drawingsRef.current=drawings;editDrawingRef.current=editDrawingId;editPointIndexRef.current=editPointIndex},[drawMode,annotation,draftPoint,drawings,editDrawingId,editPointIndex]);

 const history=useMemo(()=>aggregate(baseHistory,tf),[baseHistory,tf]);
 const historyRef=useRef(history);historyRef.current=history;
 const tfRef=useRef(tf);tfRef.current=tf;
 const cursor=useMemo(()=>indexAtOrBefore(baseHistory,(replayTime??0)-60),[baseHistory,replayTime]);
 const maxCursor=baseHistory.length-1;
 const visibleData=useMemo(()=>{
  if(cursor<0||!baseHistory.length)return [];
  if(tf==='M1')return history.slice(0,cursor+1);
  const currentM1=baseHistory[cursor];
  if(!currentM1)return [];
  const groupStart=periodStart(currentM1.time,tf);
  const barIndex=indexAtOrAfter(history,groupStart);
  const minuteIndex=indexAtOrAfter(baseHistory,groupStart);
  const partial=aggregate(baseHistory.slice(minuteIndex,cursor+1),tf).at(-1);
  return [...history.slice(0,barIndex),...(partial?[partial]:[])];
 },[baseHistory,cursor,tf,history]);
 const visibleEnd=visibleData.length;
 const visibleDataRef=useRef(visibleData);visibleDataRef.current=visibleData;
 const current=visibleData[visibleData.length-1]||null;
 const price=current?.close??0;
 const risk=position?Math.abs(position.entry-position.sl):0;
 const reward=position?Math.abs(position.tp-position.entry):0;
 const rr=risk?reward/risk:0;

 useEffect(()=>{
  let cancelled=false;
  setDataLoading(true);setDataError('');setBaseHistory([]);setReplayTime(null);setReplayStartTime(null);
  loadMarketHistory(symbol).then(data=>{
   if(cancelled)return;
   if(!data.length){setBaseHistory([]);setDataError('Исторические данные не найдены. Сначала импортируй ZIP-архив M1 в разделе «Архив».');return;}
   setBaseHistory(data);
   const parsed=initialTime?(Date.parse(initialTime.endsWith('Z')?initialTime:(initialTime.length===16?initialTime+':00Z':initialTime+'Z'))/1000):NaN;
   const defaultTime=data[Math.floor(data.length*.35)].time+60;
   const requested=Number.isFinite(parsed)?parsed:defaultTime;
   const bounded=Math.max(data[0].time+60,Math.min(data[data.length-1].time+60,requested));
   const index=indexAtOrBefore(data,bounded-60);
   const actualTime=data[Math.max(0,index)].time+60;
   setReplayTime(actualTime);setReplayStartTime(actualTime);
   setPlaying(false);setPosition(null);setPending(null);setClosed([]);setMarks([]);setZones([]);
   setDrawings([]);setDraftPoint(null);setSelectedDrawing(null);setDrawMode('cursor');
  }).catch(error=>{
   if(!cancelled){setBaseHistory([]);setDataError(error?.message||'Не удалось загрузить исторические данные.');}
  }).finally(()=>{if(!cancelled)setDataLoading(false)});
  return()=>{cancelled=true};
 },[symbol,initialTime]);

 const clearLines=()=>{if(chartRef.current){priceLines.current.forEach(x=>{try{candleRef.current?.removePriceLine(x)}catch{}})}priceLines.current=[];};
 const addLine=(value,color,title)=>{if(!candleRef.current||!Number.isFinite(value))return;const line=candleRef.current.createPriceLine({price:value,color,lineWidth:2,lineStyle:2,axisLabelVisible:true,title});priceLines.current.push(line);};
 const drawingHitTest=(x,y)=>{
  const tolerance=10;
  const currentRendered=renderedDrawingsRef.current;
  for(let i=currentRendered.length-1;i>=0;i--){
   const item=currentRendered[i],d=item.drawing,p=item.points,a=p[0],b=p[1]||a;
   if(d.type==='hline'&&Math.abs(y-a.y)<=tolerance)return d.id;
   if(d.type==='vline'&&Math.abs(x-a.x)<=tolerance)return d.id;
   if(d.type==='rectangle'){
    const left=Math.min(a.x,b.x),right=Math.max(a.x,b.x),top=Math.min(a.y,b.y),bottom=Math.max(a.y,b.y);
    if(x>=left-tolerance&&x<=right+tolerance&&y>=top-tolerance&&y<=bottom+tolerance)return d.id;
   }else if(d.type==='text'){
    const width=Math.max(24,(d.text||'Заметка').length*7);
    if(x>=a.x&&x<=a.x+width&&y>=a.y-24&&y<=a.y+5)return d.id;
   }else if(d.type!=='hline'&&d.type!=='vline'){
    const dx=b.x-a.x,dy=b.y-a.y,len2=dx*dx+dy*dy;
    const t=len2?clamp(((x-a.x)*dx+(y-a.y)*dy)/len2,0,1):0;
    if(Math.hypot(x-(a.x+t*dx),y-(a.y+t*dy))<=tolerance)return d.id;
   }
  }
  return null;
 };
 useEffect(()=>{
  if(!chartHost.current)return;
  const host=chartHost.current;
  const chart=createChart(host,{autoSize:true,width:Math.max(1,host.clientWidth),height:Math.max(1,host.clientHeight),layout:{attributionLogo:false,background:{type:ColorType.Solid,color:'#FAF9F5'},textColor:'#77736b',fontFamily:'DM Sans, Arial, sans-serif'},grid:{vertLines:{color:'rgba(26,25,23,.055)'},horzLines:{color:'rgba(26,25,23,.055)'}},crosshair:{mode:CrosshairMode.Normal,vertLine:{color:'#D94318',width:1,style:2,labelBackgroundColor:'#D94318'},horzLine:{color:'#D94318',width:1,style:2,labelBackgroundColor:'#D94318'}},rightPriceScale:{visible:true,borderColor:'rgba(26,25,23,.15)',scaleMargins:{top:.15,bottom:.15}},timeScale:{visible:true,borderColor:'rgba(26,25,23,.15)',timeVisible:true,secondsVisible:false,rightOffset:14,barSpacing:9},handleScroll:{mouseWheel:true,pressedMouseMove:true,horzTouchDrag:true,vertTouchDrag:true},handleScale:{mouseWheel:true,pinch:true,axisPressedMouseMove:{time:true,price:true},axisDoubleClickReset:true}});
  const series=chart.addSeries(CandlestickSeries,{upColor:'#0E8A55',downColor:'#D94318',borderUpColor:'#0E8A55',borderDownColor:'#D94318',wickUpColor:'#0E8A55',wickDownColor:'#D94318',priceFormat:{type:'price',precision:5,minMove:0.00001}});
  chartRef.current=chart;candleRef.current=series;
  const onChartClick=param=>{
   if(!param?.point)return;const mode=drawModeRef.current;if(mode==='cursor'&&editDrawingRef.current==null){const hit=drawingHitTest(param.point.x,param.point.y);setSelectedDrawing(hit);selectedDrawingRef.current=hit;if(hit!=null){const d=drawingsRef.current.find(x=>x.id===hit);if(d?.type==='text'&&window.__urxoLastDrawingClick===hit){setNoteAnchor(d.points[0]);setNoteDraft(d.text||'');setEditingTextId(d.id);setNoteModal(true);window.__urxoLastDrawingClick=null}else window.__urxoLastDrawingClick=hit;}return;}
   const point=createChartAnchor({chart,series,point:param.point,timeframeSeconds:tfSeconds[tfRef.current],timeframe:tfRef.current,data:visibleDataRef.current});
   if(!point)return;
   if(editDrawingRef.current!=null){const id=editDrawingRef.current,index=editPointIndexRef.current;const target=drawingsRef.current.find(x=>x.id===id);if(!target)return;const nextPoints=target.points.map((p,i)=>i===index?point:p);setDrawings(v=>v.map(x=>x.id===id?{...x,points:nextPoints}:x));if(target.points.length>1&&index===0){editPointIndexRef.current=1;setEditPointIndex(1);setNote('Первая точка изменена. Укажи новую вторую точку.');}else{editDrawingRef.current=null;editPointIndexRef.current=null;setEditDrawingId(null);setEditPointIndex(null);setDrawMode('cursor');setNote('Положение рисунка обновлено.');}return;}
   if(mode==='hline'||mode==='vline'){setDrawings(v=>[...v,{id:Date.now()+Math.random(),type:mode,points:[point],text:''}]);setSelectedDrawing(null);setDrawMode('cursor');setNote('Рисунок добавлен на график.');return;}
   if(mode==='text'){setNoteAnchor(point);setNoteDraft('');setEditingTextId(null);setNoteModal(true);return;}
   if(!draftPointRef.current){draftPointRef.current=point;setDraftPoint(point);setNote('Первая точка установлена. Двигай мышь для предпросмотра, второй клик завершит линию.');return;}
   const first=draftPointRef.current;
   const startAnchor={time:first.time,price:first.price};
   const endAnchor={time:point.time,price:point.price};
   const completed={id:Date.now()+Math.random(),type:mode,points:[startAnchor,endAnchor],text:''};
   setDrawings(v=>[...v,completed]);
   draftPointRef.current=null;
   setDraftPoint(null);
   setSelectedDrawing(completed.id);
   setDrawMode('cursor');
   setViewVersion(v=>v+1);
   setNote('Рисунок сохранён.');

  };
  const onChartMove=param=>{
   if(!draftPointRef.current||!param?.point)return;
   const preview=createChartAnchor({chart,series,point:param.point,timeframeSeconds:tfSeconds[tfRef.current],timeframe:tfRef.current,data:visibleDataRef.current});
   if(preview)setDraftPoint({...draftPointRef.current,preview});
  };
  chart.subscribeClick(onChartClick);
  chart.subscribeCrosshairMove(onChartMove);
  const resize=()=>{const el=chartHost.current;if(!el)return;const width=Math.max(1,el.clientWidth||el.getBoundingClientRect().width),height=Math.max(1,el.clientHeight||el.getBoundingClientRect().height);chart.applyOptions({width,height});chart.timeScale().applyOptions({rightOffset:14});setViewVersion(v=>v+1)};
  const onRangeChange=()=>setViewVersion(v=>v+1);
  const pointFromEvent=e=>{const r=host.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}};
  const onDrawingPointerDown=e=>{
   if(drawModeRef.current!=='cursor'||draftPointRef.current)return;
   const p=pointFromEvent(e);
   const chosen=drawingsRef.current.find(d=>d.id===selectedDrawingRef.current);
   let drag=null;
   // First try to grab an existing control handle to resize/re-shape.
   if(chosen){
    const item=renderedDrawingsRef.current.find(x=>x.drawing.id===chosen.id);
    if(item){
     let bestDist=12;
     item.points.forEach((q,index)=>{const dist=Math.hypot(p.x-q.x,p.y-q.y);if(dist<bestDist){drag={id:chosen.id,mode:'point',index};bestDist=dist}});
    }
   }
   // Otherwise clicking anywhere on a drawing moves the whole object.
   const hit=drawingHitTest(p.x,p.y);
   if(!drag&&hit!=null){
    const d=drawingsRef.current.find(x=>x.id===hit);
    const start=createChartAnchor({chart,series,point:p,timeframeSeconds:tfSeconds[tfRef.current],timeframe:tfRef.current,data:visibleDataRef.current});
    if(d&&start)drag={id:hit,mode:'move',start,originalPoints:d.points.map(q=>({...q}))};
    setSelectedDrawing(hit);selectedDrawingRef.current=hit;
   }
   if(drag){
    dragHandleRef.current=drag;
    try{host.setPointerCapture(e.pointerId)}catch{}
    e.preventDefault();e.stopPropagation();
   }
  };
  const onDrawingPointerMove=e=>{
   const drag=dragHandleRef.current;
   if(!drag)return;
   const p=pointFromEvent(e),anchor=createChartAnchor({chart,series,point:p,timeframeSeconds:tfSeconds[tfRef.current],timeframe:tfRef.current,data:visibleDataRef.current});
   if(!anchor)return;
   if(drag.mode==='point'){
    const {id,index}=drag;
    setDrawings(v=>v.map(d=>d.id===id?{...d,points:d.points.map((q,i)=>i===index?anchor:q)}:d));
   }else{
    const deltaTime=anchor.time-drag.start.time;
    const deltaPrice=anchor.price-drag.start.price;
    setDrawings(v=>v.map(d=>d.id===drag.id?{...d,points:drag.originalPoints.map(q=>({...q,time:q.time+deltaTime,price:q.price+deltaPrice}))}:d));
   }
   setViewVersion(v=>v+1);
  };
  const onDrawingPointerUp=()=>{if(dragHandleRef.current){dragHandleRef.current=null;setNote('Рисунок изменён.')}setViewVersion(v=>v+1)};
  chart.timeScale().subscribeVisibleLogicalRangeChange(onRangeChange);
  host.addEventListener('pointerdown',onDrawingPointerDown,true);
  host.addEventListener('pointermove',onDrawingPointerMove,true);
  host.addEventListener('pointerup',onDrawingPointerUp,true);
  host.addEventListener('pointerup',onRangeChange);
  host.addEventListener('wheel',onRangeChange,{passive:true});
  const observer=new ResizeObserver(resize);observer.observe(host);window.addEventListener('resize',resize);requestAnimationFrame(resize);
  return()=>{observer.disconnect();window.removeEventListener('resize',resize);chart.timeScale().unsubscribeVisibleLogicalRangeChange(onRangeChange);host.removeEventListener('pointerdown',onDrawingPointerDown,true);host.removeEventListener('pointermove',onDrawingPointerMove,true);host.removeEventListener('pointerup',onDrawingPointerUp,true);host.removeEventListener('pointerup',onRangeChange);host.removeEventListener('wheel',onRangeChange);chart.unsubscribeClick(onChartClick);chart.unsubscribeCrosshairMove(onChartMove);chart.remove();chartRef.current=null;candleRef.current=null;priceLines.current=[]};
 },[]);
 useEffect(()=>{
  if(!candleRef.current||!chartRef.current)return;
  clearLines();candleRef.current.setData(visibleData);
  if(!visibleData.length)return;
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
  const next=baseHistory[cursor+1];if(!next){setPlaying(false);return;}setReplayTime(next.time+60);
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
 useEffect(()=>{if(!playing)return;const id=setInterval(advance,850/speed);return()=>clearInterval(id)},[playing,speed,cursor,position,pending,baseHistory]);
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
 const seek=value=>{if(position||pending){setNote('Сначала закрой позицию или отмени отложенную заявку.');return}const index=clamp(Number(value),0,maxCursor);if(!baseHistory[index])return;setPlaying(false);setReplayTime(baseHistory[index].time+60)};
 const stepBack=()=>seek(Math.max(0,cursor-1));
 const stepForward=()=>{setPlaying(false);if(position||pending||cursor<maxCursor)advance();else setNote('Сначала открой сделку или выставь отложенный ордер.')};
 const restart=()=>{setPlaying(false);setPosition(null);setPending(null);if(replayStartTime!=null)setReplayTime(replayStartTime);setClosed([]);setAnalysis(false)};
 const drawingTools=[{id:'cursor',label:'Курсор',icon:'↖'},{id:'trend',label:'Трендовая',icon:'／'},{id:'hline',label:'Горизонтальная',icon:'↔'},{id:'vline',label:'Вертикальная',icon:'↕'},{id:'rectangle',label:'Прямоугольник',icon:'▱'},{id:'arrow',label:'Стрелка',icon:'➜'},{id:'text',label:'Текст',icon:'T'}];
 const chooseDrawingTool=tool=>{drawModeRef.current=tool;draftPointRef.current=null;editDrawingRef.current=null;editPointIndexRef.current=null;setEditDrawingId(null);setEditPointIndex(null);setDrawMode(tool);setDraftPoint(null);setNote(tool==='cursor'?'Режим курсора.':tool==='hline'||tool==='vline'||tool==='text'?'Кликни по графику, чтобы поставить инструмент.':'Кликни по графику дважды: первая и вторая точки.');};
 const removeSelectedDrawing=()=>{if(selectedDrawing==null)return;setDrawings(v=>v.filter(x=>x.id!==selectedDrawing));setSelectedDrawing(null);setEditDrawingId(null);setEditPointIndex(null);editDrawingRef.current=null;editPointIndexRef.current=null};
 const beginEditSelected=()=>{const d=drawings.find(x=>x.id===selectedDrawing);if(!d)return;editDrawingRef.current=d.id;editPointIndexRef.current=0;setEditDrawingId(d.id);setEditPointIndex(0);setDrawMode('cursor');setDraftPoint(null);draftPointRef.current=null;setNote(d.points.length>1?'Кликни по графику, чтобы задать новую первую точку. Затем укажи вторую.':'Кликни по графику, чтобы переместить рисунок.');};
 const openTextEditor=()=>{const d=drawings.find(x=>x.id===selectedDrawing);if(!d||d.type!=='text')return;setNoteAnchor(d.points[0]);setNoteDraft(d.text||'');setEditingTextId(d.id);setNoteModal(true)};
 const saveNote=()=>{const value=noteDraft.trim();if(!value){setNote('Введи текст заметки.');return;}if(editingTextId!=null){setDrawings(v=>v.map(x=>x.id===editingTextId?{...x,text:value}:x));setNote('Текст заметки обновлён.')}else if(noteAnchor){setDrawings(v=>[...v,{id:Date.now()+Math.random(),type:'text',points:[noteAnchor],text:value}]);setNote('Заметка добавлена на график.')}setNoteModal(false);setNoteAnchor(null);setEditingTextId(null);setDrawMode('cursor')};
 useEffect(()=>{
  const chart=chartRef.current,series=candleRef.current,host=chartHost.current;
  if(!chart||!series||!host){setRenderedDrawings([]);setRenderedDraft(null);return}
  try{
   const hostWidth=Math.max(1,host.clientWidth||host.getBoundingClientRect().width);
   const hostHeight=Math.max(1,host.clientHeight||host.getBoundingClientRect().height);
   const width=Math.max(1,Math.min(hostWidth,chart.timeScale().width()));
   const timeScaleHeight=typeof chart.timeScale().height==='function'?chart.timeScale().height():30;
   const height=Math.max(1,hostHeight-timeScaleHeight);
   const timeframeSeconds=tfSeconds[tfRef.current];
   const next=projectDrawings({chart,series,drawings,data:visibleDataRef.current,timeframeSeconds,timeframe:tfRef.current}).map(item=>({...item,width,height}));
   setDrawingArea({width,height});
   setRenderedDrawings(next);
   setRenderedDraft(draftPoint?{...projectAnchor({chart,series,anchor:draftPoint.preview||draftPoint,data:visibleDataRef.current,timeframeSeconds,timeframe:tfRef.current}),first:projectAnchor({chart,series,anchor:draftPoint,data:visibleDataRef.current,timeframeSeconds,timeframe:tfRef.current})}:null);
  }catch(error){
   console.error('URXO drawing render failed:',error);
   setRenderedDrawings([]);
   setRenderedDraft(null);
  }
 },[drawings,draftPoint,viewVersion,selectedDrawing,visibleData]);
 const zoomIn=()=>chartRef.current?.timeScale().applyOptions({barSpacing:14});
 const zoomOut=()=>chartRef.current?.timeScale().applyOptions({barSpacing:6});
 const resetView=()=>{if(visibleData.length)chartRef.current?.timeScale().setVisibleLogicalRange({from:Math.max(0,visibleData.length-120),to:visibleData.length+14})};
 const changeTimeframe=nextTf=>{
  if(nextTf===tf)return;
  setPlaying(false);
  setTf(nextTf);
 };
 const replayInputValue=replayTime==null?'':new Date(replayTime*1000).toISOString().slice(0,16);
 const minReplayInput=baseHistory.length?new Date((baseHistory[0].time+60)*1000).toISOString().slice(0,16):'';
 const maxReplayInput=baseHistory.length?new Date((baseHistory[baseHistory.length-1].time+60)*1000).toISOString().slice(0,16):'';
 const changeReplayTime=value=>{
  if(!value||!baseHistory.length)return;
  const parsed=Date.parse(value+':00Z')/1000;
  if(!Number.isFinite(parsed))return;
  const index=indexAtOrBefore(baseHistory,parsed-60);
  const target=baseHistory[clamp(index,0,maxCursor)];
  if(!target)return;
  setPlaying(false);setPosition(null);setPending(null);
  const nextTime=target.time+60;
  setReplayTime(nextTime);setReplayStartTime(nextTime);
 };
 const togglePlayback=()=>{
  if(playing){setPlaying(false);return}
  if(cursor>=maxCursor){
   setPlaying(false);
   if(!position&&!pending){
    setShowPlaybackWarning(true);
    return;
   }
   setNote('График уже дошёл до последней доступной минуты. Выбери более раннее время, чтобы продолжить.');
   return;
  }
  setShowPlaybackWarning(false);
  setNote('');
  setPlaying(true);
 };
 return <section className="terminal-workspace">
  {(dataLoading||!baseHistory.length)&&<div className="terminal-data-state">{dataLoading?'Загружаю исторические данные M1...':dataError||'Нет загруженных исторических данных.'}</div>}<div className="terminal-main-layout"><aside className="terminal-timeframe-rail" aria-label="Таймфреймы">{TIMEFRAMES.slice().reverse().map(x=><button key={x} className={tf===x?"selected":""} onClick={()=>changeTimeframe(x)}>{x}</button>)}</aside>
   <div className="terminal-chart-column"><article className="terminal-chart-card">
    <div className="terminal-chart-heading"><div><b>{symbol}</b><span> · {tf}</span></div><label className="terminal-replay-time">ДАТА И ВРЕМЯ UTC<input type="datetime-local" value={replayInputValue} min={minReplayInput} max={maxReplayInput} disabled={!baseHistory.length||dataLoading} onChange={e=>changeReplayTime(e.target.value)}/></label><div className="terminal-chart-tools"><button onClick={zoomOut}>−</button><button onClick={zoomIn}>+</button><button onClick={resetView}>Сбросить</button></div></div>
    <div className="terminal-chart terminal-tv-chart"><div className="terminal-drawing-stage"><div ref={chartHost} className="terminal-chart-canvas terminal-chart-stage"></div><div className="terminal-drawing-clip" style={{width:drawingArea.width,height:drawingArea.height}}><svg className="terminal-drawing-overlay" data-view={viewVersion} viewBox={`0 0 ${drawingArea.width} ${drawingArea.height}`} preserveAspectRatio="none"><defs><marker id="urxo-arrow-head" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L0,6 L7,3 z" fill="#D94318"/></marker></defs>{renderedDrawings.map(({drawing:d,points:q,width:w,height:h})=>{const a=q[0],b=q[1]||a,color=selectedDrawing===d.id?"#D94318":"#D18B18";if(d.type==="hline")return <g key={d.id}><line x1="0" x2={w} y1={a.y} y2={a.y} stroke={color} strokeWidth="1.5" strokeDasharray="6 4"/><text x="8" y={a.y-6} fill={color} fontSize="11">{fmt(d.points[0].price)}</text></g>;if(d.type==="vline")return <line key={d.id} x1={a.x} x2={a.x} y1="0" y2={h} stroke={color} strokeWidth="1.5" strokeDasharray="6 4"/>;if(d.type==="text")return <text key={d.id} x={a.x+5} y={a.y-8} fill={color} fontSize="13" fontWeight="700">{d.text}</text>;if(d.type==="rectangle")return <rect key={d.id} x={Math.min(a.x,b.x)} y={Math.min(a.y,b.y)} width={Math.max(1,Math.abs(b.x-a.x))} height={Math.max(1,Math.abs(b.y-a.y))} fill="rgba(217,67,24,.10)" stroke={color} strokeWidth="1.5"/>;return <g key={d.id}><line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={color} strokeWidth="1.8" markerEnd={d.type==="arrow"?"url(#urxo-arrow-head)":undefined}/></g>})}{renderedDrawings.filter(x=>x.drawing.id===selectedDrawing).map(({drawing:d,points:q})=><g key={'handles-'+d.id}>{q.map((p,i)=><circle key={i} cx={p.x} cy={p.y} r="5" fill="#FAF9F5" stroke="#D94318" strokeWidth="2"/>)}</g>)}{renderedDraft&&<>{draftPoint?.preview&&renderedDraft.first&&(drawMode==="rectangle"?<rect x={Math.min(renderedDraft.first.x,renderedDraft.x)} y={Math.min(renderedDraft.first.y,renderedDraft.y)} width={Math.max(1,Math.abs(renderedDraft.x-renderedDraft.first.x))} height={Math.max(1,Math.abs(renderedDraft.y-renderedDraft.first.y))} fill="rgba(217,67,24,.10)" stroke="#D94318" strokeWidth="1.5" strokeDasharray="5 4"/>:<line x1={renderedDraft.first.x} y1={renderedDraft.first.y} x2={renderedDraft.x} y2={renderedDraft.y} stroke="#D94318" strokeWidth="1.8" strokeDasharray="5 4"/>)}<circle cx={renderedDraft.x} cy={renderedDraft.y} r="5" fill="#D94318" stroke="#FAF9F5" strokeWidth="2"/></>}</svg></div></div><div className="terminal-chart-footer"><span>ПОКАЗАНО {visibleData.length} / {history.length} СВЕЧЕЙ</span><span>{replayTime?new Date(replayTime*1000).toISOString().slice(0,16).replace('T',' '):'—'} UTC</span></div></div>
    <div className="terminal-chart-bottom"><div><small>ТЕКУЩАЯ ЦЕНА</small><b>{fmt(price)}</b></div><div><small>ПОЗИЦИЯ В ИСТОРИИ</small><b>{maxCursor>0?Math.round(cursor/maxCursor*100):0}%</b></div></div>
   </article>
   <article className="terminal-playback">
    <div className="terminal-playback-buttons"><button className="play-main" onClick={togglePlayback}>{playing?'Ⅱ Пауза':'▶ Воспроизвести'}</button><button onClick={stepBack} disabled={!baseHistory.length||cursor<=0}>← Назад</button><button onClick={stepForward} disabled={!baseHistory.length||cursor>=maxCursor}>Вперёд →</button><button onClick={restart}>К началу</button></div>
    <div className="terminal-speed">{SPEEDS.map(x=><button key={x} className={speed===x?'selected':''} onClick={()=>setSpeed(x)}>{x}x</button>)}</div>
    <div className="terminal-scrubber"><input aria-label="Момент воспроизведения на минутной истории" type="range" min="0" max={Math.max(0,maxCursor)} value={Math.max(0,cursor)} onChange={e=>seek(Math.min(Number(e.target.value),maxCursor))}/><div><span>{minReplayInput.replace('T',' ')}</span><span>{replayInputValue.replace('T',' ') } UTC</span><span>{maxReplayInput.replace('T',' ')}</span></div></div>
   </article>
   </div>
   <aside className="terminal-controls-column">
    <article className="terminal-order-card"><div className="terminal-card-heading"><div><span>ТОРГОВАЯ ПАНЕЛЬ</span><h2>{position?'Открытая позиция':pending?'Отложенный ордер':'Новый ордер'}</h2></div><span className={position?'position-live':'position-idle'}>{position?'В РЫНКЕ':pending?'ОЖИДАЕТ':'ГОТОВ'}</span></div>
     <label className="terminal-field">Stop Loss<input type="number" step="any" value={slInput} onChange={e=>setSlInput(e.target.value)} placeholder={fmt(price-(symbol==='EUR/USD'?.001:10))}/></label>
     <label className="terminal-field">Take Profit<input type="number" step="any" value={tpInput} onChange={e=>setTpInput(e.target.value)} placeholder={fmt(price+(symbol==='EUR/USD'?.002:20))}/></label>
     <label className="terminal-field">Цена отложенного входа <input type="number" step="any" value={limitInput} onChange={e=>setLimitInput(e.target.value)} placeholder="Пусто = рыночный ордер"/></label>
     <div className="terminal-order-buttons"><button className="terminal-long" disabled={!current||!!position||!!pending} onClick={()=>submitOrder('LONG')}>Long ↗</button><button className="terminal-short" disabled={!current||!!position||!!pending} onClick={()=>submitOrder('SHORT')}>Short ↘</button></div>
     {position&&<div className="terminal-position-info"><div><small>ВХОД</small><b>{fmt(position.entry)}</b></div><div><small>R:R</small><b>1 : {rr.toFixed(2)}</b></div><div><small>SL</small><b className="red">{fmt(position.sl)}</b></div><div><small>TP</small><b className="green">{fmt(position.tp)}</b></div><button className="terminal-cancel" onClick={()=>{setPosition(null);setNote('Позиция закрыта вручную без начисления очков.')}}>Закрыть вручную</button></div>}
     {pending&&<div className="terminal-pending"><b>{pending.side} LIMIT · {fmt(pending.price)}</b><button onClick={()=>{setPending(null);setNote('Отложенная заявка отменена.')}}>Отменить заявку</button></div>}
     <p className="terminal-note">{note||'Ордер исполнится по правилам исторических OHLC-свечей. При касании SL и TP в одной свече приоритет у SL.'}</p>
    </article>
    <article className="terminal-order-card terminal-drawing-panel"><div className="terminal-card-heading"><div><span>ИНСТРУМЕНТЫ ГРАФИКА</span><h2>Рисунки</h2></div><span className="position-idle">{drawings.length} ОБЪЕКТОВ</span></div><div className="terminal-drawing-tools">{drawingTools.map(t=><button key={t.id} title={t.label} className={drawMode===t.id?"active":""} onClick={()=>chooseDrawingTool(t.id)}><span>{t.icon}</span><small>{t.label}</small></button>)}</div>{draftPoint&&<p className="terminal-note">Первая точка отмечена. Выбери вторую точку на графике.</p>}<div className="terminal-drawing-list"><div className="terminal-drawing-list-head"><b>Мои рисунки</b><button disabled={selectedDrawing==null} onClick={removeSelectedDrawing}>Удалить выбранный</button></div>{drawings.length===0?<p className="terminal-note">Выбери инструмент и поставь его курсором на графике.</p>:drawings.map((d,i)=><button key={d.id} className={selectedDrawing===d.id?"selected":""} onClick={()=>setSelectedDrawing(d.id)}><span>{i+1}. {drawingTools.find(t=>t.id===d.type)?.label||d.type}{d.text?" · "+d.text:""}</span><span>Выбрать</span></button>)}{selectedDrawing!=null&&<div className="terminal-drawing-edit-actions"><button onClick={beginEditSelected}>Изменить положение</button>{drawings.find(x=>x.id===selectedDrawing)?.type==='text'&&<button onClick={openTextEditor}>Изменить текст</button>}</div>}</div></article>
    {analysis&&closed.length>0&&<article className="terminal-order-card"><div className="terminal-card-heading"><div><span>РАЗБОР СДЕЛКИ</span><h2>Результат</h2></div></div><p className="terminal-note">Последняя сделка: {closed[0].side} · {closed[0].result} · {closed[0].pnl>0?'+':''}{closed[0].pnl} PTS. Исторический график и текущая разметка сохранены в этой сессии.</p><button className="terminal-cancel" onClick={()=>setAnalysis(false)}>Скрыть анализ</button></article>}
   </aside>
  </div>
  {noteModal&&<div className="terminal-warning-backdrop" role="presentation" onClick={()=>setNoteModal(false)}><div className="terminal-warning-modal terminal-note-modal" role="dialog" aria-modal="true" aria-labelledby="terminal-note-title" onClick={e=>e.stopPropagation()}><span className="terminal-warning-eyebrow">ЗАМЕТКА НА ГРАФИКЕ</span><h2 id="terminal-note-title">{editingTextId!=null?'Изменить заметку':'Новая заметка'}</h2><textarea autoFocus value={noteDraft} onChange={e=>setNoteDraft(e.target.value)} placeholder="Напиши, что важно отметить..." rows={4}/><div className="terminal-note-modal-actions"><button onClick={()=>setNoteModal(false)}>Отмена</button><button onClick={saveNote}>Сохранить</button></div></div></div>}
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
