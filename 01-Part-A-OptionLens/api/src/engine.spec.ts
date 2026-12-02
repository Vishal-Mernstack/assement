import {price,impliedVol,payoffMetrics,timeToExpiry,analyze,Leg} from './engine';
const leg=(side:Leg['side'],type:Leg['type'],strike:number,premium:number):Leg=>({side,type,strike,premium,lots:1});
test('iron condor: credit 40, width 100, both roots',()=>{const m=payoffMetrics([leg('BUY','PE',900,10),leg('SELL','PE',1000,30),leg('SELL','CE',1100,30),leg('BUY','CE',1200,10)],75);expect(m.maxProfit).toBe(3000);expect(m.maxLoss).toBe(4500);expect(m.breakevens).toEqual([960,1140]);});
test('short straddle has unlimited upside loss',()=>{expect(payoffMetrics([leg('SELL','CE',1000,50),leg('SELL','PE',1000,50)],75).maxLoss).toBe('Unlimited');});
test('IV recovers known volatility',()=>{const p=price('CE',100,105,.5,.065,.23);expect(impliedVol('CE',100,105,.5,.065,p)).toBeCloseTo(.23,6);});
test('put call parity',()=>{expect(price('CE',100,105,.5,.065,.23)-price('PE',100,105,.5,.065,.23)).toBeCloseTo(100-105*Math.exp(-.065*.5),8);});
test('expiry IST and rejected expiry',()=>{expect(timeToExpiry('2026-12-29','2026-12-28T15:30:00+05:30')).toBeCloseTo(1/365,12);expect(()=>timeToExpiry('2026-12-29','2026-12-29T15:30:00+05:30')).toThrow();});
test('opposite legs cancel Greeks',()=>{const p=price('CE',100,100,.5,.065,.2);const result=analyze([leg('BUY','CE',100,p),leg('SELL','CE',100,p)],75,100,.5,.065);expect(result.netGreeks).toEqual({delta:0,gamma:0,theta:0,vega:0});});
test('invalid premium produces null IV',()=>expect(impliedVol('CE',100,90,.5,.065,1)).toBeNull());
