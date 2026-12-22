'use client';
import { useState, useCallback, useRef } from 'react';
import { FlaskConical } from 'lucide-react';

export default function Calculator() {
  const [display, setDisplay] = useState('0');
  const [equation, setEquation] = useState('');
  const [shouldResetDisplay, setShouldResetDisplay] = useState(false);
  const [scientific, setScientific] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const displayRef = useRef(display);
  const equationRef = useRef(equation);
  const shouldResetRef = useRef(shouldResetDisplay);
  displayRef.current = display;
  equationRef.current = equation;
  shouldResetRef.current = shouldResetDisplay;

  const handleNum = useCallback((num: string) => {
    const prev = displayRef.current;
    if (prev === '0' || prev === 'Error' || shouldResetRef.current) {
      shouldResetRef.current = false;
      setShouldResetDisplay(false);
      const next = num === '.' ? '0.' : num;
      displayRef.current = next;
      setDisplay(next);
      return;
    }
    if (num === '.' && prev.includes('.')) return;
    if (prev.length >= 14) return;
    const next = prev + num;
    displayRef.current = next;
    setDisplay(next);
  }, []);

  const handleOp = useCallback((op: string) => {
    const prevEq = equationRef.current;
    const currDisplay = displayRef.current;
    if (prevEq && !shouldResetRef.current) {
      try {
        const expr = (prevEq + currDisplay).replace(/\^/g, '**');
        const res = new Function(`"use strict"; return (${expr})`)();
        if (typeof res === 'number' && isFinite(res)) {
          const formatted = String(Number(res.toFixed(8)));
          displayRef.current = formatted;
          setDisplay(formatted);
          shouldResetRef.current = true;
          setShouldResetDisplay(true);
          const nextEq = formatted + ' ' + op + ' ';
          equationRef.current = nextEq;
          setEquation(nextEq);
          return;
        }
      } catch {
        // ignore intermediate
      }
    }
    shouldResetRef.current = true;
    setShouldResetDisplay(true);
    const nextEq = currDisplay + ' ' + op + ' ';
    equationRef.current = nextEq;
    setEquation(nextEq);
  }, []);

  const calculate = useCallback(() => {
    const prevEq = equationRef.current;
    if (!prevEq) return;
    try {
      const expr = (prevEq + displayRef.current).replace(/\^/g, '**');
      const result = new Function(`"use strict"; return (${expr})`)();
      const nextVal = typeof result !== 'number' || !isFinite(result) ? 'Error' : String(Number(result.toFixed(8)));
      displayRef.current = nextVal;
      setDisplay(nextVal);
    } catch {
      displayRef.current = 'Error';
      setDisplay('Error');
    }
    equationRef.current = '';
    shouldResetRef.current = true;
    setEquation('');
    setShouldResetDisplay(true);
  }, []);

  const clear = useCallback(() => {
    displayRef.current = '0';
    equationRef.current = '';
    shouldResetRef.current = false;
    setDisplay('0');
    setEquation('');
    setShouldResetDisplay(false);
  }, []);

  const backspace = useCallback(() => {
    if (shouldResetRef.current) return;
    const next = displayRef.current.length > 1 ? displayRef.current.slice(0, -1) : '0';
    displayRef.current = next;
    setDisplay(next);
  }, []);

  const applyUnary = (fn: (x: number) => number) => {
    const val = parseFloat(display);
    if (isNaN(val)) return;
    const res = fn(val);
    if (!isFinite(res) || isNaN(res)) {
      setDisplay('Error');
    } else {
      setDisplay(String(Number(res.toFixed(8))));
    }
    setShouldResetDisplay(true);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (/^[0-9.]$/.test(e.key)) {
      e.preventDefault();
      handleNum(e.key);
    } else if (['+', '-', '*', '/'].includes(e.key)) {
      e.preventDefault();
      handleOp(e.key);
    } else if (e.key === 'Enter' || e.key === '=') {
      e.preventDefault();
      calculate();
    } else if (e.key === 'Escape' || e.key.toLowerCase() === 'c') {
      e.preventDefault();
      clear();
    } else if (e.key === 'Backspace') {
      e.preventDefault();
      backspace();
    } else if (e.key === '%') {
      e.preventDefault();
      applyUnary((x) => x / 100);
    }
  };

  const btnClass = 'flex items-center justify-center text-lg sm:text-xl font-normal active:opacity-70 transition-opacity cursor-pointer';
  const numClass = `${btnClass} bg-[#333333] hover:bg-[#404040] text-white`;
  const opClass = `${btnClass} bg-[#ff9f0a] hover:bg-[#ffb03a] text-white font-medium`;
  const actionClass = `${btnClass} bg-[#a5a5a5] hover:bg-[#d4d4d4] text-black font-medium`;
  const sciClass = `${btnClass} bg-[#252527] hover:bg-[#323236] text-zinc-200 text-xs sm:text-sm`;

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onClick={() => containerRef.current?.focus()}
      className="w-full h-full bg-[#1c1c1e] flex flex-col font-sans select-none outline-none"
    >
      {/* Top Bar + Display */}
      <div className="flex-1 flex flex-col justify-between p-4 sm:p-5 min-h-[110px]">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setScientific((s) => !s)}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors ${
              scientific ? 'bg-[#ff9f0a] text-black' : 'bg-white/10 text-zinc-300 hover:bg-white/20'
            }`}
            title="Toggle Scientific Mode"
          >
            <FlaskConical size={12} />
            <span>{scientific ? 'Scientific' : 'Standard'}</span>
          </button>
          <span className="text-[10px] text-zinc-500 font-mono">Keyboard Ready</span>
        </div>

        <div className="text-right">
          <div className="text-xs text-zinc-400 font-mono h-4 truncate">{equation}</div>
          <div className="text-white text-4xl sm:text-5xl font-light truncate tracking-tight mt-1">
            {display}
          </div>
        </div>
      </div>

      {/* Scientific Row */}
      {scientific && (
        <div className="grid grid-cols-5 gap-[1px] bg-black px-[1px] pt-[1px] h-20 shrink-0">
          <button type="button" onClick={() => applyUnary((x) => Math.sin((x * Math.PI) / 180))} className={sciClass}>sin</button>
          <button type="button" onClick={() => applyUnary((x) => Math.cos((x * Math.PI) / 180))} className={sciClass}>cos</button>
          <button type="button" onClick={() => applyUnary((x) => Math.tan((x * Math.PI) / 180))} className={sciClass}>tan</button>
          <button type="button" onClick={() => applyUnary((x) => Math.log10(x))} className={sciClass}>log₁₀</button>
          <button type="button" onClick={() => applyUnary((x) => Math.log(x))} className={sciClass}>ln</button>

          <button type="button" onClick={() => applyUnary((x) => x * x)} className={sciClass}>x²</button>
          <button type="button" onClick={() => applyUnary((x) => Math.sqrt(x))} className={sciClass}>√x</button>
          <button type="button" onClick={() => handleOp('^')} className={sciClass}>xʸ</button>
          <button type="button" onClick={() => { setDisplay(String(Number(Math.PI.toFixed(8)))); setShouldResetDisplay(true); }} className={sciClass}>π</button>
          <button type="button" onClick={() => { setDisplay(String(Number(Math.E.toFixed(8)))); setShouldResetDisplay(true); }} className={sciClass}>e</button>
        </div>
      )}

      {/* Standard Keypad */}
      <div className="grid grid-cols-4 gap-[1px] bg-black p-[1px] flex-[2.6]">
        <button type="button" onClick={clear} className={actionClass}>{equation || display !== '0' ? 'C' : 'AC'}</button>
        <button type="button" onClick={() => applyUnary((x) => x * -1)} className={actionClass}>+/−</button>
        <button type="button" onClick={() => applyUnary((x) => x / 100)} className={actionClass}>%</button>
        <button type="button" onClick={() => handleOp('/')} className={opClass}>÷</button>

        <button type="button" onClick={() => handleNum('7')} className={numClass}>7</button>
        <button type="button" onClick={() => handleNum('8')} className={numClass}>8</button>
        <button type="button" onClick={() => handleNum('9')} className={numClass}>9</button>
        <button type="button" onClick={() => handleOp('*')} className={opClass}>×</button>

        <button type="button" onClick={() => handleNum('4')} className={numClass}>4</button>
        <button type="button" onClick={() => handleNum('5')} className={numClass}>5</button>
        <button type="button" onClick={() => handleNum('6')} className={numClass}>6</button>
        <button type="button" onClick={() => handleOp('-')} className={opClass}>−</button>

        <button type="button" onClick={() => handleNum('1')} className={numClass}>1</button>
        <button type="button" onClick={() => handleNum('2')} className={numClass}>2</button>
        <button type="button" onClick={() => handleNum('3')} className={numClass}>3</button>
        <button type="button" onClick={() => handleOp('+')} className={opClass}>+</button>

        <button type="button" onClick={() => handleNum('0')} className={`${numClass} col-span-2 justify-start pl-7`}>0</button>
        <button type="button" onClick={() => handleNum('.')} className={numClass}>.</button>
        <button type="button" onClick={calculate} className={opClass}>=</button>
      </div>
    </div>
  );
}
