import {price as calcPrice,amounts as calcAmounts} from './logic.mjs?v=14';
import {PRODUCTS,getProduct} from './products.mjs?v=10';
const $=s=>document.querySelector(s), qs=new URLSearchParams(location.search);
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
const item=getProduct(qs.get('product')), productId=item.id, SIZES=item.sizes, RU=item.ru;
const price=(size,scenario)=>calcPrice(size,scenario,productId), amounts=(cart,variant,scenario)=>calcAmounts(cart,variant,scenario,productId);
const variant='B'; // Keep the existing event and storage identifier for the remaining scenario.
const scenario=qs.get('prices')==='different'?'different':'equal';
const configuredSize=qs.get('size')?.toUpperCase();
const recommendedSize=SIZES.includes(configuredSize)?configuredSize:item.defaultSize;
const sid=(qs.get('session')||read('tsum-session-'+variant,null)||crypto.randomUUID()).replace(/[^a-zA-Z0-9_-]/g,'').slice(0,60);save('tsum-session-'+variant,sid);
const key='fitting-v2-'+variant+'-'+sid+'-'+scenario+(productId==='women'?'':'-product-'+productId)+(SIZES.includes(configuredSize)?'-size-'+recommendedSize:'');
let state=read(key,{started:false,cart:[],selected:recommendedSize,photo:0,page:'product',favorite:false,delivery:'courier',day:0,order:null});
let sheet=null,pending=null,paymentError=false,toastTimer,infoTab='about',quickBuy=false,lastAdded=[];
const money=n=>n.toLocaleString('ru-RU')+' ₽';
const safe=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icons={back:'<path d="m14 5-7 7 7 7"/>',bag:'<path d="M5 7h14l1 14H4L5 7Z"/><path d="M8 8V6a4 4 0 0 1 8 0v2"/>',heart:'<path d="M20.8 4.7a5.5 5.5 0 0 0-7.8 0L12 5.8l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.5a5.5 5.5 0 0 0 0-7.8Z"/>',grid:'<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>',check:'<path d="m4 12 5 5L20 6"/>',chevron:'<path d="m9 5 7 7-7 7"/>',truck:'<path d="M2 5h12v12H2zM14 9h4l4 5v3h-8"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>',card:'<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M2 9h20M6 15h4"/>'};
Object.assign(icons,{
back:'<path d="M19 12H5m6-6-6 6 6 6"/>',
heart:'<path d="m12 3 2.6 6.1 6.6.5-5 4.4 1.6 6.5-5.8-3.4-5.8 3.4 1.6-6.5-5-4.4 6.6-.5Z"/>',
search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
home:'<path d="m2 10 10-8 10 8v12H2Z" fill="currentColor" stroke="none"/>',
new:'<path d="m12 1 3 2 4 0 1 4 3 3-2 3 0 4-4 1-3 3-3-2-4 0-1-4-3-3 2-3 0-4 4-1Z" fill="currentColor" stroke="none"/><text x="5" y="14" font-size="8" fill="white" stroke="none">new</text>',
brand:'<path d="m3 2 8 1 11 11-8 8L3 11Z" fill="currentColor"/><circle cx="7" cy="7" r="1.5" fill="white" stroke="none"/><path d="m12 7 7 7m-9-5 7 7" stroke="white"/>',
grid:'<rect x="3" y="3" width="18" height="18" rx="2" fill="currentColor"/><path d="M6 7h12M6 10h12" stroke="white"/>',
user:'<circle cx="12" cy="7" r="5" fill="currentColor" stroke="none"/><path d="M2 22v-4c0-7 20-7 20 0v4" fill="currentColor" stroke="none"/>',
share:'<path d="M6 8H4v13h16V8h-2M12 15V2m-4 4 4-4 4 4"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>'
});
const brandLogo=()=>`<img class="brand-logo" src="${item.logo}" alt="${item.brand}">`;
const bagIcon=()=>'<img class="bag-mark" src="assets/bag.svg" alt="">';
const ico=n=>`<svg viewBox="0 0 24 24" aria-hidden="true">${icons[n]||icons.grid}</svg>`;
const btn=(text,action,cls='',data='')=>`<button class="btn ${cls}" data-action="${action}" ${data}>${text}</button>`;
const image=(n=0,cls='')=>`<img class="${cls}" src="assets/${item.imagePrefix}-${n}.jpg" alt="${item.name} ${item.brand}, ${item.color.toLowerCase()}, фото ${n+1}">`;
function log(event,details={}){const events=read('tsum-events',[]);events.push({time:new Date().toISOString(),session:sid,variant,scenario,product:productId,recommendedSize,event,...details});save('tsum-events',events);}
function persist(){save(key,state)}
function notify(t){$('#toast').textContent=t;$('#toast').style.display='block';clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').style.display='none',3000)}
function go(page){clearTimeout(toastTimer);$('#toast').style.display='none';sheet=null;state.page=page;paymentError=false;persist();log('screen',{screen:page});render();window.scrollTo(0,0)}
function header(title){const productPage=state.page==='product',isCart=state.page==='cart';return `<header class="top ${productPage?'product-top':''}"><button class="icon" aria-label="Назад" data-action="back">${ico(isCart?'close':'back')}</button>${isCart?`<span class="cart-logo">${bagIcon()}</span>`:title?`<h1>${title}</h1>`:'<span class="header-spacer"></span>'}<div class="desktop-brand"><img src="assets/logo.svg" alt="ЦУМ"></div><nav class="desktop-menu" aria-label="Разделы магазина"><button data-action="catalog">Каталог</button><button data-action="favorites">Избранное</button><button data-action="profile">Профиль</button></nav><div class="header-actions">${productPage?`<button class="icon" aria-label="Поиск" data-action="search">${ico('search')}</button>`:''}<button class="icon bag" aria-label="${isCart?'Избранное':'Корзина'}" data-action="${isCart?'favorites':'cart'}">${isCart?ico('heart'):bagIcon()}${state.cart.length&&!isCart?`<span class="badge">${state.cart.length}</span>`:''}</button></div></header>`}
function footer(label,action,summary=''){const productPage=state.page==='product';return `<div class="sticky ${productPage?'product-sticky':''}">${summary?`<div class="total row">${summary}</div>`:''}<div class="action-bar">${productPage?btn('Быстрая покупка','quick','secondary'):''}${btn(label,action)}</div>${productPage?navigation():''}</div>`}
function navigation(){return `<nav class="nav" aria-label="Основная навигация">${[['home','Главная','catalog'],['new','Новинки','catalog'],['brand','Бренды','brands'],['grid','Каталог','catalog'],['heart','Избранное','favorites'],['user','Профиль','profile']].map(([i,l,a])=>`<button data-action="${a}">${ico(i)}<span>${l}</span></button>`).join('')}</nav>`}
const courierFee=1996;
const deliveryCost=()=>state.delivery==='courier'?courierFee:0;
const deliveryText=()=>deliveryCost()?money(courierFee):'Бесплатно';
const windows=['10:00–13:00','13:00–16:00','16:00–19:00','19:00–22:00'];
const days=Array.from({length:7},(_,i)=>{
  const d=new Date();d.setDate(d.getDate()+1+i);
  return {label:i===0?'Завтра':d.toLocaleDateString('ru-RU',{weekday:'short'}).replace(/^./,c=>c.toUpperCase()),date:d.toLocaleDateString('ru-RU',{day:'numeric',month:'short'})};
});
const deliveryTime=()=>state.delivery==='pickup'?'10:00–22:00':windows[state.slot??0];
function deliveryOptions(){
  return `<h3>Когда удобно</h3><div class="chips days">${days.map((day,i)=>`<button data-action="day" data-day="${i}" aria-pressed="${state.day===i}" class="${state.day===i?'active':''}">${day.label}<span>${day.date}</span></button>`).join('')}</div>
  ${state.delivery==='pickup'?'<p class="small">Забрать в пункте выдачи можно с 10:00 до 22:00.</p>':`<div class="chips slots">${windows.map((w,i)=>`<button data-action="slot" data-slot="${i}" aria-pressed="${(state.slot??0)===i}" class="${(state.slot??0)===i?'active':''}">${w}</button>`).join('')}</div>`}`
}
function deliveryLine(){
  return `<div class="row"><span>${deliveryCost()?'Курьер по Москве':'Пункт выдачи'}</span><span>${deliveryText()}</span></div>`
}
function prepayLabel(n){return n===1?'за один размер':'за '+n+' размера'}
const singleSizeOffer='Один размер — без предоплаты';
const extraSizeTerms=scenario==='different'
  ?'Если выберете несколько размеров, при оформлении оплатите все, кроме самого дорогого.'
  :'За второй и каждый следующий размер — 100% предоплата.';
function extraButton(){
  const n=state.cart.length;
  if(n>=SIZES.length)return '';
  const ordinal=n<2?'второй':n===2?'третий':'четвёртый';
  const terms=n<2?`<p class="small"><strong>${singleSizeOffer}</strong><br>${extraSizeTerms}</p>`:'';
  return `${terms}<button class="extra-size" data-action="extra" aria-haspopup="dialog">Добавить ${ordinal} размер${n<2?'':' с полной предоплатой'} <span aria-hidden="true">+</span></button>`
}
function paymentInfo(){
  return `<button class="recommendation-info payment-info" data-action="payment-info" aria-haspopup="dialog" aria-label="Как проходит оплата и возврат"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><circle cx="12" cy="7.5" r=".8" fill="currentColor" stroke="none"/></svg></button>`
}
function paymentDetails(){
  const a=amounts(state.cart,variant,scenario);
  const upfront=a.prepay?`<p>При оформлении спишем с карты <strong>${money(a.prepay)}</strong>. Это полная стоимость ${state.cart.length===2?'одного дополнительного размера':state.cart.length===3?'двух дополнительных размеров':'трёх дополнительных размеров'}.</p>`:'';
  const after=a.prepay?'Вычтем предоплату из стоимости вещей, которые вы оставите. Если понадобится доплата, внесите только разницу':'Оплатите только то, что оставите';
  return `<h2 id="sheetTitle">Как проходит оплата</h2><div class="payment-details">${upfront}<p>${after} на кассе в пункте выдачи или курьеру после примерки.</p><p>Самовывоз бесплатный. Доставка по Москве стоит ${money(courierFee)}. Её оплачивают курьеру при получении, даже если ни одна вещь не подошла.</p>${a.prepay?'<p>Повторного списания с карты не будет.</p><h3>Возврат денег</h3><p>Если оставите вещи на меньшую сумму, вернём разницу. Если ничего не подойдёт, вернём всю предоплату. Деньги поступят на ту же карту в течение суток после примерки.</p>':''}</div>${btn('Понятно','close','secondary')}`
}
function extraSheet(){
  const base=state.cart.length?state.cart:[state.selected];
  const selected=[...base,...pending];
  const a=amounts(selected,variant,scenario);
  const first=base.length===1;
  const explanation=first?`<p class="extra-copy"><strong>Один размер можно примерить без предоплаты.</strong> ${scenario==='different'?extraSizeTerms:'За каждый дополнительный размер спишем полную стоимость при оформлении.'} После примерки зачтём внесённую сумму и вернём лишнее на карту.</p>`:'';
  const summary=a.prepay?`<div class="row"><span>Предоплата ${prepayLabel(selected.length-1)}</span><strong>${money(a.prepay)}</strong></div>`:'Выберите дополнительный размер';
  return `<h2 id="sheetTitle">${first?'Размеры для примерки':'Дополнительные размеры'}</h2>${explanation}<p class="small">${state.cart.length?'Уже в корзине — '+base.join(', '):'Выбран размер '+state.selected}</p>${sizeButtons('extra')}<div class="extra-total" aria-live="polite">${summary}</div>${btn('Добавить в корзину','confirm-add','',pending.length?'':'disabled')}`
}
function sizeButtons(mode){
const picked=s=>mode==='extra'?(pending.includes(s)||state.cart.includes(s)||(!state.cart.length&&state.selected===s)):state.selected===s;
return `<div class="sizes-wrap"><div class="size-labels"><b>INT</b><span>RU</span></div><div class="sizes">${SIZES.map(s=>`<button class="size ${picked(s)?'active':''}" aria-pressed="${picked(s)}" aria-label="${s}, российский ${RU[s]}${state.cart.includes(s)?', в корзине':''}" data-action="size" data-size="${s}" data-mode="${mode}" ${mode==='extra'&&(state.cart.includes(s)||(!state.cart.length&&s===state.selected))?'disabled':''}>${s}<span>${RU[s]}</span>${state.cart.includes(s)?'<i class="in-cart">✓</i>':''}</button>`).join('')}</div></div>`}

const PHOTOS=Array.from({length:item.photoCount},(_,i)=>`${item.name} ${item.brand}, фото ${i+1}`);
state.photo=Number.isInteger(state.photo)&&state.photo>=0&&state.photo<PHOTOS.length?state.photo:0;
function gallery(){return `<section class="gallery" aria-label="Фотографии товара" aria-roledescription="карусель"><div class="gallery-stage"><div class="gallery-track" id="product-gallery" tabindex="0" aria-label="Фотографии: листайте влево и вправо">${PHOTOS.map((alt,i)=>`<div class="gallery-slide" role="group" aria-roledescription="слайд" aria-label="${i+1} из ${PHOTOS.length}"><img src="assets/${item.imagePrefix}-${i}.jpg" alt="${alt}" draggable="false" decoding="async"></div>`).join('')}</div><button class="gallery-arrow gallery-prev" data-action="photo-prev" aria-label="Предыдущее фото" aria-controls="product-gallery" ${state.photo===0?'disabled':''}>${ico('chevron')}</button><button class="gallery-arrow gallery-next" data-action="photo-next" aria-label="Следующее фото" aria-controls="product-gallery" ${state.photo===PHOTOS.length-1?'disabled':''}>${ico('chevron')}</button></div><div class="gallery-pagination"><div class="dots">${PHOTOS.map((_,i)=>`<button aria-label="Фото ${i+1}" aria-current="${state.photo===i?'true':'false'}" class="${state.photo===i?'active':''}" data-action="photo" data-photo="${i}"></button>`).join('')}</div><span class="gallery-counter" aria-live="polite" aria-atomic="true">Фото ${state.photo+1} из ${PHOTOS.length}</span></div></section>`}
function syncGallery(){
const track=$('#product-gallery');if(!track||!track.clientWidth)return;
const index=Math.max(0,Math.min(PHOTOS.length-1,Math.round(track.scrollLeft/track.clientWidth)));
if(state.photo!==index){state.photo=index;persist();log('photo_viewed',{photo:index+1})}
document.querySelectorAll('.gallery .dots button').forEach((el,i)=>{el.classList.toggle('active',i===index);el.setAttribute('aria-current',String(i===index))});
$('.gallery-prev').disabled=index===0;$('.gallery-next').disabled=index===PHOTOS.length-1;
$('.gallery-counter').textContent='Фото '+(index+1)+' из '+PHOTOS.length;
}
function initGallery(){
const track=$('#product-gallery');if(!track)return;
track.scrollLeft=state.photo*track.clientWidth;
let timer;track.addEventListener('scroll',()=>{clearTimeout(timer);timer=setTimeout(()=>{if(track.isConnected)syncGallery()},100)},{passive:true});
track.addEventListener('scrollend',()=>{if(track.isConnected)syncGallery()});
}
function selectPhoto(index){
const track=$('#product-gallery');if(!track)return;
const target=Math.max(0,Math.min(PHOTOS.length-1,index));
track.scrollTo({left:target*track.clientWidth,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
}
window.addEventListener('resize',()=>{const track=$('#product-gallery');if(track)track.scrollLeft=state.photo*track.clientWidth});
document.addEventListener('keydown',e=>{if(e.target.id!=='product-gallery')return;const current=state.photo;if(e.key==='ArrowRight'){e.preventDefault();selectPhoto(current+1)}else if(e.key==='ArrowLeft'){e.preventDefault();selectPhoto(current-1)}else if(e.key==='Home'){e.preventDefault();selectPhoto(0)}else if(e.key==='End'){e.preventDefault();selectPhoto(PHOTOS.length-1)}});
function productCopy(){
if(infoTab==='brand')return `<p>${item.brandCopy}</p>`;
if(infoTab==='fit')return `<p>На фото модель в размере ${item.modelSize}. Рост модели — ${item.modelHeight} см.</p><dl class="specs"><div><dt>Размер изделия</dt><dd>${item.modelSize}</dd></div><div><dt>Обхват груди</dt><dd>${item.chest} см</dd></div><div><dt>${item.sleeveLabel||'Рукав от горловины'}</dt><dd>${item.sleeve} см</dd></div><div><dt>Длина по спинке</dt><dd>${item.length} см</dd></div></dl>`;
return `<p>${item.description}</p><dl class="specs"><div><dt>Бренд</dt><dd>${item.brand}</dd></div><div><dt>Цвет</dt><dd>${item.color}</dd></div><div><dt>Состав</dt><dd>${item.composition}</dd></div><div><dt>Страна дизайна</dt><dd>${item.country}</dd></div><div><dt>Артикул</dt><dd>${item.article}</dd></div></dl>`;
}
function product(){return header('')+`<main class="product-layout">${gallery()}<div class="product-info"><div class="product-heading"><button class="icon share" aria-label="Поделиться товаром" data-action="share">${ico('share')}</button><div>${brandLogo()}<h1 class="name">${item.name}</h1><p class="price">${money(price(state.selected,scenario))}</p></div><button class="icon favorite ${state.favorite?'selected':''}" aria-label="${state.favorite?'Убрать из избранного':'В избранное'}" data-action="favorite">${ico('heart')}</button></div><div class="size-section"><div class="row"><span class="size-title">Размер</span><button class="text-btn" data-action="chart">Таблица размеров</button></div>${sizeButtons('select')}<div class="size-recommendation"><span>Рекомендуем вам размер <strong>${RU[recommendedSize]} RU (${recommendedSize} INT)</strong></span><button class="recommendation-info" data-action="recommendation-info" aria-label="На чём основана рекомендация размера" aria-haspopup="dialog"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><circle cx="12" cy="7.5" r=".8" fill="currentColor" stroke="none"/></svg></button></div><p class="fit-hint">${item.fit}</p>${state.cart.length?`<p class="cart-hint">В корзине: ${state.cart.map(x=>x+' / '+RU[x]+' RU').join(', ')}.</p>`:''}${extraButton()}</div><div class="desktop-purchase action-bar">${btn('Быстрая покупка','quick','secondary')}${btn(state.cart.includes(state.selected)?'В корзине':'В корзину',state.cart.includes(state.selected)?'cart':'add')}</div><div class="delivery-inline">Получите заказ с примеркой <button class="text-btn" data-action="delivery-info">Завтра с 10:00</button></div><div class="info-tabs" role="tablist" aria-label="Информация о товаре">${[['about','О товаре'],['fit','Размеры и посадка'],['brand','О бренде']].map(([id,l])=>`<button role="tab" aria-selected="${infoTab===id}" class="${infoTab===id?'active':''}" data-action="info-tab" data-tab="${id}">${l}</button>`).join('')}</div><div class="tab-copy" role="tabpanel">${productCopy()}</div><div class="city-block"><div class="row"><b>Ваш город Москва</b><span class="muted">В тесте</span></div><p>Доставка с примеркой<br><span class="muted">Курьер — ${money(courierFee)} · Пункт выдачи — бесплатно</span></p></div></div></main>${footer(state.cart.includes(state.selected)?'В корзине':'В корзину',state.cart.includes(state.selected)?'cart':'add')}`}
function cartItem(s,removable=true){return `<article class="cart-item"><div class="cart-photo">${image()}<span class="cart-price">${money(price(s,scenario))}</span>${removable?`<div class="cart-tools"><button class="icon" aria-label="В избранное" data-action="favorite">${ico('heart')}</button><button class="icon remove" data-action="remove" data-size="${s}" aria-label="Удалить размер ${s}">${ico('close')}</button></div>`:''}</div><div class="info">${brandLogo()}<p>${item.name}, INT ${s} | RU ${RU[s]}</p><p class="muted">${item.color}</p>${removable?'<button class="outline-small" data-action="product">К товару</button>':''}</div></article>`}
function cart(){const a=amounts(state.cart,variant,scenario);if(!state.cart.length)return header('Корзина')+`<div class="content empty">${bagIcon()}<h2>Ваша корзина пуста</h2><p class="muted">Добавьте понравившиеся товары</p>${btn('Продолжить покупки','product','secondary')}</div>`;return header('Корзина')+`<div class="content cart-content"><p class="cart-count">${state.cart.length===1?'1 товар':state.cart.length+' товара'} — ${money(a.total)}</p><div class="cart-items">${state.cart.map(s=>cartItem(s)).join('')}</div><aside class="cart-summary"><div class="summary"><div class="row"><span>Стоимость товаров</span><span>${money(a.total)}</span></div>${deliveryLine()}<div class="row emphasis"><span class="payment-label">${a.prepay?'Предоплата '+prepayLabel(state.cart.length-1):'К оплате сейчас'}${paymentInfo()}</span><span>${money(a.prepay)}</span></div><div class="row"><span>Доплата при полном выкупе</span><span>${money(a.later+deliveryCost())}</span></div></div>${a.prepay?'<p class="plain-note">Оставьте один размер в корзине, чтобы заказать без предоплаты.</p>':''}<button class="text-btn" data-action="product">Продолжить покупки</button></aside></div>${footer(state.cart.length===1?'Купить выбранный товар':'Купить выбранные товары','checkout')}`}
function checkout(){const a=amounts(state.cart,variant,scenario);return header('Оформление заказа')+`<div class="content"><div class="delivery-segments">${[['courier','Курьер по Москве'],['pickup','Пункт выдачи']].map(([v,l])=>`<button class="${state.delivery===v?'selected':''}" data-action="delivery" data-value="${v}" aria-pressed="${state.delivery===v}">${l}<small>${v==='courier'?money(courierFee):'Бесплатно'}</small></button>`).join('')}</div><div class="address-field"><span>${state.delivery==='courier'?'Адрес доставки':'Пункт выдачи'}</span><p>${state.delivery==='courier'?'Москва · тестовый адрес':'Москва · тестовый пункт выдачи'}</p></div>${deliveryOptions()}<h3 class="payment-label">Оплата${paymentInfo()}</h3>${a.prepay?`<div class="choice selected">${ico('card')}<span><strong>Предоплата ${prepayLabel(state.cart.length-1)}</strong><small>Банковской картой · ${money(a.prepay)}</small></span></div>`:`<div class="choice selected">${ico('card')}<span><strong>При получении</strong><small>После примерки</small></span></div>`}<div class="summary"><div class="row"><span>Стоимость товаров</span><span>${money(a.total)}</span></div>${deliveryLine()}<div class="row"><span>Стоимость заказа</span><span>${money(a.total+deliveryCost())}</span></div><div class="row"><span>Списание сейчас</span><strong>${money(a.prepay)}</strong></div><div class="row"><span>Доплата при полном выкупе</span><span>${money(a.later+deliveryCost())}</span></div></div><p class="plain-note">Это тестовый заказ. Адрес и данные карты вводить не нужно. Настоящего списания не будет.</p></div>${footer(a.prepay?`Оплатить ${money(a.prepay)}`:'Оформить заказ','submit')}`}
function payment(){const a=amounts(state.cart,variant,scenario);return header('Предоплата')+`<div class="content"><div class="center">${ico('card')}<h2>${money(a.prepay)}</h2></div><div class="choice selected"><i class="radio"></i><span><strong>Тестовая карта ···· 4242</strong><small>Данные карты не запрашиваются</small></span></div>${paymentError?'<div class="error" role="alert">Не удалось провести оплату. Предоплата не списана. Попробуйте ещё раз или измените заказ.</div>':''}<p class="plain-note">Имитация платежа: деньги не списываются.</p><button class="text-btn" data-action="cart">Вернуться в корзину</button></div>${footer(paymentError?'Повторить оплату':`Оплатить ${money(a.prepay)}`,'pay')}`}
function confirmation(){const o=state.order;return header('Заказ оформлен')+`<div class="content"><div class="center"><div class="check">${ico('check')}</div><h2>Ждём встречи на примерке</h2><p class="muted">Тестовый заказ № 001<br>${o.delivery==='courier'?'Доставка курьером':'Примерка в пункте выдачи'} · ${o.date||days[o.day].date} · ${o.deliveryWindow||o.time||'10:00–18:00'}</p></div><div class="status-card">${o.paid?`Предоплата внесена: <strong>${money(o.paid)}</strong><p class="small">После примерки учтём эту сумму при расчёте.</p>`:'Оплата после примерки.<p class="small">Стоимость вещей зависит от результата примерки.</p>'}${o.shipping?`<p class="small">Доставка по Москве — ${money(o.shipping)}. Оплата курьеру при получении.</p>`:''}</div>${o.sizes.map(s=>cartItem(s,false)).join('')}<p class="plain-note">Заказ не отправлен в ЦУМ.${o.sizes.length>1?' Представьте, что после примерки вы оставили только одну вещь.':''}</p>${o.sizes.length>1?btn('Оставить отзыв о примерке','fitting','secondary'):btn('Завершить тест','finish','secondary')}${btn('Скачать события этого браузера','export-all','secondary')}</div>`}
function fitting(){
  const {sizes}=state.order;
  const pair=sizes.length===2;
  const reasons=[
    'Мне больше понравилось, как сидит эта вещь',
    'В этом размере удобнее двигаться',
    'Лучше подошла длина изделия или рукавов',
    pair?'Другой размер оказался тесным':'Другие размеры оказались тесными',
    pair?'Другой размер оказался слишком свободным':'Другие размеры оказались слишком свободными',
    pair?'Оба размера подошли, но мне нужна была только одна вещь':'Подошло несколько размеров, но мне нужна была только одна вещь',
    ...(new Set(sizes.map(s=>price(s,scenario))).size>1?['Этот размер стоил дешевле']:[]),
    'Другая причина'
  ];
  return header('После примерки')+`<main class="content">
    <p class="small muted">${item.brand} · ${item.name}</p>
    <fieldset class="feedback">
      <legend>Почему после примерки вы оставили только один размер?</legend>
      <p class="small muted">Можно выбрать несколько причин</p>
      ${reasons.map((r,i)=>`<label class="reason"><input type="checkbox" name="reason" value="${safe(r)}" ${i===reasons.length-1?'id="other-reason" aria-controls="reason-comment"':''}><span>${r}</span></label>`).join('')}
      <label id="reason-comment" hidden><span class="small">Расскажите подробнее</span><textarea rows="3" maxlength="400" placeholder="Напишите свой ответ без личных данных"></textarea></label>
    </fieldset>
    <p class="error" role="alert" id="feedback-error" hidden></p>
    <button class="text-btn" data-action="skip-feedback">Пропустить опрос</button>
  </main>${footer('Сохранить ответ','save-feedback')}`
}
function result(){const r=state.order.result;return header('Итог примерки')+`<div class="content"><div class="center"><div class="check">${ico('check')}</div><h2>${r.kept.length?'Спасибо за выбор':'Примерка завершена'}</h2><p class="muted">${r.kept.length?'Вы оставили: '+r.kept.join(', '):'Вы отказались от всех вещей'}</p></div><div class="summary"><div class="row"><span>Выбранные вещи</span><span>${money(r.value)}</span></div><div class="row"><span>Предоплата</span><span>${money(state.order.paid)}</span></div>${r.shipping?`<div class="row"><span>Доставка по Москве</span><span>${money(r.shipping)}</span></div>`:''}<div class="row emphasis"><span>${state.order.delivery==='pickup'?'К оплате на кассе':'К оплате курьеру'}</span><span>${money(r.due+(r.shipping||0))}</span></div>${r.refund?`<div class="row emphasis"><span>К возврату на карту</span><span>${money(r.refund)}</span></div>`:''}</div>${r.refund?`<div class="status-card"><strong>Возврат оформлен</strong><p>Вернём ${r.kept.length?'разницу':'всю предоплату'} — ${money(r.refund)} — на карту в течение суток после примерки.</p></div>`:state.order.paid?'<p class="small">Предоплата зачтена за выбранные вещи.</p>':''}<p class="plain-note">В тесте деньги не списывались.</p>${btn('Завершить тест','finish','secondary')}</div>`}
function intro(){return `<div class="demo">НЕОФИЦИАЛЬНЫЙ ПРОТОТИП ДЛЯ ИССЛЕДОВАНИЯ</div><div class="intro"><img class="logo" src="assets/logo.svg" alt="ЦУМ"><h1>Покупки с примеркой</h1><p>Перед вами тестовая версия магазина. Представьте, что выбираете одежду для себя, и действуйте так, как при обычной покупке.</p><p>Деньги не списываются. Личные данные вводить не нужно. Действия сохраняются только в этом браузере для разбора с исследователем.</p>${btn('Начать','start')}</div>`}
function catalog(favorites=false){return header(favorites?'Избранное':'Каталог')+`<div class="tabbar"><span class="active">${item.category}</span><span>Трикотаж</span></div><div class="content"><p class="section-title">${favorites?'Сохранённые вещи':'Трикотаж'}</p>${favorites&&!state.favorite?'<div class="empty"><p>Здесь будут понравившиеся вещи</p>'+btn('К товару','product','secondary')+'</div>':`<button class="catalog-card" data-action="product">${image()}<div class="info"><h2>${item.brand}</h2><p>${item.name}</p><p>${money(item.price)}</p></div></button>`}</div><div class="sticky nav-only">${navigation()}</div>`}
function showSheet(type){sheet=type;renderSheet();log(type==='extra'?'additional_sizes_opened':'sheet_opened',{sheet:type})}
function closeSheet(){sheet=null;pending=null;quickBuy=false;renderSheet()}
function renderSheet(){const root=$('#overlay');document.body.style.overflow=sheet?'hidden':'';$('#app').inert=!!sheet;if(!sheet){root.innerHTML='';return}let body='';
if(sheet==='picker')body=`<h2 id="sheetTitle">Выберите размер</h2>${sizeButtons('select')}`;
if(sheet==='payment-info')body=paymentDetails();
if(sheet==='extra')body=extraSheet();
if(sheet==='confirm'){
  const combined=[...state.cart,...pending],a=amounts(combined,variant,scenario);
  body=`<h2 id="sheetTitle">Добавить размер ${pending[0]}?</h2><p>${combined.length===2?'<strong>'+singleSizeOffer+'.</strong><br>':''}В корзине будут ${combined.join(', ')}.</p><p>При оформлении спишем с карты <strong>${money(a.prepay)}</strong> ${prepayLabel(combined.length-1)}.${combined.length===2?' Предоплата пойдёт в счёт любой покупки из этой пары. Если ничего не подойдёт, вернём всю сумму.':''}</p>${btn('Добавить с предоплатой','confirm-add')}${btn('Отмена','close','secondary')}`
}
if(sheet==='added'){
  const sizes=state.cart;
  body=`<h2 id="sheetTitle">${sizes.length===1?'Товар добавлен в корзину':'В корзине '+sizes.length+' размера'}</h2><div class="added-cards ${sizes.length===1?'single':''}">${sizes.map(s=>cartItem(s,false)).join('')}</div>${btn('Продолжить покупки','close','secondary')}${btn('Перейти в корзину','cart')}`;
}
if(sheet==='delivery-info')body='<h2 id="sheetTitle">Доставка с примеркой</h2><p>Курьер по Москве — '+money(courierFee)+'. Самовывоз из пункта выдачи бесплатный. Выберите день и время при оформлении заказа.</p>'+btn('Понятно','close','secondary');
if(sheet==='brands')body='<h2 id="sheetTitle">Бренды</h2><div class="added-item">'+brandLogo()+'</div>'+btn('Смотреть товары '+item.brand,'catalog','secondary');
if(sheet==='profile')body='<h2 id="sheetTitle">Профиль</h2><p>Для теста используется гостевой профиль. Вход, телефон и личные данные не нужны.</p>'+btn('Моя корзина','cart')+btn('Скачать действия теста','export','secondary');
if(sheet==='search')body=`<h2 id="sheetTitle">Поиск</h2><label class="search-label">Найти товар<input type="search" placeholder="Бренд или название товара" id="product-search" value="${item.brand}"></label><button class="search-result" data-action="product">${image()}<span>${item.brand}<br>${item.name}<br>${money(item.price)}</span></button><p class="plain-note">В этой сессии доступен выбранный для исследования товар.</p>`;
if(sheet==='recommendation-info')body=`<h2 id="sheetTitle">Почему рекомендуем этот размер</h2><p>Рекомендация основана на ранее купленных вами товарах и их размерах.</p><h3>Из истории покупок</h3><div class="purchase-preview">${image(0)}<div><strong>${item.brand}</strong><p>${item.name}</p><p>Размер: ${recommendedSize} INT / ${RU[recommendedSize]} RU</p></div></div><p class="plain-note">В прототипе показан пример покупки. Реальная история заказов не подключена.</p>${btn('Понятно','close','secondary')}`;
if(sheet==='chart')body=`<h2 id="sheetTitle">Таблица размеров</h2><p class="muted small">${item.brand} · ${item.category.toLowerCase()} · международные и российские размеры</p><table class="table"><thead><tr><th>INT</th><th>RU</th></tr></thead><tbody>${SIZES.map(s=>`<tr><td>${s}</td><td>${RU[s]}</td></tr>`).join('')}</tbody></table><p class="small">На фото модель в размере ${item.modelSize}. Рост модели — ${item.modelHeight} см.<br>У изделия размера ${item.modelSize} обхват груди — ${item.chest} см, длина по спинке — ${item.length} см.</p>`;
root.innerHTML=`<div class="sheet-backdrop" data-action="backdrop"><section class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheetTitle" tabindex="-1"><div class="handle"></div><header><span></span><button class="close" data-action="close" aria-label="Закрыть">×</button></header>${body}</section></div>`;root.querySelector('.sheet').focus();}
function requestAdd(sizes){
  const fresh=sizes.filter(s=>!state.cart.includes(s));
  if(!fresh.length){go('cart');return}
  if(state.cart.length){pending=fresh;showSheet('confirm');return}
  add(fresh)
}
function add(sizes){state.cart=[...new Set([...state.cart,...sizes])];persist();log('size_added',{sizes:[...state.cart],prepay:amounts(state.cart,variant,scenario).prepay});lastAdded=sizes;const quick=quickBuy;closeSheet();render();if(quick){quickBuy=false;go('checkout')}else showSheet('added')}
function render(){if(qs.get('research')==='1'){research();return}
if(state.page==='fitting'&&state.order?.sizes.length===1)state.page='confirmation';
const pages={product,cart,checkout,payment,confirmation,fitting,result,catalog:()=>catalog(),favorites:()=>catalog(true),finished:()=>header('Тест завершён')+'<div class="content center"><div class="check">'+ico('check')+'</div><h2>Спасибо за участие</h2><p class="muted">Расскажите исследователю, как вы принимали решения.</p>'+btn('Скачать действия этого теста','export','secondary')+'</div>'};if(['confirmation','fitting','result'].includes(state.page)&&!state.order)state.page='product';$('#app').dataset.page=state.started?state.page:'intro';$('#app').innerHTML=state.started?(pages[state.page]||product)():intro();initGallery();renderSheet()}
function exportData(all=false){const data=read('tsum-events',[]).filter(e=>all||e.session===sid&&e.variant===variant&&(e.product||'women')===productId);const b=new Blob([JSON.stringify({exportedAt:new Date().toISOString(),events:data},null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='tsum-research-'+(all?'all':sid)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}
function research(){document.body.style.background='#fff';$('#app').style.maxWidth='none';$('#app').innerHTML=`<main class="research"><p class="section-title">ЦУМ · проверка гипотезы</p><h1>Выбор размера и предоплата</h1><p>Адаптивный прототип для модерируемого исследования на телефоне и компьютере. Проверяем выбор размера и 100% предоплату за каждый дополнительный размер одной вещи. Интерфейс восстановлен по публичным экранам; это не исходная дизайн-система и не приложение ЦУМ.</p><div class="research-grid"><div><label>Код участника (без имени)<input id="participant" value="P01" maxlength="30"></label><label>Товар для теста<select id="test-product">${Object.values(PRODUCTS).map(p=>`<option value="${p.id}" ${p.id===productId?'selected':''}>${p.label} · ${money(p.price)}</option>`).join('')}</select></label><label>Типичный размер участника<select id="typical-size" required aria-describedby="typical-size-help"><option value="" selected disabled>Выберите размер перед созданием ссылки</option>${SIZES.map(s=>`<option value="${s}">${RU[s]} RU (${s} INT)</option>`).join('')}</select></label><p class="small" id="typical-size-help">До интервью спросите: «Какой размер трикотажа вы обычно покупаете и в какой размерной системе?» Укажите ответ здесь. В прототипе этот размер будет выбран и показан как рекомендованный. Если размера нет в списке, не подменяйте его соседним: для этого участника потребуется другой товар.</p><label>Цены размеров<select id="prices"><option value="equal">Одинаковые — ${money(item.price)}</option><option value="different">Проверка разных цен: M — ${money(item.price+4000)}</option></select></label><label><input type="checkbox" id="fail" style="width:auto"> Один отказ тестового платежа</label></div><div class="research-card"><h2>Как проводить</h2><p class="small">Рекомендация задаётся исследователем по ответу участника; алгоритм подбора размера здесь не проверяется. История покупки в пояснении — демонстрационный пример.</p><p class="small">Выберите женский кардиган или мужской свитер, укажите типичный размер и отправьте участнику персональную ссылку. Размерная система зависит от выбранного товара. Сначала наблюдайте за самостоятельным прохождением, затем задавайте вопросы.</p><p class="small">Открывайте новую сессию для каждого участника. Кнопка «Создать ссылку» выдаёт новый идентификатор и пустую корзину.</p></div></div>${btn('Создать ссылку для участника','links')}<div id="links" class="research-grid" style="margin-top:20px"></div><h2>Задание без подсказки механики</h2><p>«Представьте, что эта вещь вам понравилась и подходит по бюджету. Подберите размер и оформите заказ так, как сделали бы для себя. Комментируйте, что вы делаете и почему».</p><h2>Что наблюдать</h2><ul><li>Нашёл ли человек выбор размеров и понял ли условия до оформления?</li><li>Сколько размеров положил в корзину и сколько оставил перед заказом?</li><li>Как объясняет, сколько спишут сейчас и сколько потребуется после примерки?</li><li>Понимает ли возврат предоплаты при отказе от всех размеров?</li><li>Продолжает ли заказ, возвращается к одному размеру или прекращает покупку?</li></ul><h2>После первого прохождения</h2><p>Попросите добавить один размер, выйти в каталог и вернуться за вторым. При заказе нескольких размеров предложите представить, что после примерки участник оставил одну вещь. Попросите открыть отзыв о примерке. При заказе одного размера опрос не появляется.</p><h2>Данные исследования</h2><p class="small">События хранятся в браузере участника. После завершения теста попросите участника нажать «Скачать действия этого теста» и передать вам файл JSON. На экране «Заказ оформлен» в выгрузке ещё нет ответа на опрос. В прототипе нет связи с системой выкупа. Сценарий примерки условный, фактический выкупленный размер не фиксируется. Здесь доступны лишь сессии, открытые на этом устройстве. При очистке браузера данные теряются.</p>${btn('Скачать события этого браузера','export-all','secondary')}<p class="small">Сохранено событий на этом устройстве: ${read('tsum-events',[]).length}. Записываются открытие дополнительных размеров, добавление, удаление, начало оформления, тестовый платёж и ответы о причинах выбора. Событие fitting_feedback_submitted содержит выбранные причины и комментарий. Пропуск опроса отмечается отдельно. Закрытие вкладки не доказывает отказ от покупки.</p><h2>Границы выводов</h2><p class="small">5–10 интервью показывают понимание и затруднения, но не доказывают рост выкупа. Здесь проверяем понятность сценария и причины решений участников. Для причинного вывода нужны отдельные эксперименты и реальные покупки. Фактический выкуп и конверсию этот прототип не измеряет.</p><p class="small">Для каждой сессии выбирается один из двух товаров: женский Self-Portrait или мужской Dries Van Noten. В корзину можно добавить все доступные размеры одной вещи. Доставка и доступность размеров сценарные. Разные цены — искусственный пограничный пример. В сценарии возврат занимает до суток после примерки. Предоплата равна стоимости всех размеров, кроме самого дорогого. После примерки участник доплачивает разницу или получает возврат.</p></main>`;}
function makeLinks(){
const testItem=getProduct($('#test-product').value);
const size=$('#typical-size').value;
if(!testItem.sizes.includes(size)){notify('Сначала укажите типичный размер участника');$('#typical-size').focus();return}
const id=($('#participant').value||'P').replace(/[^a-zA-Z0-9_-]/g,'').slice(0,24)||'P';
const session=id+'-'+crypto.randomUUID().slice(0,8),p=$('#prices').value,fail=$('#fail').checked;
const u=new URL(location.origin+location.pathname);
u.searchParams.set('product',testItem.id);u.searchParams.set('session',session);u.searchParams.set('size',size);
if(p==='different')u.searchParams.set('prices',p);if(fail)u.searchParams.set('fail','once');
$('#links').innerHTML=`<div class="research-card"><h2>Ссылка для участника</h2><p>${testItem.label}</p><p>Рекомендуемый размер: ${testItem.ru[size]} RU (${size} INT)</p><p>${singleSizeOffer}. За каждый дополнительный размер — 100% предоплата.</p><a class="btn secondary" href="${safe(u.href)}" target="_blank" rel="noopener">Открыть прототип</a><p class="small" style="overflow-wrap:anywhere">${safe(u.href)}</p><button class="text-btn" data-action="copy" data-url="${safe(u.href)}">Скопировать ссылку</button></div>`;
}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-action]');if(!b)return;const act=b.dataset.action;if(act==='backdrop'&&e.target!==b)return;
if(act==='links'){makeLinks();return}if(act==='copy'){try{await navigator.clipboard.writeText(b.dataset.url);notify('Ссылка скопирована')}catch{notify('Выделите и скопируйте ссылку вручную')}return}
if(act==='export'||act==='export-all'){exportData(act==='export-all');return}
if(act==='start'){state.started=true;log('test_started');persist();render();window.scrollTo(0,0);return}
if(['product','cart','catalog','favorites','checkout'].includes(act)){if(act==='checkout'&&!state.cart.length)return;log(act==='checkout'?'checkout_started':'navigate',{to:act,sizes:[...state.cart]});go(act);return}
if(act==='back'){go(state.page==='fitting'?'confirmation':['checkout','payment'].includes(state.page)?'cart':state.page==='product'?'catalog':'product');return}
if(act==='info-tab'){infoTab=b.dataset.tab;render();return}
if(['search','brands','profile','delivery-info'].includes(act)){showSheet(act);return}
if(act==='share'){try{await navigator.clipboard.writeText(location.href);notify('Ссылка на прототип скопирована')}catch{notify('Скопируйте адрес из строки браузера')}return}
if(act==='quick'){if(state.cart.includes(state.selected)){go('checkout')}else{quickBuy=true;requestAdd([state.selected])}return}
if(act==='photo'){selectPhoto(Number(b.dataset.photo));return}
if(act==='photo-prev'||act==='photo-next'){selectPhoto(state.photo+(act==='photo-next'?1:-1));return}
if(act==='favorite'){state.favorite=!state.favorite;persist();render();notify(state.favorite?'В избранном':'Удалено из избранного');return}
if(act==='extra'){
  if(state.cart.length>=SIZES.length)return;
  pending=state.cart.length&&!state.cart.includes(state.selected)?[state.selected]:[];
  showSheet('extra');return
}
if(['payment-info','picker','chart','recommendation-info'].includes(act)){showSheet(act);return}
if(act==='close'||act==='backdrop'){quickBuy=false;closeSheet();return}
if(act==='size'){const s=b.dataset.size;if(b.dataset.mode==='extra'){
  pending=pending.includes(s)?pending.filter(x=>x!==s):[...pending,s];
  log('additional_size_selected',{sizes:[...pending]});
  renderSheet();$('#overlay [data-size="'+s+'"]')?.focus({preventScroll:true});return
}state.selected=s;persist();if(sheet)closeSheet();render();log('size_selected',{size:s});return}
if(act==='add'){requestAdd([state.selected]);return}

if(act==='confirm-add'&&pending?.length){
  const sizes=state.cart.length?pending:[state.selected,...pending];
  pending=null;add(sizes);return
}
if(act==='remove'){state.cart=state.cart.filter(s=>s!==b.dataset.size);persist();log('size_removed',{size:b.dataset.size,sizes:[...state.cart],prepay:amounts(state.cart,variant,scenario).prepay});render();return}
if(act==='delivery'){state.delivery=b.dataset.value;persist();render();return}
if(act==='day'){state.day=Number(b.dataset.day);persist();render();return}
if(act==='slot'){state.slot=Number(b.dataset.slot);persist();render();return}
if(act==='submit'){if(amounts(state.cart,variant,scenario).prepay){log('payment_started');go('payment')}else complete();return}
if(act==='pay'){if(qs.get('fail')==='once'&&!read(key+'-failed',false)){save(key+'-failed',true);paymentError=true;log('payment_failed');render();return}log('payment_succeeded',{amount:amounts(state.cart,variant,scenario).prepay});complete();return}
if(act==='fitting'){go('fitting');return}
if(act==='save-feedback'||act==='skip-feedback'){
  const skipped=act==='skip-feedback';
  const reasons=skipped?[]:[...document.querySelectorAll('.feedback input:checked')].map(el=>el.value);
  const other=!skipped&&$('#other-reason').checked;
  const comment=other?$('#reason-comment textarea').value.trim():'';
  if(!skipped&&(!reasons.length||(other&&!comment))){
    const error=$('#feedback-error');
    error.hidden=false;
    error.textContent=other?'Укажите другую причину или снимите отметку.':'Выберите хотя бы одну причину или пропустите опрос.';
    if(other)$('#reason-comment textarea').focus();
    error.scrollIntoView({block:'center'});
    return
  }
  const feedback={article:item.article,orderedSizes:[...state.order.sizes],surveyScenario:'one_of_multiple',reasons,comment};
  log(skipped?'fitting_feedback_skipped':'fitting_feedback_submitted',feedback);
  log('test_completed');go('finished');return
}
if(act==='finish'){log('test_completed');go('finished');return}
});
document.addEventListener('input',e=>{if(e.target.closest('#reason-comment'))$('#feedback-error').hidden=true;if(qs.get('research')==='1'&&['participant','typical-size','prices','fail','test-product'].includes(e.target.id))$('#links').innerHTML=''});
document.addEventListener('change',e=>{if(e.target.id==='test-product'){
const p=getProduct(e.target.value);
$('#typical-size').innerHTML='<option value="" selected disabled>Выберите размер перед созданием ссылки</option>'+p.sizes.map(s=>`<option value="${s}">${p.ru[s]} RU (${s} INT)</option>`).join('');
$('#prices').innerHTML=`<option value="equal">Одинаковые — ${money(p.price)}</option><option value="different">Проверка разных цен: M — ${money(p.price+4000)}</option>`;
$('#links').innerHTML='';return}
if(e.target.name==='reason'){
  $('#feedback-error').hidden=true;
  if(e.target.id==='other-reason'){
    const field=$('#reason-comment');
    field.hidden=!e.target.checked;
    if(!field.hidden)field.querySelector('textarea').focus()
  }
}});
document.addEventListener('keydown',e=>{if(!sheet)return;if(e.key==='Escape'){closeSheet();return}if(e.key==='Tab'){const els=[...document.querySelectorAll('.sheet button:not(:disabled),.sheet a,.sheet input')];const first=els[0],last=els.at(-1);if(e.shiftKey&&(document.activeElement===first||document.activeElement.classList.contains('sheet'))){e.preventDefault();last?.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus()}}});
function complete(){
  const a=amounts(state.cart,variant,scenario);
  state.order={sizes:[...state.cart],paid:a.prepay,delivery:state.delivery,shipping:deliveryCost(),day:state.day,date:days[state.day].date,deliveryWindow:deliveryTime()};
  log('order_confirmed',{...state.order});persist();go('confirmation')
}
render();
