// THE OPENING: his name in empty letters that fill up, then the curtain lifts (the same opening as on his portfolio).
// Everything that moves is CSS (globals.css, "INTRO"). This script only decides whether it plays, and when it leaves:
//   <html data-intro="wait"> (tab not visible yet) -> "on" -> "leave" (or "quick" after a tap) -> no attribute
// It plays on every visit and every reload. Not with the back button, not with reduced motion, not without JavaScript.
// <html data-curtain> stays: the room then waits a moment before its lamp lights up (globals.css, --late).
import { BAR } from '@/lib/theme'

const LINE = 'intro-line' // keyframes of the line under the name: when it is full, the curtain lifts
// A tap, a click, the wheel or a key skips it; the click that belongs to that tap is swallowed, so it never reaches what is
// under the curtain. These listeners stay (they do nothing afterwards) and are passive: Safari restyles the whole page when a
// blocking touch or wheel listener appears on window or goes away.
const LEAVE_MS = 900
const QUICK_MS = 340

// Runs inline in <head> before first paint, after THEME_INIT_SCRIPT.
export const INTRO_SCRIPT = `(function(){var w=window,d=document,r=d.documentElement,s='',m=d.querySelector('meta[name=theme-color]');
try{if(localStorage.getItem('lang')==='en')r.setAttribute('data-lang','en')}catch(e){}
if(!/^\\/(index\\.html)?$/.test(location.pathname)||!w.matchMedia||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
try{if(performance.getEntriesByType('navigation')[0].type==='back_forward')return}catch(e){}
function set(v){s=v;if(v)r.setAttribute('data-intro',v);else r.removeAttribute('data-intro')}
function bar(on){if(m)m.content=r.getAttribute('data-theme')==='light'?(on?'#f0e7d6':'${BAR.light}'):on?'#101b17':'${BAR.dark}'}
function leave(how){if(s!=='on')return;set(how);bar(0);w.dispatchEvent(new Event('intro:leave'));setTimeout(function(){set('')},how==='quick'?${QUICK_MS}:${LEAVE_MS})}
function full(){var i=d.querySelector('.avatar-img');if(!i||i.complete)return leave('leave');var go=function(){leave('leave')};i.addEventListener('load',go);i.addEventListener('error',go);setTimeout(go,1200)}
function play(){if(s==='wait'&&!d.hidden){set('on');setTimeout(function(){leave('leave')},6000)}}
function skip(e){if(e.type==='pointerdown')eat=false;if(s==='on'&&e.type!=='wheel')eat=true;leave('quick')}
function key(e){if(s!=='on'||e.ctrlKey||e.metaKey||e.altKey||!/^(Enter| |Escape|Tab|Arrow|Page|Home|End)/.test(e.key))return;e.preventDefault();leave('quick')}
var eat=false;['pointerdown','touchstart','wheel'].forEach(function(n){w.addEventListener(n,skip,{capture:true,passive:true})});
w.addEventListener('click',function(e){if(eat){eat=false;e.preventDefault();e.stopPropagation()}},true);
w.addEventListener('keydown',key,true);
d.addEventListener('animationend',function(e){if(e.animationName==='${LINE}')full()});
d.addEventListener('visibilitychange',play);
w.addEventListener('pageshow',function(e){if(e.persisted)set('')});
r.setAttribute('data-curtain','');bar(1);set('wait');play()})()`

/** Runs `start` when the curtain begins to lift, or at once when there is no opening. Returns the clean-up. */
export function afterIntro(start: () => void | (() => void)): () => void {
  let stop: void | (() => void)
  const run = () => {
    stop = start()
  }
  const state = document.documentElement.getAttribute('data-intro')
  if (state === 'wait' || state === 'on') window.addEventListener('intro:leave', run, { once: true })
  else run()
  return () => {
    window.removeEventListener('intro:leave', run)
    stop?.()
  }
}
