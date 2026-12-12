import React, { useEffect, useRef } from 'react';

interface IntroSequenceProps {
  onComplete?: () => void;
}

const styles = ".urxo-intro{position:fixed;inset:0;z-index:9999;overflow:hidden;background:#F3F1EC;color:#1A1917;font-family:system-ui,-apple-system,sans-serif;user-select:none}.urxo-intro *{box-sizing:border-box}.urxo-intro .m{font-family:Consolas,monospace;font-variant-numeric:tabular-nums}.urxo-intro .sr{font-family:Georgia,serif;font-style:italic;font-weight:400}.urxo-intro .sc{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:28px;opacity:0;visibility:hidden;transform:scale(.96);transition:opacity .15s,transform .32s cubic-bezier(.05,1,.15,1)}.urxo-intro .sc.on{opacity:1;visibility:visible;transform:scale(1)}.urxo-intro .split{width:88vw;max-width:1240px;display:flex;align-items:center;justify-content:space-between;gap:40px}.urxo-intro .h1{font-size:clamp(38px,5.2vw,72px);font-weight:900;letter-spacing:-.04em;line-height:.96;text-transform:uppercase}.urxo-intro .portal{position:absolute;width:54px;height:54px;border-radius:50%;background:#D94318;transform:scale(.2);transition:.38s cubic-bezier(.85,0,1,1)}.urxo-intro .dot{position:absolute;width:14px;height:14px;border-radius:50%;background:#1A1917}.urxo-intro .ch-box{position:relative;width:min(540px,88vw);height:340px;overflow:hidden;mask-image:linear-gradient(to right,transparent,#000 12%,#000 94%,transparent)}.urxo-intro .ch-track{position:absolute;inset:0 auto auto 0;height:100%;will-change:transform}.urxo-intro .cnd{position:absolute;width:18px;opacity:0;transform:scaleY(.05);transform-origin:center;transition:opacity .22s,transform .24s cubic-bezier(.16,1,.3,1)}.urxo-intro .cnd.vis{opacity:1;transform:scaleY(1)}.urxo-intro .wick{position:absolute;left:8px;width:2px}.urxo-intro .body{position:absolute;left:0;width:18px;border-radius:2px}.urxo-intro .trk{position:relative;width:480px;max-width:80vw;height:52px;background:#FAF9F5;border:1px solid rgba(26,25,23,.16);border-radius:6px;display:flex;align-items:center;padding:0 16px}.urxo-intro .thm{position:absolute;top:-8px;bottom:-8px;left:14%;width:4px;background:#D94318}.urxo-intro .cur{position:absolute;top:26px;left:14%;width:24px;height:24px}.urxo-intro .ledger{width:400px;max-width:88vw}.urxo-intro .bal-row{display:flex;align-items:flex-end;justify-content:space-between;padding-bottom:18px;border-bottom:1px solid rgba(26,25,23,.16)}.urxo-intro .w-bal{font-size:clamp(44px,7vw,66px);font-weight:900;letter-spacing:-3px;line-height:.9;display:inline-flex;align-items:baseline;gap:10px;transition:transform .24s,color .18s}.urxo-intro .hit-up{transform:scale(1.05);color:#0E8A55}.urxo-intro .hit-dn{transform:scale(.97);color:#D63D1A}.urxo-intro .stk{position:relative;height:130px}.urxo-intro .trd{position:absolute;inset:0 0 auto;height:58px;border-bottom:1px solid rgba(26,25,23,.1);display:flex;justify-content:space-between;align-items:center;opacity:0;transform:translateX(-16px);transition:transform .34s,opacity .2s}.urxo-intro .trd.show{opacity:1;transform:translateX(0)}.urxo-intro .trd.down{opacity:.5;transform:translate(0,58px)}.urxo-intro .tag{display:inline-block;width:6px;height:6px;border-radius:50%;margin-right:10px}.urxo-intro .fly{position:absolute;right:0;top:18px;font-size:20px;font-weight:900;opacity:0}.urxo-intro .fly.go{animation:absorb .42s cubic-bezier(.16,1,.3,1) forwards}@keyframes absorb{0%{opacity:0;transform:translateY(0) scale(.9)}25%{opacity:1;transform:translateY(-14px) scale(1.1)}85%{opacity:1;transform:translateY(-48px)}100%{opacity:0;transform:translateY(-58px) scale(.75)}}.urxo-intro .copy{font-size:clamp(42px,7vw,88px);font-weight:900;letter-spacing:-.055em;line-height:.94;text-transform:uppercase}.urxo-intro .final{font-size:clamp(76px,14vw,170px);letter-spacing:-.07em;font-weight:950;line-height:.85}.urxo-intro button{margin-top:28px;padding:16px 36px;background:#1A1917;color:#F3F1EC;border:0;border-radius:4px;font:800 13px Consolas,monospace;letter-spacing:2px;cursor:pointer}@media(max-width:700px){.urxo-intro .split{flex-direction:column;gap:24px}.urxo-intro .ch-box{height:280px}}";

