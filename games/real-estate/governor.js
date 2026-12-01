function initTown() {
  s.town ??= {stage: 'names', built: false, messages: [], incident: false, receipts: null};
}
function townDay(time) {
  return Math.max(0, Math.floor((time - s.clockStart) / dayLength));
}
function coverage(i) {
  const capacity = services[i].capacity[s.serviceLevels[i]-1];
  return capacity ? Math.min(100, Math.round(100 * capacity / Math.max(1,residents()))) : 10;
}
function messageText(id) {
  const messages = {
    rent: ['أول بيت إيجار مجاني. افتح العقارات وابنيه ليبلش مدخول المدينة.', 'Build your free first rental house in Properties to start earning rent.'],
    grow: ['صار لمدينتك مدخول. تطوير البيوت بيزيد الإيجار، فراقب تغطية الخدمات مع زيادة السكان.', 'Your city earns rent. Upgrading homes increases income. Keep an eye on coverage as the population grows.'],
    advice: ['عنا دورية شرطة وفريق إطفاء وإسعاف ومشفى صغير. تغطيتهم محدودة، وتوسيع الخدمات بيرفع جودة الحياة.', 'A patrol, fire crew, ambulance and small hospital cover a small part of town. Expand services to improve quality of life.'],
    theft: ['وصلني بلاغ عن سرقة محل بالحي. انخفضت جودة الحياة. توسيع تغطية الشرطة بيحسّن الأمن، وإذا الرصيد ما بكفي فيك تموّل الفرق من دار المحافظة.', 'I received a theft report from a neighborhood shop. Quality of life fell. Expand police coverage to restore safety. Town Hall can finance the shortfall.']
  };
  return messages[id][ar()?0:1];
}
function addNotice(id) {
  if (!s.town.messages.some(m=>m.id===id)) s.town.messages.unshift({id,read:false});
}
function morning(day) {
  const upkeep = Math.min(s.money,dailyFee());
  s.money -= upkeep;
  const loan = s.town.loan;
  let payment = 0, interest = 0;
  if (loan?.balance > 0) {
    if (day > loan.due && !loan.feeApplied) {
      interest = Math.ceil(loan.balance * loan.rate);
      loan.balance += interest;
      loan.feeApplied = true;
    }
    payment = Math.min(loan.balance,loan.installment,Math.floor(s.money),Math.ceil(income()*dayLength/1000*0.25));
    loan.balance -= payment;
    s.money -= payment;
  }
  s.town.receipts = {day,upkeep,payment,interest};
}
function cityNeeds(day) {
  const town=s.town;
  if (!town.built || !income() || day-(town.incomeDay ?? day)<3) return [];
  const population=residents();
  const thresholds=[24,40,32];
  return services.map((service,i)=>{
    const level=s.serviceLevels[i];
    const theft=i===0 && town.incident && level===0;
    const affordableUpkeep=service.fees[level] <= income()*dayLength/1000*0.6;
    const needed=theft || (population>=thresholds[i] && coverage(i)<80);
    return {i,level,needed:needed && level<3 && affordableUpkeep,
      priority:(theft?1000:0)+(100-coverage(i))*population/thresholds[i]};
  }).filter(item=>item.needed).sort((a,b)=>b.priority-a.priority);
}
function advanceTown(end) {
  const town=s.town;
  if (!town.built || !income()) return;
  const day=townDay(end);
  town.incomeDay ??= day;
  addNotice('grow');
  const age=day-town.incomeDay;
  if (age>=1) addNotice('advice');
  if (age>=3 && s.levels[2]>0 && residents()>=8 && coverage(0)<50 && !town.incident) {
    town.incident=true;
    town.incidentLevel=s.serviceLevels[0];
    addNotice('theft');
  }
  const need=cityNeeds(day)[0];
  if (need && !(need.i===0 && town.incident && !need.level)) {
    const id='service-'+need.i+'-'+need.level;
    if (!town.messages.some(m=>m.id===id)) {
      town.messages.unshift({id,service:need.i,level:need.level,population:residents(),coverage:coverage(need.i),read:false});
    }
  }
}
function civicDialog(title) {
  $('townDialog').classList.remove('letter');
  const box = $('townContent');
  box.replaceChildren();
  $('townHeading').textContent = title;
  if (!$('townDialog').open) $('townDialog').showModal();
  return box;
}
function action(parent,label,fn) {
  const b=document.createElement('button');
  b.type='button'; b.textContent=label; b.onclick=fn; parent.append(b); return b;
}
function paragraph(parent,value) {
  const p=document.createElement('p'); p.textContent=value; parent.append(p);
}
function setupTown() {
  const town=s.town;
  if (town.stage==='done') return;
  if (town.stage==='names') {
    const box=civicDialog(t('سمّي مدينتك','Name your city'));
    const form=document.createElement('form'); box.append(form);
    const fields=[[t('اسمك (اختياري)','Your name (optional)'),t('صديقنا','Friend')],[t('اسم المدينة (اختياري)','City name (optional)'),t('مدينتي','My City')]].map(([title,hint])=>{
      const label=document.createElement('label'), input=document.createElement('input');
      label.textContent=title; input.placeholder=hint; input.maxLength=40;
      label.append(input); form.append(label); return input;
    });
    const next=document.createElement('button'); next.textContent=t('متابعة','Continue'); form.append(next);
    form.onsubmit=e=>{
      e.preventDefault(); town.player=fields[0].value.trim(); town.name=fields[1].value.trim();
      town.stage='welcome'; save(); setupTown();
    };
  } else {
    const box=civicDialog(t('المحافظ نبيل منصور','Governor Nabil Mansour'));
    const portrait=new Image(); portrait.src='nabil.webp'; portrait.alt=''; box.append(portrait);
    const player=town.player || t('صديقنا','friend'), name=town.name || t('مدينتي','My City');
    paragraph(box,t('أهلا فيك يا '+player+' في '+name+'! أنا المحافظ نبيل منصور. رح وصلك أخبار المدينة ونشوف سوا شو بتحتاج.','Welcome, '+player+', to '+name+'! I’m Governor Nabil Mansour. I’ll bring you city news and help you plan what comes next.'));
    action(box,t('إلى دار المحافظة','Visit Town Hall'),()=>{
      town.stage='done'; save(); $('townDialog').close(); selectView('town'); render();
    });
  }
}
function portrait() {
  const img=new Image();
  img.src='nabil.webp'; img.alt=''; img.className='portrait';
  return img;
}
function serviceName(i) {return services[i].names[ar()?0:1]}
function openNotice(m) {
  const box=civicDialog(t('رسالة من المحافظ نبيل منصور','A letter from Governor Nabil Mansour'));
  $('townDialog').classList.add('letter');
  box.append(portrait());
  const i=m.id==='theft'?0:m.service;
  if(m.service!==undefined) {
    paragraph(box,t('وقت كتبتلك هالرسالة كان عنا '+m.population+' ساكن وتغطية '+serviceName(i)+' كانت '+m.coverage+'٪. بنصحك '+(m.level?'بتطوير ':'ببناء ')+serviceName(i)+' حتى نوصل لخدمة عدد أكبر من السكان.',
      'When I wrote this, our '+m.population+' residents had '+m.coverage+'% coverage from the '+serviceName(i)+'. I recommend '+(m.level?'upgrading':'building')+' it to serve more residents.'));
  } else paragraph(box,messageText(m.id));
  const speech=window.speechSynthesis;
  if(speech && window.SpeechSynthesisUtterance) {
    const words=box.querySelector('p').textContent;
    action(box,t('اسمع الرسالة','Listen to letter'),()=>{
      speech.cancel();
      const line=new SpeechSynthesisUtterance(words);
      line.lang=ar()?'ar':'en';
      speech.speak(line);
    });
  }
  function finish() {
    if(speech) speech.cancel();
    m.read=true; save(); refreshTown(true);
    $('townDialog').removeEventListener('close',finish);
  }
  $('townDialog').addEventListener('close',finish);
  if (m.id==='rent') action(box,t('إلى العقارات','Go to Properties'),()=>{$('townDialog').close();selectView(false)});
  if(i!==undefined) {
    action(box,t('عرض ','View ')+serviceName(i),()=>{
      $('townDialog').close(); selectView(true);
      const card=$('serviceBuy'+i).closest('article');
      card.tabIndex=-1; card.focus(); card.scrollIntoView({block:'center'});
    });
    if(financeAvailable(i)) action(box,t('شوف شروط القرض','View loan terms'),()=>{
      finish(); loanOffer(i);
    });
  }
  action(box,t('إغلاق','Close'),()=>$('townDialog').close());
}
function shortfall(i) {
  return Math.max(0,Math.ceil(services[i].prices[s.serviceLevels[i]]-s.money));
}
function financeAvailable(i) {
  return !s.town.loan?.balance && cityNeeds(townDay(s.time)).some(n=>n.i===i) && shortfall(i)>0;
}
function loanOffer(i) {
  tick();
  const level=s.serviceLevels[i];
  const box=civicDialog(t('تمويل ','Finance ')+serviceName(i));
  const amount=shortfall(i);
  paragraph(box,t('المبلغ الناقص حاليّاً ','Current shortfall ')+fmt(amount));
  paragraph(box,t('البنك بيموّل الفرق عند الموافقة. الدفعة الساعة ٨ صباحاً بعد رسوم التشغيل، بحد أقصى ربع دخل اليوم. إذا بقي دين بعد المهلة، بتنضاف الفائدة مرة واحدة على المتبقي.',
    'The bank finances the shortfall at acceptance. Payments run at 8 AM after upkeep, up to a quarter of daily rent. Interest applies once to the unpaid balance after the term.'));
  for(const [days,rate] of [[5,0.01],[10,0.02]]) {
    const cap=Math.min(Math.ceil(amount/days),Math.ceil(income()*dayLength/1000*0.25));
    action(box,t('أوافق · ','Accept · ')+days+t(' أيام · قسط حتى ',' days · payment up to ')+fmt(cap)+' · '+rate*100+'%',()=>{
      tick();
      if(s.serviceLevels[i]===level && financeAvailable(i) && shortfall(i)<=amount) {
        const principal=shortfall(i);
        s.money+=principal-services[i].prices[level];
        s.serviceLevels[i]++;
        s.town.loan={service:i,balance:principal,installment:Math.ceil(principal/days),rate,due:townDay(s.time)+days};
        save();buildingSound(level>0);
      }
      $('townDialog').close();render();
    });
  }
  action(box,t('لاحقاً','Later'),()=>$('townDialog').close());
}
let townRenderKey='';
function refreshTown(force=false) {
  const town=s.town;
  const offers=cityNeeds(townDay(s.time)).filter(n=>financeAvailable(n.i));
  const key=JSON.stringify([town,s.lang,s.serviceLevels,residents(),offers.map(n=>n.i)]);
  if (!force && key===townRenderKey) return;
  townRenderKey=key;
  $('title').textContent=town.name || (town.stage==='done'?t('مدينتي','My City'):t('عقاراتي','My Properties'));
  const quality=Math.max(0,Math.round((coverage(0)+coverage(1)+coverage(2))/3)-(town.incident && s.serviceLevels[0]<=(town.incidentLevel ?? 0)?5:0));
  $('quality').textContent=t('جودة الحياة','Quality of life')+' · '+quality+'%';
  $('qualityBar').value=quality;
  $('townLabel').textContent=t('المحافظ','Governor');
  const unread=town.messages.filter(m=>!m.read).length;
  $('unread').hidden=!unread; $('unread').textContent=unread;
  const body=$('townBody'); body.replaceChildren();
  $('hallTitle').textContent=t('دار المحافظة','Town Hall');
  const art=$('hallArt');
  if(art.dataset.built!==String(town.built)) {
    const hall=new Image(); hall.src='town-hall.webp';hall.alt='';
    art.replaceChildren(buildingSprite(hall,town.built));
    art.dataset.built=String(town.built);
  }
  if (!town.built) {
    action(body,t('بناء مجانا','Build for free'),()=>{
      town.built=true; addNotice(income()?'grow':'rent'); advanceTown(Date.now()); save(); render();
    }); return;
  }
  const heading=document.createElement('h3');
  heading.textContent=t('رسائل المحافظ','Governor’s messages');
  body.append(heading);
  for (const m of town.messages) {
    const names={rent:t('أول بيت إيجار','First rental house'),grow:t('مدخول المدينة','City income'),advice:t('خدمات المدينة','City services'),theft:t('بلاغ سرقة','Theft reported')};
    const title=m.service===undefined?names[m.id]:t('حاجة المدينة إلى ','City needs: ')+serviceName(m.service);
    const button=action(body,title,()=>openNotice(m));
    button.className='mail';
    button.prepend(portrait());
    if (!m.read) {
      const badge=document.createElement('span');
      badge.textContent=t('جديدة','New');
      badge.className='new-mail';
      button.append(' ',badge);
    }
  }
  for(const need of offers) action(body,t('شروط قرض ','Loan terms · ')+serviceName(need.i),()=>loanOffer(need.i));
  paragraph(body,t('مدخول العقارات بالثانية: ','Rental income per second: ')+fmt(income()));
  if(town.loan) paragraph(body,t('المتبقي من القرض: ','Loan balance: ')+fmt(town.loan.balance));
  if(town.receipts) {
    paragraph(body,t('تشغيل الخدمات الساعة ٨: ','8 AM service upkeep: ')+fmt(town.receipts.upkeep));
    paragraph(body,t('دفعة القرض الساعة ٨: ','8 AM loan payment: ')+fmt(town.receipts.payment));
    if(town.receipts.interest) paragraph(body,t('فائدة التأخير: ','Overdue interest: ')+fmt(town.receipts.interest));
  }
}

