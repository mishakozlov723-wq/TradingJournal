const test=require('node:test'), assert=require('node:assert/strict');
const {calculate,layoutMonthly}=require('../public/backtest-insights');
test('closed only; use chart month, not open date or risk; chronological peak from zero',()=>{
 const data=[{openDT:'2025-10-30T12:00',closeDT:'2025-11-01T00:05',r:-3,riskPercent:4},{closeDT:'2025-10-20T12:00',r:10},{openDT:'2025-10-30T12:00',r:20},{closeDT:'2026-01-01T00:00',r:4}];
 const s=calculate(data);assert.deepEqual(s.months.map(m=>[m.label,m.year,m.value]),[['Oct',2025,10],['Nov',2025,-3],['Dec',2025,0],['Jan',2026,4]]);assert.deepEqual(s.depths,[0,0,-3,0]);assert.equal(s.max,-3);
});
test('initial losing streak and empty test',()=>{assert.equal(calculate([-1,-1,-1].map(r=>({r,closeDT:'2025-01-01T12:00'}))).max,-3);assert.deepEqual(calculate([]).months,[]);});
test('monthly layout keeps single row up to 10 months and splits evenly without horizontal overflow',()=>{
 const mk=n=>Array.from({length:n},(_,i)=>({label:'M'+i,year:2025,value:i}));
 const single=layoutMonthly(mk(10),900);
 assert.equal(single.multi,false);
 assert.deepEqual(single.rows.map(r=>r.length),[10]);
 assert.equal(single.left,58);
 assert.equal(single.width,900);
 assert.equal(single.height,188);

 const even16=layoutMonthly(mk(16),900);
 assert.equal(even16.multi,true);
 assert.deepEqual(even16.rows.map(r=>r.length),[8,8]);
 assert.equal(even16.left,12);
 assert.equal(even16.width,900);
 assert.equal(even16.height,188*2+14);

 const odd15=layoutMonthly(mk(15),900);
 assert.equal(odd15.multi,true);
 assert.deepEqual(odd15.rows.map(r=>r.length),[8,7]);

 const three22=layoutMonthly(mk(22),900);
 assert.equal(three22.multi,true);
 assert.deepEqual(three22.rows.map(r=>r.length),[8,7,7]);

 const narrow=layoutMonthly(mk(8),480);
 assert.equal(narrow.multi,true);
 assert.deepEqual(narrow.rows.map(r=>r.length),[4,4]);
 assert.equal(narrow.width,480);
});
