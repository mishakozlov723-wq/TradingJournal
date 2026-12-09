/* Closed Replay results: date labels follow the saved chart clock; ordering uses the instant. */
(function () {
  'use strict';
  const names = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
  function calculate(trades) {
    const closed = trades.filter(t => /^\d{4}-(0[1-9]|1[0-2])-\d\dT/.test(t.closeDT) && Number.isFinite(t.r));
    const order = t => Number(t.closeTs)>0 ? Number(t.closeTs)*1000 : Date.parse(t.closeDT.slice(0,16)+'Z');
    closed.sort((a,b) => order(a)-order(b));
    const totals = new Map(), depths = [0]; let equity=0, peak=0, max=0;
    for (const t of closed) {
      const month=Number(t.closeDT.slice(0,4))*12+Number(t.closeDT.slice(5,7))-1;
      // Replay records R to hundredths. Integer sums also avoid negative zero near a peak.
      const r=Math.round(t.r*100); totals.set(month,(totals.get(month)||0)+r);
      equity+=r; peak=Math.max(peak,equity); const depth=(equity-peak)/100;
      depths.push(depth); max=Math.min(max,depth);
    }
    const months=[]; if(totals.size){const ids=[...totals.keys()].sort((a,b)=>a-b); for(let i=ids[0];i<=ids.at(-1);i++) months.push({label:names[i%12],year:Math.floor(i/12),value:(totals.get(i)||0)/100});}
    return {months,depths,max};
  }
  function layoutMonthly(months, hostWidth) {
    const width = Math.max(270, Math.floor(Number(hostWidth) || 0)), rowH = 188, rowGap = 14;
    const singleCap = Math.min(10, Math.max(1, Math.floor((width - 58 - 12) / 76)));
    if (months.length <= singleCap) {
      return { multi: false, rows: [months], width, height: rowH, left: 58, right: width - 12, rowH, rowGap };
    }
    const left = 12, right = width - 12, innerW = right - left;
    const multiCap = Math.min(10, Math.max(2, Math.floor(innerW / 76)));
    const rowCount = Math.max(2, Math.ceil(months.length / multiCap));
    const base = Math.floor(months.length / rowCount), extra = months.length % rowCount, rows = [];
    for (let i = 0, pos = 0; i < rowCount; i++) {
      const len = base + (i < extra ? 1 : 0);
      rows.push(months.slice(pos, pos + len));
      pos += len;
    }
    return { multi: true, rows, width, height: rows.length * rowH + (rows.length - 1) * rowGap, left, right, rowH, rowGap };
  }
  if(typeof module!=='undefined' && module.exports){ module.exports={calculate,layoutMonthly}; return; }
  const el=id=>document.getElementById(id), pct=v=>(v>0?'+':v<0?'−':'')+Math.abs(v)+'%';
  const text=(x,y,value,anchor='middle',cls='')=>`<text x="${x}" y="${y}" text-anchor="${anchor}" class="${cls}">${value}</text>`;
  const line=(x,y,w,zero)=>`<path class="bt-${zero?'zero':'grid'}" d="M${x} ${y}H${w}"/>`;
  let current, monthly=false, result, refresh, observer, lastMonthlyW=0, lastDrawdownW=0, lastCardW=0;
  function syncIndicator(animate, prevMonthly){
    const bar=el('btViewIndicator'), from=el(prevMonthly?'btMonthlyView':'btEquityView'), to=el(monthly?'btMonthlyView':'btEquityView');
    if(!bar||!to||to.hidden||!to.offsetWidth) return;
    const tl=to.offsetLeft, tw=to.offsetWidth;
    if(!animate && bar.getAnimations && bar.getAnimations().some(a=>a.playState==='running')) return;
    if(bar.getAnimations) bar.getAnimations().forEach(a=>a.cancel());
    bar.style.left=tl+'px'; bar.style.width=tw+'px';
    const reduced=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if(!animate||reduced||!bar.animate||!from||from===to||from.hidden||!from.offsetWidth) return;
    const fl=from.offsetLeft, fw=from.offsetWidth, right=tl>fl;
    const bridgeW=right?(tl+tw-fl):(fl+fw-tl);
    const midL=right?(fl+fw*0.25):tl, midW=right?(tl+tw-midL):(fl+fw*0.75-tl);
    bar.animate([
      {left:fl+'px',width:fw+'px',offset:0},
      {left:midL+'px',width:Math.min(bridgeW,midW)+'px',offset:0.42},
      {left:tl+'px',width:tw+'px',offset:1}
    ],{duration:340,easing:'cubic-bezier(0.22, 1, 0.36, 1)'});
  }
  function plot(host,month){
    if(!result.months.length){host.innerHTML='<p>Close a position in Replay to see its result here.</p>';return;}
    const series=result.months;
    let body='', width, height;
    if(month){
      lastMonthlyW=host.clientWidth;
      const layout=layoutMonthly(series,host.clientWidth), {multi,rows,left,right,rowH,rowGap}=layout;
      width=layout.width; height=layout.height;
      const limit=Math.max(.01, ...series.map(m=>Math.abs(m.value))), innerW=right-left, maxCols=rows[0].length, step=innerW/maxCols, w=Math.min(36,step*.5);
      rows.forEach((row,r)=>{
        const y0=r*(rowH+rowGap), mid=y0+114, span=52;
        if(multi){ body+=line(left,mid,right,true); }
        else { [limit,0,-limit].forEach(v=>{const y=mid-v/limit*span;body+=line(left,y,right,!v)+text(left-8,y+4,pct(v),'end');}); }
        const rowLeft=left+(innerW-row.length*step)/2;
        row.forEach((m,i)=>{const x=rowLeft+step*(i+.5),y=mid-m.value/limit*span;
          body+=text(x,y0+16,m.label,'middle','bt-month-label')+text(x,y0+30,m.year,'middle','bt-year-label');
          body+=`<rect class="${m.value<0?'bt-negative':''}" x="${x-w/2}" y="${Math.min(mid,y)}" width="${w}" height="${Math.max(1,Math.abs(mid-y))}" rx="2"/>`+text(x,y+(m.value<0?15:-7),pct(m.value),'middle','bt-number');
        });
      });
    }else{
      lastDrawdownW=host.clientWidth;
      const left=58; width=Math.max(270,host.clientWidth); height=166;
      const right=width-12, top=22, bottom=144, limit=Math.abs(result.max)||1, arr=result.depths;
      const pts=arr.map((v,i)=>`${(left+i/(arr.length-1)*(right-left)).toFixed(2)} ${(top-v/limit*(bottom-top)).toFixed(2)}`).join(' L');
      body+=line(left,top,right,true)+text(left-8,top+4,'0%','end')+line(left,bottom,right,false)+text(left-8,bottom+4,pct(-limit),'end');
      body+=`<path d="M${left} ${top} L${pts} L${right} ${top} Z" fill="currentColor" opacity=".12"/><path d="M${pts}" fill="none" stroke="currentColor" stroke-width="2"/>`;
    }
    host.innerHTML=`<svg role="img" aria-label="${month?'Monthly closed results: '+series.map(m=>m.label+' '+m.year+' '+pct(m.value)).join(', '):'Drawdown from peak: '+pct(result.max)}" width="${width}" height="${height}">${body}</svg>`;
  }
  function drawMonthly(){if(monthly)plot(el('btMonthlyPlot'),true);}
  function drawDrawdown(){if(el('btDrawdown').open)plot(el('btDrawdownPlot'),false);}
  function onResize(){
    const card=el('backtestPreviewCard'), cw=card?card.clientWidth:0;
    if(cw===lastCardW) return;
    lastCardW=cw;
    syncIndicator(false,monthly);
    if(monthly && el('btMonthlyPlot').clientWidth!==lastMonthlyW) plot(el('btMonthlyPlot'),true);
    if(el('btDrawdown').open && el('btDrawdownPlot').clientWidth!==lastDrawdownW) plot(el('btDrawdownPlot'),false);
  }
  function select(value,animate){if(animate&&value===monthly)return;const prev=monthly;monthly=value;el('btEquityPlot').hidden=value;el('btMonthlyPlot').hidden=!value;
    for(const [id,on] of [['btEquityView',!value],['btMonthlyView',value]]){el(id).classList.toggle('is-on',on);el(id).setAttribute('aria-pressed',String(on));}
    if(animate)syncIndicator(true,prev);else requestAnimationFrame(()=>syncIndicator(false,monthly));
    if(monthly)plot(el('btMonthlyPlot'),true);
    if(!value && refresh)refresh();
  }
  window.BacktestInsights={update(bt,trades,onEquity){
    const replay=bt.source==='replay', reset=current!==bt.id;current=bt.id;refresh=onEquity;
    el('btMonthlyView').hidden=!replay;el('btDrawdown').hidden=!replay;
    result=calculate(replay?trades:[]);if(reset){el('btDrawdown').open=false;monthly=false;}
    el('btDrawdownMax').textContent=result.months.length?'Max '+pct(result.max):'—';
    el('btEquityView').onclick=()=>select(false,true);el('btMonthlyView').onclick=()=>select(true,true);el('btDrawdown').ontoggle=drawDrawdown;
    if(!observer && window.ResizeObserver){const card=el('backtestPreviewCard');lastCardW=card?card.clientWidth:0;observer=new ResizeObserver(onResize);if(card)observer.observe(card);}
    if(reset||!replay){const cb=refresh;refresh=null;select(false,false);refresh=cb;}else{drawMonthly();drawDrawdown();requestAnimationFrame(()=>syncIndicator(false,monthly));}
  }};
})();
