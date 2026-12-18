import React,{useEffect,useState} from 'react';
import {importMarketArchive,hasMarketData} from '../data/marketData.js';

const INSTRUMENTS=[
  {symbol:'EUR/USD',label:'Евро / Доллар'},
  {symbol:'XAU/USD',label:'Золото'},
  {symbol:'NAS100',label:'NASDAQ 100'}
];

export default function Archive({open}){
  const [busy,setBusy]=useState(false);
  const [progress,setProgress]=useState(null);
  const [message,setMessage]=useState('');
  const [stored,setStored]=useState(false);

  useEffect(()=>{
    let active=true;
    hasMarketData().then(value=>{if(active)setStored(value)}).catch(()=>{if(active)setStored(false)});
    return()=>{active=false};
  },[]);

  const handleImport=async event=>{
    const file=event.target.files?.[0];
    event.target.value='';
    if(!file)return;
    setBusy(true);
    setProgress({current:0,total:0,name:''});
    setMessage('Читаю ZIP-архив...');
    try{
      const result=await importMarketArchive(file,setProgress);
      setStored(true);
      setMessage(`Импорт завершён: ${result.files} годовых файлов. Инструменты: ${result.symbols.join(', ')||'не распознаны'}.`);
    }catch(error){
      setMessage(error?.message||'Не удалось импортировать архив.');
    }finally{
      setBusy(false);
    }
  };

  return <section className="archive-page">
    <h1>История рынка — <em>твоя тренировочная площадка.</em></h1>
    <article className="card archive-import">
      <div>
        <label>ЛОКАЛЬНЫЕ ИСТОРИЧЕСКИЕ ДАННЫЕ</label>
        <h2>Импорт архива M1</h2>
        <p>Выбери ZIP с минутными CSV-файлами Dukascopy. Данные сохранятся в этом браузере и не будут загружаться заново при каждом открытии.</p>
        <div className="archive-import-status">
          <span className={stored?'archive-status-dot ready':'archive-status-dot'}></span>
          {stored?'В браузере уже есть сохранённые данные':'Архив ещё не импортирован'}
        </div>
      </div>
      <label className="primary archive-file-button">
        {busy?'Импортируем...':'Выбрать ZIP-архив'}
        <input type="file" accept=".zip,application/zip" disabled={busy} onChange={handleImport}/>
      </label>
      {progress?.total>0&&<div className="archive-progress">
        <div><span>{progress.current} / {progress.total}</span><span>{Math.round(progress.current/progress.total*100)}%</span></div>
        <progress value={progress.current} max={progress.total}/>
      </div>}
      {message&&<p className="archive-import-message">{message}</p>}
    </article>
    <div className="archive-instruments-heading">
      <label>ИНСТРУМЕНТЫ</label>
      <span>Выбери рынок для тренировки</span>
    </div>
    <section className="archive-grid">
      {INSTRUMENTS.map(item=><button key={item.symbol} className="card period" onClick={()=>open(item.symbol,'2020-06-15T15:39')}>
        <label>{item.symbol}</label>
        <h2>{item.label}</h2>
        <span>Стартовая дата: 15.06.2020 · 15:39 UTC</span>
        <b>Открыть терминал ↗</b>
      </button>)}
    </section>
  </section>;
}
