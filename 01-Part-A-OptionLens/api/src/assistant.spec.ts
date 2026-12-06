import {assistantIntent,buildPreset} from './assistant';
import {analyze,timeToExpiry} from './engine';
const contracts=[{type:'PE',strike:23800,ltp:125},{type:'PE',strike:23900,ltp:160},{type:'PE',strike:24000,ltp:200},{type:'CE',strike:24000,ltp:320},{type:'CE',strike:24100,ltp:255},{type:'CE',strike:24200,ltp:200}] as const;
const c=contracts.map(x=>({...x}));
test('explicit requested templates match the sample contract slots',()=>{
 expect(assistantIntent('Show iron condor')).toEqual({kind:'preset',name:'Iron condor'});
 const legs=buildPreset('Iron condor',c,24000);
 expect(legs.map(l=>[l.side,l.type,l.strike])).toEqual([['BUY','PE',23800],['SELL','PE',23900],['SELL','CE',24100],['BUY','CE',24200]]);
 const r=analyze(legs,75,24000,timeToExpiry('2026-12-29','2026-12-01T10:00:00+05:30'),.065);
 expect(r.maxProfit).toBe(6750);expect(r.maxLoss).toBe(750);
 expect(buildPreset('Long straddle',c,24000)).toHaveLength(2);
 expect(buildPreset('Bull call spread',c,24000)).toHaveLength(2);
});
test('missing contracts cannot generate fabricated strikes',()=>expect(buildPreset('Iron condor',c.slice(0,2),24000)).toEqual([]));
test('recommendations and ambiguous requests cannot populate slots',()=>{
 expect(assistantIntent('Recommend the best iron condor')).toMatchObject({kind:'education'});
 expect(assistantIntent('Compare long straddle and iron condor')).toMatchObject({kind:'education'});
 expect(assistantIntent('Explain my strategy')).toEqual({kind:'result'});
 expect(assistantIntent('What is Delta?')).toMatchObject({kind:'education'});
});
