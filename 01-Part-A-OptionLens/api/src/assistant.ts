import {Kind,Leg} from './engine';

export const presets=['Long straddle','Bull call spread','Iron condor'] as const;
export type Preset=typeof presets[number];
type Contract={type:Kind;strike:number;ltp:number};
export type AssistantIntent={kind:'preset';name:Preset}|{kind:'result'}|{kind:'education';reply:string};

const guide='Choose an educational template: Long straddle, Bull call spread or Iron condor. I can preview its available contracts, explain your analyzed result, or explain Delta, Gamma, Theta, Vega, IV, premium and breakeven. I do not recommend trades.';
export function assistantIntent(question:string):AssistantIntent{
 const q=question.trim().toLowerCase();
 if(/\b(best|recommend|guarantee[ds]?|sure profit|should i|which strategy|what (?:should i |to )?(?:buy|sell|trade))\b/.test(q))
  return {kind:'education',reply:'I cannot recommend trades, choose investments for you or guarantee returns. '+guide};
 const matched=presets.filter(p=>q.includes(p.toLowerCase()));
 if(matched.length>1)return {kind:'education',reply:'Please choose one template at a time. '+guide};
 if(matched.length===1)return {kind:'preset',name:matched[0]};
 if(/\b(explain (?:my |this |current |the )?(?:result|strategy|analysis)|my (?:risk|result|strategy)|current (?:risk|result|strategy))\b/.test(q))
  return {kind:'result'};
 const glossary:[RegExp,string][]=[
  [/\bdelta\b/,'Delta estimates how the position value initially changes with a one-point underlying-price move, holding other inputs fixed. Sold legs reverse the per-contract sign.'],
  [/\bgamma\b/,'Gamma measures how Delta changes as the underlying price moves.'],
  [/\btheta\b|time decay/,'Theta is the local model sensitivity to one calendar day passing, with other inputs unchanged.'],
  [/\bvega\b/,'Vega estimates the change in position value for a one-percentage-point change in implied volatility.'],
  [/\biv\b|implied volatility/,'Implied volatility is the volatility that makes Black–Scholes reproduce the observed premium. The engine solves it separately for each leg; it is not a forecast.'],
  [/breakeven|break even/,'An expiry breakeven is an underlying price where the combined payoff after entry premiums is zero, excluding charges.'],
  [/premium|credit|debit/,'A premium is the option price per unit. A buyer pays it and a seller receives it; total cash flow is scaled by lots and lot size.'],
  [/payoff|profit|loss|risk/,'Expiry payoff is the sum of each signed position’s intrinsic value minus its entry premium. Today’s theoretical P&L uses model prices. Neither is a guaranteed outcome.'],
  [/\blots?\b|\bslots?\b|\blegs?\b/,'Each leg specifies BUY or SELL, CE or PE, a strike that exists in your snapshot and a positive lot count. Choose a template to preview its slots first.'],
 ];
 const found=glossary.find(([pattern])=>pattern.test(q));return {kind:'education',reply:found?.[1]??guide};
}

export function buildPreset(name:Preset,contracts:Contract[],spot:number):Leg[]{
 const calls=contracts.filter(c=>c.type==='CE').sort((a,b)=>a.strike-b.strike);
 const puts=contracts.filter(c=>c.type==='PE').sort((a,b)=>a.strike-b.strike);
 const make=(c:Contract,side:Leg['side']):Leg=>({side,type:c.type,strike:c.strike,lots:1,premium:c.ltp});
 if(name==='Long straddle'){
  const atm=calls.filter(c=>puts.some(p=>p.strike===c.strike)).sort((a,b)=>Math.abs(a.strike-spot)-Math.abs(b.strike-spot))[0];
  const put=atm&&puts.find(p=>p.strike===atm.strike);
  return atm&&put?[make(atm,'BUY'),make(put,'BUY')]:[];
 }
 if(name==='Bull call spread'&&calls.length>=2){
  const low=calls.reduce((a,b)=>Math.abs(a.strike-spot)<=Math.abs(b.strike-spot)?a:b);
  const high=calls.find(c=>c.strike>low.strike);
  return high?[make(low,'BUY'),make(high,'SELL')]:[make(calls[calls.length-2],'BUY'),make(calls[calls.length-1],'SELL')];
 }
 if(name==='Iron condor'){
  const ps=puts.filter(p=>p.strike<spot).slice(-2),cs=calls.filter(c=>c.strike>spot).slice(0,2);
  if(ps.length===2&&cs.length===2)return [make(ps[0],'BUY'),make(ps[1],'SELL'),make(cs[0],'SELL'),make(cs[1],'BUY')];
 }
 return [];
}
