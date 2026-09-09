import React, { useRef, useEffect, useCallback } from 'react';
import dayjs from 'dayjs';

const ITEM_H = 40;
const VISIBLE = 5;
const CONTAINER_H = ITEM_H * VISIBLE;
const PAD = (CONTAINER_H - ITEM_H) / 2;

const MONTHS_FULL = [
  'January','February','March','April','May','June',
  'July','August','September','October','November','December',
];


interface Props {
  value?: dayjs.Dayjs | null;
  onChange?: (v: dayjs.Dayjs | null) => void;
  minYear?: number;
  maxYear?: number;
}

function daysInMonth(y: number, m: number) {
  return dayjs(`${y}-${String(m+1).padStart(2,'0')}-01`).daysInMonth();
}

const Wheel: React.FC<{
  items: (string|number)[];
  selectedIndex: number;
  onSelect: (i:number)=>void;
  label: string;
  width?: string;
  scrollRef: React.RefObject<HTMLDivElement | null>;
}> = ({ items, selectedIndex, onSelect, label, width, scrollRef }) => {
  const locking = useRef(false);
  const timer = useRef<number | null>(null);

  const onScroll = useCallback(()=>{
    if (locking.current || !scrollRef.current) return;
    const idx = Math.round(scrollRef.current.scrollTop / ITEM_H);
    const clamped = Math.max(0, Math.min(items.length-1, idx));
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(()=>{ if(clamped!==selectedIndex) onSelect(clamped); }, 90);
  },[items.length, selectedIndex, onSelect, scrollRef]);

  useEffect(()=>{
    if(!scrollRef.current) return;
    locking.current = true;
    scrollRef.current.scrollTo({ top: selectedIndex*ITEM_H, behavior:'smooth' });
    const t = window.setTimeout(()=> locking.current=false, 320);
    return ()=>window.clearTimeout(t);
  },[selectedIndex, scrollRef]);

  return (
    <div style={{ flex:1, minWidth:0, width, display:'flex', flexDirection:'column' }}>
      <div style={{ textAlign:'center', fontSize:11, fontWeight:600, letterSpacing:0.5, textTransform:'uppercase', color:'#64748b', marginBottom:6 }}>
        {label}
      </div>
      <div style={{
        position:'relative', height:CONTAINER_H, borderRadius:10,
        border:'1px solid #e5e7eb', background:'#fff', overflow:'hidden',
      }}>
        {/* selection window - subtle */}
        <div style={{
          position:'absolute', top:PAD, left:4, right:4, height:ITEM_H, borderRadius:8,
          background:'#f8fafc', border:'1px solid #e2e8f0', pointerEvents:'none', zIndex:1,
        }}/>
        {/* fades */}
        <div style={{ position:'absolute', top:0, left:0, right:0, height:PAD, background:'linear-gradient(to bottom,#fff 30%,transparent)', pointerEvents:'none', zIndex:2 }}/>
        <div style={{ position:'absolute', bottom:0, left:0, right:0, height:PAD, background:'linear-gradient(to top,#fff 30%,transparent)', pointerEvents:'none', zIndex:2 }}/>

        <div
          ref={scrollRef as React.RefObject<HTMLDivElement>}
          onScroll={onScroll}
          style={{ height:'100%', overflowY:'auto', scrollSnapType:'y mandatory', scrollbarWidth:'none' } as any}
          className="odo-wheel"
        >
          <style>{`.odo-wheel::-webkit-scrollbar{display:none} .odo-item{scroll-snap-align:center}`}</style>
          <div style={{ height:PAD }}/>
          {items.map((it, idx)=>{
            const sel = idx===selectedIndex;
            const abs = Math.abs(idx-selectedIndex);
            return (
              <div
                key={idx}
                onClick={()=>onSelect(idx)}
                className="odo-item"
                style={{
                  height:ITEM_H, display:'flex', alignItems:'center', justifyContent:'center',
                  fontSize: sel ? 15 : 14, fontWeight: sel ? 700 : 400,
                  color: sel ? '#0f172a' : abs===1 ? '#64748b' : '#94a3b8',
                  opacity: sel ? 1 : abs===1 ? 0.85 : 0.45,
                  transform: sel ? 'scale(1)' : abs===1 ? 'scale(0.96)' : 'scale(0.93)',
                  transition:'transform 0.18s ease, opacity 0.18s ease, color 0.18s ease',
                  cursor:'pointer', userSelect:'none', position:'relative', zIndex: sel?2:1,
                }}
              >
                {it}
              </div>
            );
          })}
          <div style={{ height:PAD }}/>
        </div>
      </div>
    </div>
  );
};

