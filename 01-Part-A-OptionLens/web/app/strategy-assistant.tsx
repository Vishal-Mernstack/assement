'use client';
import {FormEvent,useRef,useState} from 'react';

type Leg={side:'BUY'|'SELL';type:'CE'|'PE';strike:number;lots:number;premium:number};
export type Suggestion={chainId:string;name:string;legs:Leg[];maxProfit:number|string;maxLoss:number|string;netPremium:number;breakevens:number[]};
export type AssistantReply={provider:string;reply:string;suggestion?:Suggestion};
type Message={id:number;question:string;answer:AssistantReply};
type Props={chainId?:string;resultId?:string;disabled:boolean;ask:(question:string)=>Promise<AssistantReply>;onApply:(suggestion:Suggestion)=>void};
const money=(n:number|string)=>typeof n==='number'?'₹'+n.toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2}):n;
export default function StrategyAssistant({chainId,resultId,disabled,ask,onApply}:Props){
 const [question,setQuestion]=useState(''),[messages,setMessages]=useState<Message[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const sequence=useRef(0),pending=useRef(false);
 async function send(text:string){
  const q=text.trim();if(!q||pending.current||disabled)return;
  pending.current=true;setBusy(true);setError('');setQuestion('');
  try{const answer=await ask(q);const id=++sequence.current;setMessages(old=>[...old,{id,question:q,answer}].slice(-12));}
  catch(e){setError((e as Error).message);setQuestion(q);}
  finally{pending.current=false;setBusy(false);}
 }
 function submit(e:FormEvent){e.preventDefault();void send(question);}
 return <section className="panel assistant" aria-label="Strategy assistant">
  <div className="assistant-head"><div><p className="eyebrow">GUIDED STRATEGY BUILDER</p><h2>Strategy assistant</h2><p>Explore an educational template, preview its contract slots, or ask about your analyzed result. No investment advice or trade execution.</p></div><span className="assistant-tag">{chainId?'Snapshot selected':'Select a snapshot'}</span></div>
  <div className="actions">
   {['Show Long straddle','Show Bull call spread','Show Iron condor','Explain my strategy','What is Delta?'].map(q=><button key={q} type="button" className="secondary" disabled={busy||disabled||(q==='Explain my strategy'&&!resultId)} onClick={()=>void send(q)}>{q}</button>)}
  </div>
  <div className="assistant-chat" role="log" aria-live="polite">
   {!messages.length&&<p className="assistant-empty">Try “Show Iron condor” to preview four valid slots from your uploaded chain. You decide whether to apply them.</p>}
   {messages.map(m=><div className="assistant-turn" key={m.id}>
    <div className="assistant-question"><small>You</small><p>{m.question}</p></div>
    <div className="assistant-answer"><small>Assistant · {m.answer.provider}</small><p>{m.answer.reply}</p>
     {m.answer.suggestion&&<div className="assistant-preview">
      <strong>{m.answer.suggestion.name} · educational preview</strong>
      <div className="table"><table><thead><tr><th>Side</th><th>Contract</th><th>Lots</th><th>Premium</th></tr></thead><tbody>{m.answer.suggestion.legs.map((l,i)=><tr key={i}><td>{l.side}</td><td>{l.strike} {l.type}</td><td>{l.lots}</td><td>{money(l.premium)}</td></tr>)}</tbody></table></div>
      <div className="assistant-risk"><span>Max profit: <b>{money(m.answer.suggestion.maxProfit)}</b></span><span>Max loss: <b>{money(m.answer.suggestion.maxLoss)}</b></span><span>Net credit/debit: <b>{money(m.answer.suggestion.netPremium)}</b></span><span>Breakevens: <b>{m.answer.suggestion.breakevens.join(' / ')||'None'}</b></span></div>
      <button type="button" disabled={busy||disabled||chainId!==m.answer.suggestion.chainId} onClick={()=>onApply(m.answer.suggestion!)}>Apply slots to builder</button>
      <small className="assistant-note">Applies a template only; review the legs and click Analyze strategy. No orders are placed.</small>
     </div>}
    </div>
   </div>)}
   {busy&&<p role="status">Preparing response…</p>}
  </div>
  {error&&<p className="error" role="alert">{error}</p>}
  <form className="assistant-form" onSubmit={submit}><label>Ask the strategy assistant<input value={question} onChange={e=>setQuestion(e.target.value)} maxLength={500} placeholder="Show Bull call spread or explain Vega" disabled={busy||disabled}/></label><button disabled={busy||disabled||!question.trim()}>Send</button></form>
 </section>;
}
