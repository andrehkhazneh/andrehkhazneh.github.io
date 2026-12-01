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
    theft: ['وصل بلاغ عن سرقة محل بالحي. انخفضت جودة الحياة. بناء مخفر بيحسّن الأمن، وإذا الرصيد ما بكفي فيك تموّل الفرق من دار المحافظة.', 'A neighborhood shop reported a theft. Quality of life fell. Build a police station to restore safety. Town Hall can finance the shortfall.']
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
function advanceTown(end) {
  const town = s.town;
  if (!town.built || !income()) return;
  town.incomeDay ??= townDay(end);
  addNotice('grow');
  const age = townDay(end) - town.incomeDay;
  if (age >= 1) addNotice('advice');
  if (age >= 3 && !s.serviceLevels[0] && !town.incident) {
    town.incident = true;
    addNotice('theft');
  }
}
function civicDialog(title) {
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
function openNotice(m) {
  const box=civicDialog(t('رسالة من نبيل منصور','Message from Nabil Mansour'));
  paragraph(box,messageText(m.id));
  $('townDialog').onclose=()=>{m.read=true; $('townDialog').onclose=null; save(); refreshTown(true)};
  if(m.id==='rent') action(box,t('إلى العقارات','Go to Properties'),()=>{$('townDialog').close(); selectView(false)});
  action(box,t('إغلاق','Close'),()=>$('townDialog').close());
}
function deficit() {return Math.max(0,Math.ceil(services[0].prices[0]-s.money))}
function loanOffer() {
  tick();
  const box=civicDialog(t('تمويل بناء المخفر','Finance the police station'));
  paragraph(box,t('المبلغ الناقص حاليا: ','Current shortfall: ')+fmt(deficit()));
  paragraph(box,t('البنك بيموّل الفرق وقت الموافقة وبيتبنى المخفر فورا. القسط تلقائي الساعة ٨ صباحا بعد تشغيل الخدمات، وبحد أقصى ربع دخل اليوم. الفائدة مرة واحدة على الباقي بعد انتهاء المهلة.','The bank finances the shortfall at acceptance and builds the station immediately. Payments come from available funds at 8 AM after upkeep, capped at a quarter of daily income. Interest applies once to the unpaid balance after the term.'));
  for (const [days,rate] of [[5,0.01],[10,0.02]]) {
    action(box,days+t(' أيام · قسط حتى ',' days · payment up to ')+fmt(Math.ceil(deficit()/days))+' · '+rate*100+'%',()=>{
      tick();
      if (!s.serviceLevels[0] && !s.town.loan?.balance) {
        const amount=deficit();
        s.money+=amount-services[0].prices[0];
        s.serviceLevels[0]=1;
        if(amount) s.town.loan={balance:amount,installment:Math.ceil(amount/days),rate,due:townDay(s.time)+days};
        save(); buildingSound(false);
      }
      $('townDialog').close(); render();
    });
  }
  action(box,t('لاحقا','Later'),()=>$('townDialog').close());
}
let townRenderKey='';
function refreshTown(force=false) {
  const town=s.town;
  const showOffer=town.incident && !s.serviceLevels[0] && deficit()>0;
  const key=JSON.stringify([town,s.lang,s.serviceLevels,residents(),showOffer]);
  if (!force && key===townRenderKey) return;
  townRenderKey=key;
  $('title').textContent=town.name || (town.stage==='done'?t('مدينتي','My City'):t('عقاراتي','My Properties'));
  const quality=Math.max(0,Math.round((coverage(0)+coverage(1)+coverage(2))/3)-(town.incident&&!s.serviceLevels[0]?5:0));
  $('quality').textContent=t('جودة الحياة','Quality of life')+' · '+quality+'%';
  $('qualityBar').value=quality;
  $('townLabel').textContent=t('المحافظ','Governor');
  const unread=town.messages.filter(m=>!m.read).length;
  $('unread').hidden=!unread; $('unread').textContent=unread;
  const body=$('townBody'); body.replaceChildren();
  $('hallTitle').textContent=t('دار المحافظة','Town Hall');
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
    const button=action(body,names[m.id],()=>openNotice(m));
    if (!m.read) {
      const badge=document.createElement('span');
      badge.textContent=t('جديدة','New');
      badge.style.cssText='display:inline-block;margin-inline-start:.5em;background:#a52732;color:white;padding:.15em .55em;border-radius:1em;font-weight:bold';
      button.append(' ',badge);
    }
  }
  if(showOffer) action(body,t('عرض قرض للمخفر','View station loan'),loanOffer);
  paragraph(body,t('مدخول العقارات بالثانية: ','Rental income per second: ')+fmt(income()));
  if(town.loan) paragraph(body,t('المتبقي من القرض: ','Loan balance: ')+fmt(town.loan.balance));
  if(town.receipts) {
    paragraph(body,t('تشغيل الخدمات الساعة ٨: ','8 AM service upkeep: ')+fmt(town.receipts.upkeep));
    paragraph(body,t('دفعة القرض الساعة ٨: ','8 AM loan payment: ')+fmt(town.receipts.payment));
    if(town.receipts.interest) paragraph(body,t('فائدة التأخير: ','Overdue interest: ')+fmt(town.receipts.interest));
  }
}