const OdometerDatePicker: React.FC<Props> = ({ value, onChange, minYear=1900, maxYear }) => {
  const today = dayjs();
  const currentYear = maxYear ?? today.year();
  const years = React.useMemo(()=>{ const a:number[]=[]; for(let y=currentYear;y>=minYear;y--) a.push(y); return a; },[currentYear,minYear]);

  const valid = value && dayjs.isDayjs(value) && value.isValid() ? value : null;
  const selYear = valid?.year();
  const selMonth = valid?.month();
  const selDay = valid?.date();

  const yearIdx = selYear!==undefined ? Math.max(0, years.indexOf(selYear)) : 0;
  const monthIdx = selMonth ?? 0;
  const safeYear = selYear ?? years[0];
  const safeMonth = selMonth ?? 0;
  const maxDay = daysInMonth(safeYear, safeMonth);
  const dayItems = React.useMemo(()=>Array.from({length:maxDay},(_,i)=>i+1),[maxDay]);
  const dayIdx = selDay!==undefined ? Math.min(selDay-1, maxDay-1) : 0;

  const yearRef = useRef<HTMLDivElement>(null);
  const monthRef = useRef<HTMLDivElement>(null);
  const dayRef = useRef<HTMLDivElement>(null);

  const emit = useCallback((yI:number,mI:number,dI:number)=>{
    const y = years[yI]; const m=mI; const md=daysInMonth(y,m); const d=Math.min(dI+1, md);
    const nd = dayjs(new Date(y,m,d));
    if(nd.isAfter(today,'day')) onChange?.(today); else onChange?.(nd);
  },[years,onChange,today]);

  return (
    <div className="odo-picker" style={{ border:'1px solid #e5e7eb', borderRadius:12, padding:12, background:'#fff' }}>
      <div className="odo-wheels" style={{ display:'flex', gap:8, alignItems:'flex-start' }}>
        <Wheel items={years} selectedIndex={yearIdx} onSelect={(i)=>emit(i,monthIdx,dayIdx)} label="Year" width="38%" scrollRef={yearRef} />
        <Wheel items={MONTHS_FULL} selectedIndex={monthIdx} onSelect={(i)=>emit(yearIdx,i,dayIdx)} label="Month" width="38%" scrollRef={monthRef} />
        <Wheel items={dayItems} selectedIndex={dayIdx} onSelect={(i)=>emit(yearIdx,monthIdx,i)} label="Day" width="24%" scrollRef={dayRef} />
      </div>

      {valid ? (
        <div className="odo-summary" style={{ marginTop:10, textAlign:'center', fontSize:12, color:'#334155', lineHeight:1.5 }}>
          <span style={{ fontWeight:700, color:'#0f172a' }}>{valid.format('D MMM YYYY')}</span>
          <span style={{ color:'#94a3b8', margin:'0 6px' }}>·</span>
          <span style={{ color:'#64748b' }}>{today.diff(valid,'year')} years</span>
        </div>
      ) : (
        <div className="odo-hint" style={{ marginTop:10, textAlign:'center', fontSize:11.5, color:'#94a3b8' }}>Scroll or tap to select</div>
      )}
      {valid && valid.isAfter(today,'day') && (
        <div style={{ marginTop:6, textAlign:'center', fontSize:11, color:'#ef4444', fontWeight:600 }}>Future date not allowed</div>
      )}
    </div>
  );
};

export default OdometerDatePicker;