export const IntroSequence: React.FC<IntroSequenceProps> = ({ onComplete }) => {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const timers: number[] = [];
    const intervals: number[] = [];
    const frames = new Set<number>();
    let disposed = false;
    let mainRaf = 0;
    let glideRaf = 0;

    const q = <T extends Element>(selector: string): T => {
      const element = root.querySelector<T>(selector);
      if (!element) throw new Error('IntroSequence: missing element ' + selector);
      return element;
    };
    const frame = (callback: FrameRequestCallback) => {
      const id = requestAnimationFrame((time) => {
        frames.delete(id);
        if (!disposed) callback(time);
      });
      frames.add(id);
      return id;
    };

    const orb = q<HTMLDivElement>('#orb');
    const portal = q<HTMLDivElement>('#prt');
    const ticks = q<HTMLDivElement>('#tks');
    const marker = q<HTMLDivElement>('#thm');
    const cursor = q<HTMLDivElement>('#cur');
    const date = q<HTMLSpanElement>('#dt');
    const balance = q<HTMLSpanElement>('#bal');
    const wallet = q<HTMLDivElement>('#wBal');
    const line = q<SVGPolylineElement>('#eqLine');
    const trade1 = q<HTMLDivElement>('#t1');
    const trade2 = q<HTMLDivElement>('#t2');
    const profit1 = q<HTMLSpanElement>('#p1');
    const profit2 = q<HTMLSpanElement>('#p2');
    const word = q<HTMLDivElement>('#iw');
    const track = q<HTMLDivElement>('#chTrack');

    for (let i = 0; i < 8; i++) {
      const angle = i / 8 * Math.PI * 2;
      const dot = document.createElement('div');
      dot.className = 'dot';
      dot.style.left = (130 + Math.cos(angle) * 105) + 'px';
      dot.style.top = (130 + Math.sin(angle) * 105) + 'px';
      orb.appendChild(dot);
    }
    for (let i = 0; i <= 32; i++) {
      const tick = document.createElement('div');
      tick.style.cssText = 'width:1px;height:' + (i % 4 ? 8 : 16) + 'px;background:rgba(26,25,23,' + (i % 4 ? '.14' : '.42') + ')';
      ticks.appendChild(tick);
    }

    let candleCount = 0;
    let lastPrice = 185;
    let shiftX = 0;
    let targetX = 0;
    const nextMove = () => {
      const r = Math.random();
      if (r < .25) return (Math.random() - .5) * 20;
      if (r < .75) return (Math.random() - .45) * 56;
      return (Math.random() > .38 ? -1 : 1) * (58 + Math.random() * 42);
    };
    const addCandle = (open: number, close: number) => {
      const candle = document.createElement('div');
      candle.className = 'cnd';
      candle.style.left = candleCount * 28 + 'px';
      candle.style.transformOrigin = 'center ' + open + 'px';
      const color = close <= open ? '#0E8A55' : '#D63D1A';
      const high = Math.max(15, Math.min(open, close) - (6 + Math.random() * 24));
      const low = Math.min(325, Math.max(open, close) + (6 + Math.random() * 24));
      const wick = document.createElement('div');
      wick.className = 'wick';
      wick.style.cssText = 'background:' + color + ';top:' + high + 'px;height:' + Math.max(10, low - high) + 'px';
      const body = document.createElement('div');
      body.className = 'body';
      body.style.cssText = 'background:' + color + ';top:' + Math.min(open, close) + 'px;height:' + Math.max(4, Math.abs(close - open)) + 'px';
      candle.append(wick, body);
      track.appendChild(candle);
      frame(() => frame(() => candle.classList.add('vis')));
      candleCount++;
      if (candleCount > 17) targetX -= 28;
      if (track.children.length > 26 && track.firstChild) track.removeChild(track.firstChild);
    };
    for (let i = 0; i < 16; i++) {
      const next = Math.max(55, Math.min(285, lastPrice + nextMove()));
      addCandle(lastPrice, next);
      lastPrice = next;
    }
    intervals.push(window.setInterval(() => {
      const next = Math.max(55, Math.min(285, lastPrice + nextMove()));
      addCandle(lastPrice, next);
      lastPrice = next;
    }, 65));

    let current = 14;
    const start = Date.UTC(2017, 5, 8);
    const end = Date.UTC(2024, 11, 25);
    const dateAt = (pct: number) => {
      const d = new Date(start + Math.max(0, Math.min(1, (pct - 14) / 70)) * (end - start));
      return d.getUTCFullYear() + '.' + String(d.getUTCMonth() + 1).padStart(2, '0') + '.' + String(d.getUTCDate()).padStart(2, '0');
    };
    const glide = (to: number, duration: number) => {
      if (glideRaf) cancelAnimationFrame(glideRaf);
      const from = current;
      const t0 = performance.now();
      const step = (now: number) => {
        const p = Math.min(1, (now - t0) / duration);
        const ease = p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
        current = from + (to - from) * ease;
        marker.style.left = cursor.style.left = current + '%';
        date.textContent = dateAt(current);
        if (p < 1) glideRaf = frame(step);
      };
      glideRaf = frame(step);
    };
    const countTo = (from: number, to: number, duration: number) => {
      const t0 = performance.now();
      const step = (now: number) => {
        const p = Math.min(1, (now - t0) / duration);
        const value = Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3)));
        balance.textContent = String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
        if (p < 1) frame(step);
      };
      frame(step);
    };
    const loop = () => {
      if (Math.abs(targetX - shiftX) > .05) {
        shiftX += (targetX - shiftX) * .25;
        track.style.transform = 'translate3d(' + shiftX + 'px,0,0)';
      }
      mainRaf = frame(loop);
    };
    mainRaf = frame(loop);
    const go = (id: string) => root.querySelectorAll<HTMLElement>('.sc').forEach((scene) => scene.classList.toggle('on', scene.id === id));
    const at = (ms: number, callback: () => void) => timers.push(window.setTimeout(() => { if (!disposed) callback(); }, ms));

    at(400, () => { orb.style.transform = 'rotate(160deg) scale(1.2)'; portal.style.transform = 'scale(46)'; });
    at(750, () => { portal.style.opacity = '0'; go('s2'); });
    at(3200, () => go('s3'));
    at(3400, () => glide(84, 850));
    at(4400, () => glide(14, 850));
    at(5500, () => go('s4'));
    at(5650, () => { trade1.classList.add('show'); profit1.classList.add('go'); });
    at(5850, () => { countTo(5267, 5295, 420); wallet.classList.add('hit-up'); line.setAttribute('points', '2,28 24,24 48,26 70,18 94,5'); line.style.stroke = '#0E8A55'; });
    at(6250, () => wallet.classList.remove('hit-up'));
    at(6550, () => { trade1.className = 'trd down'; trade2.classList.add('show'); profit2.classList.add('go'); });
    at(6750, () => { countTo(5295, 5283, 400); wallet.classList.add('hit-dn'); line.setAttribute('points', '2,28 24,24 48,26 70,18 94,11'); line.style.stroke = '#D63D1A'; });
    at(7150, () => wallet.classList.remove('hit-dn'));
    at(7650, () => go('s5'));
    at(8450, () => { go('s8'); word.style.color = '#1E40AF'; word.textContent = 'АНАЛИЗИРУЙ.'; });
    at(8750, () => { word.style.color = '#D94318'; word.textContent = 'ОТРАБАТЫВАЙ.'; });
    at(9050, () => { word.style.color = '#1A1917'; word.textContent = 'БЕЗ РИСКА.'; });
    at(9400, () => go('s9'));

    return () => {
      disposed = true;
      timers.forEach(window.clearTimeout);
      intervals.forEach(window.clearInterval);
      frames.forEach(cancelAnimationFrame);
      if (mainRaf) cancelAnimationFrame(mainRaf);
      if (glideRaf) cancelAnimationFrame(glideRaf);
    };
  }, []);

  return (
    <div ref={rootRef} className="urxo-intro">
      <style>{styles}</style>
      <section id="s1" className="sc on">
        <div className="split">
          <div className="h1" style={{ textAlign: 'right' }}>РЕАЛЬНЫЙ<br /><span className="sr" style={{ color: '#D94318', textTransform: 'none', fontSize: '1.25em' }}>рынок.</span></div>
          <div style={{ position: 'relative', width: 260, height: 260, display: 'grid', placeItems: 'center' }}>
            <div id="orb" style={{ position: 'relative', width: 260, height: 260, transition: '.55s cubic-bezier(.05,1,.15,1)' }} />
            <div id="prt" className="portal" />
          </div>
        </div>
      </section>
      <section id="s2" className="sc">
        <div className="split" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 30 }}>
          <div className="h1">ИСТОРИЧЕСКИЕ<br /><span className="sr" style={{ color: '#D94318', textTransform: 'none', fontSize: '1.25em' }}>данные.</span></div>
          <div className="ch-box"><div id="chTrack" className="ch-track" /></div>
        </div>
      </section>
      <section id="s3" className="sc">
        <div style={{ width: 'min(680px,90vw)' }}>
          <div className="h1" style={{ marginBottom: 34 }}>РЫНОК. ВРЕМЯ.</div>
          <div className="trk"><div id="thm" className="thm" /><div id="cur" className="cur"><svg viewBox="0 0 24 24" width="24" height="24"><path d="M12 2 L22 12 L12 22 L2 12 Z" fill="#D94318" /></svg></div></div>
          <div id="tks" style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', height: 18, marginTop: 8 }} />
          <div className="m" style={{ marginTop: 18 }}><span id="dt" style={{ fontSize: 28, fontWeight: 900, color: '#D94318' }}>2017.06.08</span></div>
        </div>
      </section>
      <section id="s4" className="sc">
        <div className="ledger">
          <div className="bal-row">
            <div><div className="m" style={{ fontSize: 11, letterSpacing: 2, color: '#6B6860', fontWeight: 800, marginBottom: 14 }}>БАЛАНС СИСТЕМЫ</div><div id="wBal" className="w-bal"><span id="bal">5 267</span><span style={{ fontSize: 15, color: '#6B6860', fontWeight: 700, letterSpacing: 0 }}>PTS</span></div></div>
            <svg viewBox="0 0 100 36" width="100" height="36"><polyline id="eqLine" points="2,28 24,24 48,26 70,18 94,18" fill="none" stroke="#1A1917" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </div>
          <div className="stk" style={{ marginTop: 20 }}>
            <div id="t1" className="trd"><div><div className="m" style={{ fontSize: 13, fontWeight: 800 }}><span className="tag" style={{ background: '#0E8A55' }} />LONG · TP</div><div className="m" style={{ fontSize: 18, fontWeight: 900, color: '#0E8A55', marginTop: 5 }}>+28</div></div><span className="fly m" id="p1" style={{ color: '#0E8A55' }}>+28</span></div>
            <div id="t2" className="trd"><div><div className="m" style={{ fontSize: 13, fontWeight: 800 }}><span className="tag" style={{ background: '#D63D1A' }} />SHORT · SL</div><div className="m" style={{ fontSize: 18, fontWeight: 900, color: '#D63D1A', marginTop: 5 }}>-12</div></div><span className="fly m" id="p2" style={{ color: '#D63D1A' }}>-12</span></div>
          </div>
        </div>
      </section>
      <section id="s5" className="sc"><div className="copy" style={{ textAlign: 'right' }}>СИСТЕМА<br /><span className="sr" style={{ color: '#D94318', textTransform: 'none', fontSize: '1.15em' }}>очков.</span><br />НЕТ РИСКА.</div></section>
      <section id="s8" className="sc"><div id="iw" className="h1" style={{ fontSize: 'clamp(64px,13vw,160px)', textAlign: 'center' }}>АНАЛИЗИРУЙ.</div></section>
      <section id="s9" className="sc"><div className="final">URXO<span style={{ color: '#D94318' }}>.</span></div><button type="button" onClick={onComplete}>ПРОДОЛЖИТЬ →</button></section>
    </div>
  );
};
