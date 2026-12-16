'use strict';
const $ = s => document.querySelector(s);
const all = s => Array.from(document.querySelectorAll(s));
const menu = $('.menu');
function setMenu(show){
  menu.setAttribute('aria-expanded', String(show));
  menu.setAttribute('aria-label', show ? 'Закрыть меню' : 'Открыть меню');
  $('#navigation').classList.toggle('open', show);
}
menu.onclick = () => setMenu(menu.getAttribute('aria-expanded')!=='true');
document.addEventListener('click',e=>{if(!menu.contains(e.target))setMenu(false)});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape' && menu.getAttribute('aria-expanded')==='true'){ setMenu(false);menu.focus() }
});
const cues=[
  [$('#interest').textContent,$('#speech').textContent,$('#point').textContent],
  ['Во сколько обойдётся проверка?','«Каждый месяц мы тратим сорок часов на сводку. Предлагаю ограничить пилот одним филиалом и сравнить стоимость автоматизации с ценой этих часов».','Назовите затраты и критерий, по которому стоит продолжить проект.'],
  ['Что изменится в моей работе?','«Сейчас по пятницам вы вручную сводите пять таблиц. На следующей неделе попробуем общий отчёт. Мне нужна ваша помощь, чтобы проверить, где он ошибается».','Начните со знакомой ситуации и прямо скажите, какая помощь нужна.']
];
const listeners=all('[data-listener]');
listeners.forEach((button,i)=>button.onclick=()=>{
  listeners.forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
  ['#interest','#speech','#point'].forEach((id,n)=>$(id).textContent=cues[i][n])
});
const details=all('.formats details');
details.forEach(d=>d.addEventListener('toggle',()=>{if(d.open)details.forEach(e=>{if(e!==d)e.open=false})}));
const slides=all('.slides img'), dots=all('.dots button');
let current=0;
function setSlide(index){
  current=(index+slides.length)%slides.length;
  slides.forEach((el,n)=>el.hidden=current!==n);
  dots.forEach((el,n)=>el.setAttribute('aria-pressed',String(current===n)));
  $('#slide-caption').textContent=dots[current].getAttribute('aria-label')+' · '+(current+1)+' из '+dots.length;
}
dots.forEach((el,i)=>el.onclick=()=>setSlide(i));
$('.dots').addEventListener('keydown',e=>{
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();setSlide(current+(e.key==='ArrowLeft'?-1:1));dots[current].focus()}
});
let swipe;
$('.slides').addEventListener('touchstart',e=>swipe=e.touches[0].clientX,{passive:true});
$('.slides').addEventListener('touchend',e=>{
 const diff=e.changedTouches[0].clientX-swipe;
 if(Math.abs(diff)>48)setSlide(current+(diff<0?1:-1))
},{passive:true});
const brief=$('#brief'),form=$('#brief form'),msg=$('.message');
function prepare(){
 const data=new FormData(form);
 const body=['Александра, здравствуйте! Хочу обсудить тренинг по публичным выступлениям.'];
 for(const [k,txt] of [['group','Участники'],['task','Задача'],['schedule','Место и даты']]){
  const value=String(data.get(k)||'').trim();
  if(value)body.push(txt+' — '+value)
 }
 body.push('Какой формат вы посоветуете и сколько он будет стоить?');
 const text=body.join('\n');
 $('#draft').href='https://t.me/walked_sasha?text='+encodeURIComponent(text);
 return text;
}
if(typeof brief.showModal==='function'){
 all('[data-brief]').forEach(link=>link.addEventListener('click',e=>{
   if(e.ctrlKey||e.metaKey||e.shiftKey)return;
   e.preventDefault();prepare();msg.textContent='';brief.showModal()
 }));
 $('.close').onclick=()=>brief.close();
 brief.addEventListener('click',e=>{
  const r=brief.getBoundingClientRect();
  if(e.target===brief&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))brief.close()
 });
}
form.addEventListener('submit',e=>{e.preventDefault();prepare();$('#draft').focus()});
form.addEventListener('input',()=>{prepare();msg.textContent=''});
$('#copy').onclick=async()=>{
 const text=prepare();
 try{await navigator.clipboard.writeText(text);msg.textContent='Скопировано. Отправьте текст в Telegram @walked_sasha.'}
 catch{msg.textContent=text;const range=document.createRange();range.selectNodeContents(msg);const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range)}
};
prepare();
