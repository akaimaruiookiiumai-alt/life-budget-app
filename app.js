
(()=>{'use strict';const KEY='life-budget-v1',VERSION='1.1.0',money=n=>'¥'+Number(n||0).toLocaleString('ja-JP'),today=()=>new Date().toLocaleDateString('sv-SE'),$=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));let db={schema:1,budget:3000,records:[]};
let baseline=null,storageReadFailed=false;
try {
  const raw=baseline=localStorage.getItem(KEY);
  if(raw!==null){
    const saved=JSON.parse(raw);
    if(saved?.schema!==1||!Array.isArray(saved.records)||!saved.records.every(r=>
      r&&typeof r.date==='string'&&['income','expense'].includes(r.kind)&&Number.isSafeInteger(r.amount)&&r.amount>0
    )) throw new Error('家計簿データの形式が無効です');
    db={...db,...saved};
  }
} catch {
  storageReadFailed=true;
  $('storageWarning').classList.remove('hidden');
  for(const control of document.querySelectorAll('#entryForm button, #saveBudget, #mealImport, #importData, #exportData, #addSavedStore, #salaryForm button, #salaryApplyPaste, #salaryCopyTemplate')){
    control.disabled=true;
  }
}
function persist(){
  if(storageReadFailed)return;
  commit(db);
  render();
}

const DEFAULT_STORES=['セブン‐イレブン砂川東1条店','ホクレンショップ新すながわ店','コープさっぽろ すながわ店','スーパーアークス砂川'];
const storeKey=n=>String(n??'').normalize('NFKC').replace(/[\u2010\u2011\u2013\u2212\uFF0D]/g,'-').replace(/\s+/g,'').trim();
const paymentLabel=n=>String(n??'').replace(/^au\s*pay$/i,'au PAY');
function savedStores(){return Array.isArray(db.savedStores)?db.savedStores.filter(n=>typeof n==='string'&&n.trim()&&n!=='__manual__'):DEFAULT_STORES.slice()}
function syncManualStore(){const manual=$('storeSelect').value==='__manual__';$('manualStoreField').hidden=!manual;$('store').disabled=!manual;$('rememberStore').disabled=!manual;if(!manual)$('rememberStore').checked=false}
function selectedStore(){return ($('storeSelect').value==='__manual__'?$('store').value:$('storeSelect').value).trim()}
function setStore(name){const match=savedStores().find(n=>storeKey(n)===storeKey(name));$('storeSelect').value=match||'__manual__';$('store').value=match?'':name;$('rememberStore').checked=false;syncManualStore()}
function renderStores(){
 const select=$('storeSelect'),previous=select.value,names=savedStores();
 select.replaceChildren(new Option('選択してください（任意）',''),...names.map(n=>new Option(n,n)),new Option('その他（手入力）','__manual__'));
 select.value=previous==='__manual__'||names.includes(previous)?previous:'';syncManualStore();
 const list=$('savedStoreList');list.replaceChildren();
 names.forEach((name,i)=>{const row=document.createElement('div');row.className='record';const input=document.createElement('input');input.value=name;input.setAttribute('aria-label','登録店舗名');input.disabled=storageReadFailed;const controls=document.createElement('div');controls.style.flexShrink='0';
 const edit=document.createElement('button');edit.textContent='名称変更';edit.disabled=storageReadFailed;edit.onclick=()=>{if(storageReadFailed)return;const value=input.value.trim(),current=savedStores();if(!value||value==='__manual__'||current.some((n,j)=>j!==i&&storeKey(n)===storeKey(value)))return alert('空欄・重複する店舗名は登録できません。');current[i]=value;db.savedStores=current;persist()};
 const del=document.createElement('button');del.textContent='削除';del.className='danger';del.disabled=storageReadFailed;del.onclick=()=>{if(storageReadFailed||!confirm('店舗候補だけを削除しますか？ 過去の記録は残ります。'))return;db.savedStores=savedStores().filter((_,j)=>j!==i);persist()};controls.append(edit);row.append(input,controls);list.append(row)});
}
$('storeSelect').onchange=()=>{$('rememberStore').checked=false;syncManualStore()};
$('addSavedStore').onclick=()=>{if(storageReadFailed)return;const input=$('newSavedStore'),name=input.value.trim();if(!name||name==='__manual__'||savedStores().some(n=>storeKey(n)===storeKey(name)))return alert('空欄・重複する店舗名は登録できません。');db.savedStores=[...savedStores(),name];persist();input.value=''};

function show(tab){['dashboard','entry','receipt','history','salary','settings'].forEach(t=>$(t).classList.toggle('hidden',t!==tab));document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));render()}document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>show(b.dataset.tab));$('date').value=today();$('budget').value=db.budget;
function syncCustomPayment(){
  const isOther=$('payment').value==='その他';
  $('customPaymentField').hidden=!isOther;
  $('customPayment').disabled=!isOther;
}
$('payment').onchange=syncCustomPayment;
syncCustomPayment();

$('entryForm').onsubmit=e=>{e.preventDefault();if(storageReadFailed)return;const amount=Number($('amount').value),date=$('date').value,kind=$('kind').value,store=selectedStore(),time=$('time').value;if(!date||!Number.isSafeInteger(amount)||amount<=0){alert('日付と正しい金額を入力してください');return}const manual=$('customCategory').value.trim()||$('category').value;if(!label(manual)||manual.length>80)return alert('カテゴリを確認してください');const selectedPayment=$('payment').value;
const payment=selectedPayment==='その他'?$('customPayment').value.trim()||selectedPayment:selectedPayment;
if(db.records.some(x=>duplicate(x,{date,time,store,amount,kind}))){return alert("重複のため保留しました")}if(store&&store!=='__manual__'&&$('storeSelect').value==='__manual__'&&$('rememberStore').checked&&!savedStores().some(n=>storeKey(n)===storeKey(store)))db.savedStores=[...savedStores(),store];db.records.push({id:crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random(),date,time,kind,amount,category:manualCategory(payment),store,payment,items:$('items').value.trim(),memo:$('memo').value.trim()});persist();$('entryStatus').textContent='記録を保存しました。';$('entryForm').reset();$('storeSelect').value='';syncManualStore();syncCustomPayment();$('date').value=today()};


const period = {unit: 'month', date: today()};
const periodViews = ['dashboard', 'history'];
const missingRecords = '<p class="muted">この期間の記録はありません。</p>';
const dateKey = date => date.toISOString().slice(0, 10);
function selectedRange() {
  const [year, month] = period.date.split('-');
  switch (period.unit) {
    case 'year':
      return {prefix: year, label: Number(year) + '年'};
    case 'month':
      return {prefix: year + '-' + month, label: Number(year) + '年' + Number(month) + '月'};
    case 'day':
      return {prefix: period.date, label: period.date.replaceAll('-', '/')};
    case 'week': {
      const monday = new Date(period.date + 'T00:00:00Z');
      monday.setUTCDate(monday.getUTCDate() - (monday.getUTCDay() + 6) % 7);
      const sunday = new Date(monday);
      sunday.setUTCDate(sunday.getUTCDate() + 6);
      const first = dateKey(monday);
      const last = sunday.getUTCFullYear() > 9999 ? '9999-12-31' : dateKey(sunday);
      return {first, last, label: first.replaceAll('-', '/') + '〜' + last.replaceAll('-', '/') + '（月曜始まり）'};
    }
  }
}
for (const view of periodViews) {
  $(view+'Period').onchange = event => {
    period.unit = event.target.value;
    render();
  };
  $(view+'Year').onchange = event => {
    const input = event.target;
    if (input.value && input.validity.valid) {
      period.date = String(input.valueAsNumber).padStart(4, '0') + '-01-01';
    }
    render();
  };
  $(view+'Month').onchange = event => {
    const month = event.target.value;
    if (/^(?!0000)\d{4}-(0[1-9]|1[0-2])$/.test(month)) period.date = month + '-01';
    render();
  };
  $(view+'Date').onchange = event => {
    if (event.target.value && event.target.validity.valid) period.date = event.target.value;
    render();
  };
}
function render() { choices();
  renderStores();
  renderSalary();
  const range = selectedRange();
  for (const view of periodViews) {
    $(view+'Period').value = period.unit;
    $(view+'YearField').hidden = period.unit !== 'year';
    $(view+'MonthField').hidden = period.unit !== 'month';
    $(view+'DateField').hidden = period.unit !== 'week' && period.unit !== 'day';
    $(view+'Year').value = Number(period.date.slice(0, 4));
    $(view+'Month').value = period.date.slice(0, 7);
    $(view+'Date').value = period.date;
    $(view+'DateLabel').textContent = period.unit === 'week' ? '表示する週の中の日付' : '表示する日';
    $(view+'Range').textContent = range.label;
  }

  const records = db.records.filter(record => {
    const day = record.date.slice(0, 10);
    return range.prefix ? day.startsWith(range.prefix) : day >= range.first && day <= range.last;
  });
  let income = 0;
  let expense = 0;
  const categories = new Map();
  for (const record of records) {
    if (record.kind === 'income') {
      income += record.amount;
    } else {
      expense += record.amount;
      splitExpense(record,categories);
    }
  }
  $('incomeTotal').textContent = money(income);
  $('expenseTotal').textContent = money(expense);
  $('balanceTotal').textContent = money(income-expense);
  const showBudget = period.unit === 'month';
  $('budgetLeftCard').hidden = $('monthlyBudget').hidden = !showBudget;
  if (showBudget) {
    $('budgetLeft').textContent = money(db.budget-expense);
    $('budgetBar').style.width = Math.min(100, db.budget ? expense/db.budget*100 : 0) + '%';
    $('budgetDescription').textContent = '月間予算 ' + money(db.budget) + '／支出 ' + money(expense) + (expense > db.budget ? '（予算超過）' : '');
  }
  $('categorySummary').innerHTML = [...categories].sort((a,b) => b[1]-a[1]).map(([name,total]) =>
    '<div class="record"><span>' + esc(name) + '</span><b>' + money(total) + '</b></div>'
  ).join('') || '<p class="muted">この期間の支出はまだありません。</p>';
  summary(records,categories,expense);records.sort((a,b) => (b.date+' '+b.time).localeCompare(a.date+' '+a.time));
  $('recentRecords').innerHTML = records.slice(0,5).map(r=>recordHTML(r)).join('') || missingRecords;
  historyView(records)
  viewPhotos();
}
$('saveBudget').onclick=()=>{if(storageReadFailed)return;const n=Number($('budget').value);if(!Number.isSafeInteger(n)||n<0)return alert('正しい予算を入力してください');db.budget=n;persist();alert('予算を保存しました')};


$('mealImport').onchange=async e=>{if(storageReadFailed)return;const f=e.target.files[0];if(!f)return;const status=$('mealImportStatus');try{const data=JSON.parse(await f.text());if(data.schemaVersion!==1||!Array.isArray(data.purchases))throw Error('献立アプリのバックアップ形式ではありません');const candidates=data.purchases.map(p=>{const amount=Number(p.amount),date=String(p.date||''),time=String(p.time||''),store=String(p.store||'').trim();if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isSafeInteger(amount)||amount<=0)return null;const items=Array.isArray(p.details)&&p.details.length?p.details.map(d=>String(d.name||'商品')+(d.qty?' ×'+d.qty+(d.unit||''):'')+(d.priceExTax!=null?'（税抜'+d.priceExTax+'円）':'')).join('\n'):Array.isArray(p.items)?p.items.join('\n'):String(p.items||'');return{id:'meal-'+String(p.id||p.receiptId||date+'-'+time+'-'+store+'-'+amount),date,time,kind:'expense',amount,category:p.category==='食料品'?'食費':String(p.category||'食費'),store,payment:paymentLabel(p.payment||'その他'),items,memo:'献立アプリから取り込み'+(p.memo?'｜'+p.memo:'')};}).filter(Boolean);const key=x=>[x.date,x.time,storeKey(x.store),x.amount,x.kind].join('|');const known=new Set(db.records.map(key));const incoming=[];for(const p of candidates){const k=key(p);if(!known.has(k)){known.add(k);incoming.push(p)}}if(!incoming.length){status.textContent='新しい購入履歴はありません（重複分は取り込みませんでした）。';return}const total=incoming.reduce((n,p)=>n+p.amount,0);if(!confirm(incoming.length+'件、合計'+money(total)+'の購入履歴を家計簿に追加しますか？既存の記録は残します。'))return;db.records.push(...incoming);persist();status.textContent=incoming.length+'件、合計'+money(total)+'を取り込みました。重複する購入は除外しました。';}catch(err){status.textContent='取り込みに失敗しました：'+err.message}finally{e.target.value=''}};

const SALARY_FIELDS={attendance:[['出勤','日'],['休出','日'],['欠勤','日'],['出勤時間','時間'],['時間外','時間'],['深夜残業','時間'],['休日出勤','時間'],['休日深夜残業','時間']],pay:[['基本給','円'],['時間外手当','円'],['家族手当','円'],['住宅手当','円'],['時間外','円'],['休日出勤','円'],['深夜','円']],deductions:[['健康保険','円'],['子育て支援金','円'],['厚生年金','円'],['雇用保険','円'],['所得税','円'],['住民税','円']]};
const salaryGroups={attendance:'勤怠',pay:'支給',deductions:'控除'};
const salaryPrintedKeys=['Gross','Insurance','Deduct','Net'];
let salaryEditId=null,salaryPhotoData='',salaryPhotoBusy=false,salaryPhotoSeq=0;
const salarySlips=()=>Array.isArray(db.salarySlips)?db.salarySlips:[];
const salaryNum=(v,integer=true)=>{if(v===null||v===undefined||String(v).trim()==='')return 0;const n=Number(String(v).normalize('NFKC').replace(/,/g,''));if(!Number.isFinite(n)||n<0||n>1e10||(integer&&!Number.isSafeInteger(n)))throw Error('数値を確認してください');return n};
function salaryNormalizeGroup(g,input={}){return Object.fromEntries(SALARY_FIELDS[g].map(([k])=>[k,salaryNum(input[k],g!=='attendance')]))}
function salaryExtra(input,g){const result=[];const reserved=new Set(SALARY_FIELDS[g].map(x=>x[0]).concat(['総支給額','社会保険合計','控除合計額','差引支給額']));for(const item of input){if(!item||typeof item.name!=='string'||!item.name.trim()||reserved.has(item.name.trim()))throw Error('追加項目の名称が空欄または重複しています');const name=item.name.trim();reserved.add(name);result.push({name,amount:salaryNum(item.amount)})}return result}
function salaryParseExtra(value,g){return salaryExtra(value.split(/\r?\n/).filter(x=>x.trim()).map(line=>{const p=line.split(/[,，]/);if(p.length!==2||!p[1].trim())throw Error('追加項目は「項目名,金額」で入力してください');return {name:p[0].trim(),amount:p[1].trim()}}),g)}
function salaryCalc(s){const sum=o=>Object.values(o).reduce((a,b)=>a+b,0);const insurance=['健康保険','子育て支援金','厚生年金','雇用保険'].reduce((a,k)=>a+s.deductions[k],0);const gross=sum(s.pay)+s.extraPay.reduce((a,b)=>a+b.amount,0);const deduct=sum(s.deductions)+s.extraDeduct.reduce((a,b)=>a+b.amount,0);return {gross,insurance,deduct,net:gross-deduct}}
function validSalarySlip(s){try{if(!s||typeof s.id!=='string'||!/^\d{4}-(0[1-9]|1[0-2])$/.test(s.month)||!['給与','賞与'].includes(s.kind)||typeof s.company!=='string'||!s.company.trim()||!s.attendance||!s.pay||!s.deductions||!Array.isArray(s.extraPay)||!Array.isArray(s.extraDeduct)||typeof s.photo!=='string'||(s.photo&&!/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s.photo)))return false;for(const g of Object.keys(SALARY_FIELDS))for(const [k] of SALARY_FIELDS[g])if(typeof s[g][k]!=='number'||salaryNum(s[g][k],g!=='attendance')!==s[g][k])return false;salaryExtra(s.extraPay,'pay');salaryExtra(s.extraDeduct,'deductions');return true}catch{return false}}
function salaryFieldId(g,i){return 'salary_'+g+'_'+i}
$('salaryFields').innerHTML=Object.entries(SALARY_FIELDS).map(([g,fields])=>'<h3>'+salaryGroups[g]+'</h3><div class="grid">'+fields.map(([k,u],i)=>'<div class="field"><label for="'+salaryFieldId(g,i)+'">'+esc(k)+'（'+u+'）</label><input id="'+salaryFieldId(g,i)+'" type="number" min="0" step="'+(g==='attendance'?'any':'1')+'" inputmode="'+(g==='attendance'?'decimal':'numeric')+'" placeholder="0"></div>').join('')+'</div>').join('');
function readSalaryForm(){const s={month:$('salaryMonth').value,kind:$('salaryKind').value,company:$('salaryCompany').value.trim(),payDate:$('salaryPayDate').value,memo:$('salaryMemo').value.trim(),photo:salaryPhotoData,extraPay:salaryParseExtra($('salaryExtraPay').value,'pay'),extraDeduct:salaryParseExtra($('salaryExtraDeduct').value,'deductions'),printed:{}};for(const g of Object.keys(SALARY_FIELDS))s[g]=Object.fromEntries(SALARY_FIELDS[g].map(([k],i)=>[k,salaryNum($(salaryFieldId(g,i)).value,g!=='attendance')]));for(const k of salaryPrintedKeys){const raw=$('salaryPrinted'+k).value;if(raw!==''){const n=Number(raw);if(!Number.isSafeInteger(n)||Math.abs(n)>1e10||(k!=='Net'&&n<0))throw Error('原本の合計額を確認してください');s.printed[k.toLowerCase()]=n}}return s}
function salaryMismatch(s,t){return Object.keys(s.printed||{}).filter(k=>s.printed[k]!==t[k])}
function refreshSalaryTotals(){try{const s=readSalaryForm(),t=salaryCalc(s);$('salaryTotals').innerHTML=[['総支給額',t.gross],['社会保険合計',t.insurance],['控除合計額',t.deduct],['差引支給額',t.net]].map(([k,v])=>'<div class="stat">'+k+'<strong>'+money(v)+'</strong></div>').join('');const mismatches=salaryMismatch(s,t);$('salaryCheck').textContent=mismatches.length?'原本と計算結果が一致しません。入力値を確認してください。':Object.keys(s.printed).length?'入力した原本合計と一致しています。':''}catch(e){$('salaryCheck').textContent=e.message}}
function refreshSalaryPhoto(){const el=$('salaryPhotoPreview');el.replaceChildren();if(salaryPhotoData){const img=document.createElement('img');img.src=salaryPhotoData;img.alt='給与明細の原本写真';img.style.cssText='max-width:100%;max-height:380px;object-fit:contain';el.append(img)}}
function fillSalaryForm(s,editing=false){salaryEditId=editing?s.id:null;salaryPhotoSeq++;salaryPhotoBusy=false;$('salarySave').disabled=storageReadFailed;$('salaryPhoto').value='';$('salaryMonth').value=s.month||today().slice(0,7);$('salaryKind').value=s.kind||'給与';$('salaryCompany').value=s.company||'';$('salaryPayDate').value=s.payDate||'';$('salaryMemo').value=s.memo||'';salaryPhotoData=s.photo||'';for(const g of Object.keys(SALARY_FIELDS))SALARY_FIELDS[g].forEach(([k],i)=>{$(salaryFieldId(g,i)).value=s[g]?.[k]??0});$('salaryExtraPay').value=(s.extraPay||[]).map(x=>x.name+','+x.amount).join('\n');$('salaryExtraDeduct').value=(s.extraDeduct||[]).map(x=>x.name+','+x.amount).join('\n');for(const k of salaryPrintedKeys)$('salaryPrinted'+k).value=s.printed?.[k.toLowerCase()]??'';$('salarySave').textContent=editing?'修正を保存':'給与明細を保存';refreshSalaryPhoto();refreshSalaryTotals()}
function salaryCommit(next){if(storageReadFailed)throw Error('保存データを読み込めないため変更できません');commit(next);render()}
$('salaryForm').oninput=refreshSalaryTotals;
$('salaryPhoto').onchange=async()=>{if(storageReadFailed)return;const f=$('salaryPhoto').files[0];if(!f)return;const seq=++salaryPhotoSeq;salaryPhotoBusy=true;$('salarySave').disabled=true;let url='';try{if(f.size>25*1024*1024)throw Error('写真は25MB以下にしてください');url=URL.createObjectURL(f);const im=new Image();await new Promise((resolve,reject)=>{im.onload=resolve;im.onerror=()=>reject(Error('写真を読み込めません。JPEGまたはPNGで選択してください'));im.src=url});const scale=Math.min(1,2000/Math.max(im.naturalWidth,im.naturalHeight));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(im.naturalWidth*scale));canvas.height=Math.max(1,Math.round(im.naturalHeight*scale));const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(im,0,0,canvas.width,canvas.height);const data=canvas.toDataURL('image/jpeg',0.78);if(seq!==salaryPhotoSeq)return;if(data.length>1100000)throw Error('写真の容量が大きすぎます。トリミングして再選択してください');salaryPhotoData=data;refreshSalaryPhoto();$('salaryStatus').textContent='写真を入力欄にセットしました。保存前に確認してください。'}catch(e){if(seq===salaryPhotoSeq)$('salaryStatus').textContent=e.message}finally{if(url)URL.revokeObjectURL(url);if(seq===salaryPhotoSeq){salaryPhotoBusy=false;$('salarySave').disabled=storageReadFailed;$('salaryPhoto').value=''}}};
$('salaryRemovePhoto').onclick=()=>{if(storageReadFailed)return;salaryPhotoSeq++;salaryPhotoBusy=false;salaryPhotoData='';$('salaryPhoto').value='';$('salarySave').disabled=false;refreshSalaryPhoto()};
$('salaryCancel').onclick=()=>{if(storageReadFailed)return;fillSalaryForm({});$('salaryStatus').textContent='新規入力に戻りました。'};
$('salaryForm').onsubmit=e=>{e.preventDefault();if(storageReadFailed||salaryPhotoBusy)return;try{const s=readSalaryForm();if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(s.month)||!s.company)throw Error('対象年月と勤務先を入力してください');if(salaryMismatch(s,salaryCalc(s)).length)throw Error('原本と計算結果が一致しません。確認してください');if(salarySlips().some(x=>x.id!==salaryEditId&&x.month===s.month&&x.kind===s.kind&&storeKey(x.company)===storeKey(s.company)))throw Error('同じ年月・勤務先・区分の明細があります。既存の明細を編集してください');s.id=salaryEditId||(crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random());if(!validSalarySlip(s))throw Error('明細の形式を確認してください');const list=salarySlips().filter(x=>x.id!==s.id);salaryCommit({...db,salarySlips:[...list,s]});$('salaryYear').value=s.month.slice(0,4);renderSalary();fillSalaryForm(s,true);$('salaryStatus').textContent='給与明細を保存しました。家計簿の収入には加算していません。'}catch(err){$('salaryStatus').textContent='保存できませんでした：'+err.message}};
$('salaryApplyPaste').onclick=()=>{if(storageReadFailed)return;try{const x=JSON.parse($('salaryPaste').value);if(!x||!x.month||!x.company||!['給与','賞与'].includes(x.kind||'給与'))throw Error('年月・勤務先・区分を確認してください');const s={month:x.month,company:String(x.company),kind:x.kind||'給与',payDate:x.payDate||'',memo:x.memo||'',photo:salaryPhotoData,extraPay:salaryExtra(x.extraPay||[],'pay'),extraDeduct:salaryExtra(x.extraDeduct||[],'deductions'),printed:x.printed||{}};for(const g of Object.keys(SALARY_FIELDS))s[g]=salaryNormalizeGroup(g,x[g]);const edit=salaryEditId;fillSalaryForm({...s,id:edit},!!edit);$('salaryStatus').textContent='入力欄に反映しました。原本と照合して保存してください。'}catch(e){$('salaryStatus').textContent='入力できません：'+e.message}};
$('salaryCopyTemplate').onclick=async()=>{const x={month:today().slice(0,7),kind:'給与',company:'',payDate:'',attendance:salaryNormalizeGroup('attendance'),pay:salaryNormalizeGroup('pay'),deductions:salaryNormalizeGroup('deductions'),extraPay:[],extraDeduct:[],printed:{},memo:''};$('salaryPaste').value=JSON.stringify(x,null,2);try{await navigator.clipboard.writeText($('salaryPaste').value);$('salaryStatus').textContent='ひな形をコピーしました。'}catch{$('salaryStatus').textContent='ひな形を入力欄に表示しました。手動でコピーしてください。'}};
function salaryLink(s){if(storageReadFailed)return;const t=salaryCalc(s);if(t.net<=0)return alert('手取りが0円以下のため収入登録できません');const date=s.payDate;if(!date||!/^\d{4}-\d{2}-\d{2}$/.test(date))return alert('先に明細を編集し、実際の支給日を登録してください');if(db.records.some(r=>r.salarySlipId===s.id||(r.kind==='income'&&r.category==='給与'&&r.date===date&&r.amount===t.net)))return alert('同じ給与収入が登録済みです。重複登録を防止しました。');if(!confirm(KurashiDate.format(date)+'の'+s.kind+'手取り '+money(t.net)+'を家計簿の収入に追加しますか？'))return;try{salaryCommit({...db,records:[...db.records,{id:crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random(),salarySlipId:s.id,date,time:'',kind:'income',amount:t.net,category:'給与',store:s.company,payment:'未確認',items:s.month+' '+s.kind,memo:'給与明細から任意連携'}]});alert('収入に追加しました。明細の修正は収入に自動反映されません。')}catch(e){alert('保存できません：'+e.message)}}
function renderSalary(){const year=$('salaryYear').value||today().slice(0,4);const all=salarySlips().filter(validSalarySlip).sort((a,b)=>b.month.localeCompare(a.month));const list=all.filter(x=>x.month.startsWith(year+'-'));const totals=list.reduce((a,s)=>{const t=salaryCalc(s);for(const k of ['gross','insurance','deduct','net'])a[k]+=t[k];a.tax+=s.deductions['所得税']+s.deductions['住民税'];a.overtime+=s.pay['時間外手当']+s.pay['時間外'];return a},{gross:0,insurance:0,deduct:0,net:0,tax:0,overtime:0});$('salaryAnnual').innerHTML=[['総支給額',totals.gross],['手取り',totals.net],['控除合計',totals.deduct],['社会保険',totals.insurance],['所得税・住民税',totals.tax],['時間外手当等',totals.overtime]].map(([k,v])=>'<div class="stat">'+k+'<strong>'+money(v)+'</strong></div>').join('');const months=Array.from({length:12},(_,i)=>{const m=year+'-'+String(i+1).padStart(2,'0'),ss=list.filter(s=>s.month===m);return {m,net:ss.reduce((a,s)=>a+salaryCalc(s).net,0),overtime:ss.reduce((a,s)=>a+s.pay['時間外手当']+s.pay['時間外'],0),has:ss.length>0}});const max=Math.max(1,...months.map(m=>Math.max(m.net,m.overtime)));$('salaryTrend').innerHTML='<p class="note">月別推移（緑：手取り、青：時間外手当等）</p>'+months.filter(m=>m.has).map(m=>'<div style="margin:12px 0"><b>'+esc(m.m)+'</b><div class="note">手取り '+money(m.net)+'</div><div class="bar"><span style="width:'+Math.max(0,m.net/max*100)+'%"></span></div><div class="note">時間外手当等 '+money(m.overtime)+'</div><div class="bar"><span style="background:#5276a6;width:'+Math.max(0,m.overtime/max*100)+'%"></span></div></div>').join('');const el=$('salaryList');el.replaceChildren();for(const s of list){const t=salaryCalc(s),prev=all.find(x=>x.month<s.month&&x.kind===s.kind&&storeKey(x.company)===storeKey(s.company)),row=document.createElement('div');row.className='card';const head=document.createElement('h3');head.textContent=s.month+' '+s.kind+'｜'+s.company;row.append(head);if(s.payDate){const pay=document.createElement("p");pay.textContent="支給日 "+s.payDate;row.append(pay)}const summary=document.createElement('p');summary.textContent='手取り '+money(t.net)+' ／ 総支給 '+money(t.gross)+' ／ 控除 '+money(t.deduct)+(prev?' ／ 前回比 '+(t.net-salaryCalc(prev).net>=0?'+':'')+(t.net-salaryCalc(prev).net).toLocaleString()+'円':'');row.append(summary);const detail=document.createElement('details');const toggle=document.createElement('summary');toggle.textContent='明細・写真を表示';detail.append(toggle);for(const g of Object.keys(SALARY_FIELDS)){const h=document.createElement('h3');h.textContent=salaryGroups[g];detail.append(h);for(const [k,u] of SALARY_FIELDS[g]){const p=document.createElement('p');p.className='note';p.textContent=k+'：'+s[g][k].toLocaleString()+u;detail.append(p);if(g==='deductions'&&k==='雇用保険'){const p2=document.createElement('p');p2.textContent='社会保険合計：'+money(t.insurance);detail.append(p2)}}}for(const [label,extra] of [['追加支給',s.extraPay],['追加控除',s.extraDeduct]])for(const x of extra){const p=document.createElement('p');p.textContent=label+' '+x.name+'：'+money(x.amount);detail.append(p)}if(s.memo){const p=document.createElement('p');p.textContent=s.memo;detail.append(p)}if(s.photo){const im=document.createElement('img');im.loading='lazy';im.src=s.photo;im.alt='給与明細写真';im.style.maxWidth='100%';detail.append(im)}row.append(detail);const actions=document.createElement('div');actions.className='actions';for(const [label,fn] of [['編集',()=>{fillSalaryForm(s,true);$('salaryForm').scrollIntoView({block:'start'})}],['手取りを収入へ登録',()=>salaryLink(s)],['削除',()=>{if(storageReadFailed||!confirm('この給与明細だけ削除しますか？ 家計簿の収入は削除しません。'))return;try{salaryCommit({...db,salarySlips:salarySlips().filter(x=>x.id!==s.id)});if(salaryEditId===s.id)fillSalaryForm({})}catch(e){alert(e.message)}}]]){const b=document.createElement('button');if(label==='削除')continue;b.textContent=label;b.disabled=storageReadFailed;b.onclick=fn;actions.append(b)}row.append(actions);el.append(row)}if(!list.length){const p=document.createElement('p');p.className='note';p.textContent='この年の給与明細はありません。';el.append(p)}}
$('salaryYear').value=today().slice(0,4);$('salaryYear').onchange=renderSalary;fillSalaryForm({});

$('checkUpdate').onclick=async()=>{const status=$('updateStatus');status.textContent='確認中…';try{const url=new URL('./index.html',location.href);url.searchParams.set('update',Date.now());const r=await fetch(url,{cache:'no-store'});if(!r.ok)throw Error('通信エラー');const t=await r.text(),v=t.match(/生活管理システム 第2号アプリ \| v(\d+\.\d+(?:\.\d+)?)/);if(!v)throw Error('バージョンを確認できません');if(v[1]===VERSION)status.textContent='最新版です（v'+VERSION+'）';else{status.textContent='v'+v[1]+'に更新します';location.replace(url.toString())}}catch(e){status.textContent='更新確認に失敗：'+e.message}};
const need=(ok,msg)=>{if(!ok)throw Error(msg)}
const yen=n=>Number.isSafeInteger(n)&&n>=0
const keys=['savedStores','savedPayments','savedCategories']
const validDate=v=>/^\d{4}-\d\d-\d\d$/.test(v)&&new Date(v).toISOString().slice(0,10)===v
const label=v=>typeof v==='string'&&v.trim()&&!/^(?:不明|未読|推測|要確認|null|[?？]+)$/.test(v.trim())
function verify(p){
 need(validDate(p.date)&&/^([01]\d|2[0-3]):[0-5]\d$/.test(p.time)&&label(p.store)&&label(p.payment),'購入日時・店舗・支払い方法を確認してください')
 need(['内税','外税'].includes(p.mode)&&[p.tax,p.discount,p.amount].every(yen)&&p.amount>0&&p.tax<=p.amount,'税区分・税額・値引き・合計を確認してください')
 need(Array.isArray(p.lines)&&p.lines.length,'商品がありません')
 if(p.t8!=null||p.t10!=null)need(yen(p.t8)&&yen(p.t10)&&p.t8+p.t10===p.tax,'税率別の税額を両方入力し、税額合計を照合してください')
 let sum=0
 p.lines.forEach((l,i)=>{
  const milli=Math.round(l.qty*1000)
  need(label(l.name)&&label(l.category)&&[l.price,l.discount,l.amount].every(yen)&&milli>0&&milli/1000===l.qty&&yen(milli*l.price)&&milli*l.price===(l.amount+l.discount)*1000,(i+1)+'行目の未読欄または金額を確認してください。数量は小数3桁まで、円未満の端数は保留します')
  sum+=l.amount
 })
 const expected=sum-p.discount+(p.mode==='外税'?p.tax:0)
 need(yen(sum)&&sum>p.discount&&expected===p.amount,'明細からの合計 '+money(expected)+' と記載合計が一致しません')
}
function validate(x){categoryCheck(x);
 need(x.schema===1&&Array.isArray(x.records)&&(x.budget===undefined||yen(x.budget)),'形式異常')
 for(const k of keys)need(x[k]===undefined||Array.isArray(x[k])&&x[k].every(label),'候補異常')
 for(const k of ['records','salarySlips']){
  const ids=new Set()
  if(k==='salarySlips'&&x[k]===undefined)continue
  need(Array.isArray(x[k]),'配列異常')
  for(const r of x[k]){
   need(label(r.id)&&!ids.has(r.id),'ID不正・競合');ids.add(r.id)
   if(k==='salarySlips'){need(validSalarySlip(r),'給与明細異常');continue}
   need(validDate(r.date)&&['expense','income'].includes(r.kind)&&yen(r.amount)&&r.amount>0,'記録異常')
   if(Object.hasOwn(r,'lines')){need(r.kind==='expense','種別異常');verify(r)}
   if(Object.hasOwn(r,'originalHash'))need(/^[a-f0-9]{64}$/.test(r.originalHash),'写真情報異常')
  }
 }
}
function stop(err){
 storageReadFailed=true
 $('storageWarning').classList.remove('hidden')
 $('storageWarning').textContent='書き込み停止。元データを保持して再確認してください。'+err.message
 document.querySelectorAll('form button,#saveBudget,#mealImport,#importData,#addSavedStore').forEach(b=>b.disabled=true)
}
let writer=false
function commit(next){
 try{
  need(writer&&!storageReadFailed,'書き込み権限を確認できません')
  validate(next)
  const raw=JSON.stringify(next)
  need(localStorage.getItem(KEY)===baseline,'別画面で変更されました')
  if(baseline!==null){
   const key=KEY+'-before110'
   if(localStorage.getItem(key)===null)localStorage.setItem(key,baseline)
   if(!backed)need(localStorage.getItem(key)===baseline,'事前保存を確認できません')
  }
  need(localStorage.getItem(KEY)===baseline,'別画面の変更を検知')
  localStorage.setItem(KEY,raw)
  need(localStorage.getItem(KEY)===raw,'全項目照合失敗')
  baseline=raw;db=next;backed=true
 }catch(e){stop(e);throw e}
}
let backed=false
const hash=async blob=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),v=>v.toString(16).padStart(2,'0')).join('')
const dataURL=f=>new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(f)})
const vault=new Promise((resolve,reject)=>{
 const q=indexedDB.open('life-budget-v1-originals',1)
 q.onupgradeneeded=()=>q.result.createObjectStore('photos')
 q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error)
})
async function photo(id,file){
 const base=await vault
 const payload=file?{bytes:await file.arrayBuffer(),type:file.type}:null
 const stored=await new Promise((resolve,reject)=>{
  const tx=base.transaction('photos',file?'readwrite':'readonly'),s=tx.objectStore('photos'),q=s.get(id)
  q.onsuccess=()=>{if(payload&&!q.result)s.add(payload,id)}
  tx.oncomplete=()=>resolve(q.result);tx.onabort=()=>reject(tx.error)
 })
 if(!stored&&file)return photo(id)
 const value=stored?.bytes instanceof ArrayBuffer?new Blob([stored.bytes],{type:stored.type}):stored
 need(value&&await hash(value)===id&&(!file||file.size===value.size),'原本の欠落・不一致')
 return value
}
function photoButton(r){return r.originalHash?'<button data-original="'+esc(r.originalHash)+'">原本</button>':''}
function viewPhotos(){
 document.querySelectorAll('[data-original]').forEach(b=>b.onclick=async()=>{
  try{
   const d=$('viewer'),a=d.querySelector('a'),f=await photo(b.dataset.original)
   const u=URL.createObjectURL(f);a.href=u;a.download='receipt.'+f.type.split('/')[1];d.querySelector('img').src=u
   d.onclose=()=>URL.revokeObjectURL(u);d.showModal()
  }catch(e){stop(e)}
 })
}
function duplicate(a,b){
 return a.kind===b.kind&&a.date===b.date&&(!a.time||!b.time||a.time===b.time)&&storeKey(a.store)===storeKey(b.store)&&a.amount===b.amount||a.originalHash&&a.originalHash===b.originalHash
}
$('exportData').onclick=async()=>{
 try{
  need(!storageReadFailed&&localStorage.getItem(KEY)===baseline,'再読み込みが必要です')
  const out=structuredClone(db),photos={}
  for(const r of out.records)if(r.originalHash)photos[r.originalHash]=await dataURL(await photo(r.originalHash))
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify({...out,receiptPhotos:photos,exportedAt:new Date()})],{type:'application/json'}))
  a.download='life-budget-backup-'+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 }catch(e){stop(e)}
}
$('importData').onchange=async e=>{
 const status=$('dataStatus')
 try{
  if(storageReadFailed||!e.target.files.length)return
  const x=JSON.parse(await e.target.files[0].text());validate(x)
  const before=baseline,next=structuredClone(db),held=[],files=[]
  let count=0
  for(const k of ['records','salarySlips'])for(const r of x[k]||[]){
   const arr=next[k]??=[],old=arr.find(a=>a.id===r.id)
   if(r.originalHash){
    const data=x.receiptPhotos?.[r.originalHash]
    need(/^data:image\/(jpeg|png|webp|heic|heif);base64,/.test(data),'原本がありません')
    const f=await (await fetch(data)).blob()
    need(await hash(f)===r.originalHash,'原本ハッシュ不一致')
    files.push([r.originalHash,f])
   }
   if(old){if(JSON.stringify(old)!==JSON.stringify(r))held.push(r.id);continue}
   if(k==='records'&&arr.some(a=>duplicate(a,r))){held.push(r.id);continue}
   arr.push(r);count++
  }
  for(const k of keys)if(x[k])next[k]=[...new Set([...(next[k]||(k==='savedStores'?savedStores():[])),...x[k]])]
  for(const key of ['categoryMenu','hiddenHistory'])if(x[key]!==undefined){if(next[key]===undefined)next[key]=x[key];else if(JSON.stringify(next[key])!==JSON.stringify(x[key]))held.push('表示設定')}
  if(baseline===null&&x.budget!==undefined)next.budget=x.budget
  else if(x.budget!==undefined&&next.budget!==x.budget)held.push('予算')
  const note='追加 '+count+'件・保留 '+held.length+'件 '+held.join(' / ')
  status.textContent=note
  if(!confirm(note+'。不足分と候補を追加しますか？'))return
  for(const [id,f] of files)await photo(id,f)
  need(before===baseline,'操作中に変更されました')
  commit(next);$('budget').value=db.budget;render();status.textContent='復元完了 '+note
 }catch(err){status.textContent='復元中止 '+err.message}finally{e.target.value=''}
}
function splitExpense(r,map){
 const add=(k,n)=>map.set(k,(map.get(k)||0)+n)
 if(!r.lines)return add(r.category||'未分類',r.amount)
 const sum=r.lines.reduce((n,l)=>n+BigInt(l.amount),0n)
 let part=0n,last=0
 for(const l of r.lines){
  part+=BigInt(l.amount)
  const n=Number(part*BigInt(r.amount)/sum)
  add(l.category,n-last);last=n
 }
}
function summary(records,cats,total){
 const food=(cats.get('食費')||0)+(cats.get('食料品')||0)
 let html='<h3>食費 '+money(food)+' ／ その他 '+money(total-food)+'</h3><small>全体値引き・外税は明細金額に比例配分</small>'
 for(const [key,title] of [['store','店舗'],['payment','支払い方法']]){
  const m=new Map()
  for(const r of records)if(r.kind==='expense'){
   const v=(key==='payment'?paymentLabel(r[key]):r[key])||'未設定'
   m.set(v,(m.get(v)||0)+r.amount)
  }
  html+='<details><summary>'+title+'別</summary>'+[...m].map(([k,n])=>'<p>'+esc(k)+'　'+money(n)+'</p>').join('')+'</details>'
 }
 $('sum110').innerHTML=html
}
$('categorySummary').insertAdjacentHTML('afterend','<div id="sum110"></div>')
$('category').insertAdjacentHTML('afterend','<input id="customCategory" placeholder="新規カテゴリ（選択より優先）"><label><input type="checkbox" id="rememberCategory">次回もこのカテゴリを使う</label>')
$('payment').insertAdjacentHTML('afterend','<label><input type="checkbox" id="rememberPay">支払い方法を候補に追加</label>')
function choices(){menu();
 for(const [k,id,list] of [['savedPayments','payment','payments110']]){
  const select=$(id)
  for(const name of db[k]||[])if(![...select.options].some(o=>o.value===name))select.add(new Option(name,name))
  $(list).replaceChildren(...[...select.options].map(o=>new Option(o.value,o.value)))
 }
 $('stores110').replaceChildren(...savedStores().map(n=>new Option(n,n)))
}
function remember(x,key,value){
 const arr=x[key]??=(key==='savedStores'?savedStores():[])
 if(label(value)&&!arr.some(n=>storeKey(n)===storeKey(value)))arr.push(value)
}
function manualCategory(pay){
 const cat=$('customCategory').value.trim()||$('category').value
 if($('rememberCategory').checked)rememberCategory(db,group(),cat)
 if($('rememberPay').checked)remember(db,'savedPayments',pay)
 return cat
}
const field=(k,name,type='text',list='')=>'<label>'+name+'<input required data-k="'+k+'" type="'+type+'" '+(type==='number'?'min="0" step="1" inputmode="numeric"':'')+(list?' list="'+list+'110"':'')+' placeholder="未読"></label>'
const num=(k,n)=>k==='qty'?field(k,n,'number').replace('step="1" inputmode="numeric"','step="0.001" inputmode="decimal"'):field(k,n,'number')
$('head110').innerHTML=field('date','購入日','date')+field('time','時刻','time')+field('store','店舗','text','stores')+field('payment','支払い方法','text','payments')
$('foot110').innerHTML=num('discount','全体値引き')+num('tax','税額')+'<label>税区分<select required data-k="mode"><option value="">未読</option><option>内税</option><option>外税</option></select></label>'+num('total','合計')
$('foot110').insertAdjacentHTML('beforeend',(num('t8','8%税額（内訳あり時）')+num('t10','10%税額（同左）')).replaceAll('required',''))
const fields=el=>[...el.querySelectorAll('[data-k]')]
function populate(el,obj){for(const f of fields(el))f.value=obj[f.dataset.k]??''}
function addLine(obj={}){
 const el=document.createElement('fieldset');el.className='line110'
 el.innerHTML=field('name','商品名')+num('qty','数量')+num('price','単価')+num('discount','商品値引き')+num('amount','金額')+field('category','カテゴリ','text','categories')+'<label><input type="checkbox">候補に追加</label><button type="button">行を外す</button>'
 el.querySelector('button').onclick=()=>{el.remove();update()}
 populate(el,obj);$('lines').append(el);update()
}
const read=el=>Object.fromEntries(fields(el).map(f=>[f.dataset.k,f.type==='number'?(!f.required&&!f.value?null:f.valueAsNumber):f.value.trim()]))
function draft(){
 const {total,...rest}=read($('foot110'))
 return {...read($('head110')),...rest,amount:total,lines:[...$('lines').children].map(read)}
}
function update(){
 $('verified').checked=false
 try{const p=draft();verify(p);$('check110').textContent='一致　'+money(p.amount)}
 catch(e){$('check110').textContent=e.message}
}
function fill(p){
 need(p&&Array.isArray(p.lines)&&p.lines.every(l=>l&&typeof l==='object'),'lines 配列を確認してください')
 $('purchase').reset();populate($('head110'),p);populate($('foot110'),{...p,total:p.total??p.amount});$('lines').replaceChildren()
 for(const l of p.lines.length?p.lines:[{}])addLine(l)
}
$('more').onclick=()=>addLine()
$('purchase').oninput=e=>{if(e.target.id!=='verified')update()}
function fromText(t){
 const rows=t.normalize('NFKC').replace(/(\d),(?=\d{3})/g,'$1').replace(/[_¥\\]/g,' ').split(/\r?\n/).map(r=>r.trim().replace(/\s+/g,' ')).filter(Boolean)
 const flat=rows.map(r=>r.replaceAll(' ','')).join('\n')
 const pick=re=>flat.match(re)?.[1],z=n=>String(n).padStart(2,'0')
 const date=flat.match(/(20\d\d)[年/.-](\d{1,2})[月/.-](\d{1,2})/)
 const time=flat.match(/(\d{1,2}):(\d\d)/)
 const lines=[]
 for(let i=0;i<rows.length;i++){
  const row=rows[i]
  let m=row.match(/^(.+?) (\d+(?:\.\d+)?) *(?:点|kg)? *[×xX@] *(\d+) +(\d+) *円?$/)
  if(!m){
   const a=row.match(/^(.+?) *@(\d+) *[×xX] *(\d+(?:\.\d+)?) +(\d+) *円?$/)
   if(a)m=[row,a[1],a[3],a[2],a[4]]
  }
  if(!m){
   const a=row.match(/^(.+?) (\d+) *円$/),b=rows[i+1]?.match(/^(\d+(?:\.\d+)?) *(点|kg)? *[×xX] *(\d+) *円?$/)
   if(a&&b){m=[row,a[1]+(b[2]==='kg'?'（kg）':''),b[1],b[3],a[2]];i++}
  }
  if(m)lines.push({name:m[1].replace(/ *。$/,'').replaceAll(' ',''),qty:m[2],price:m[3],amount:m[4]})
 }
 return {lines,date:date&&date[1]+'-'+z(date[2])+'-'+z(date[3]),time:time&&z(time[1])+':'+time[2],
 store:pick(/^(?:店舗|コンビニ|スーパー|ドラッグストア)[:：]?(.+)$/m),
 payment:pick(/^(?:お?支払い方法|お?支払い|支払):?(.+)$/m),
 total:pick(/^(?:税込)?合計(\d+)円?$/m),discount:pick(/^(?:クーポン)?値引き?[-−]?(\d+)円?$/m),
 tax:pick(/^消費税(\d+)円?$/m),mode:pick(/^(内税|外税)/m),
 t8:pick(/^(?:内税|外税)8%(\d+)円?$/m),t10:pick(/^(?:内税|外税)10%(\d+)円?$/m)}
}

const result=$('result110')
$('parse').onclick=()=>{
 try{
  const s=$('paste').value.trim().replace(/^...json\s*/i,m=>m.startsWith('~~~')||m.charCodeAt(0)===96?'':m).replace(/[\x60~]{3}$/,'')
  need(s,'文字列を入力してください')
  const p=s.startsWith('{')?JSON.parse(s):fromText(s)
  if(fields($('purchase')).some(f=>f.value)&&!confirm('未登録の確認欄を入れ替えますか？'))return
  if(Array.isArray(p)){show('receipt');$('batchText').closest('details').open=true;clearBatch();$('batchText').value=JSON.stringify(p);$('batchCheck').click();return}fill(p);result.textContent='未読の商品がないか原本と行数を照合してください。未読欄は手で補い、値引きなしは0を入力します。'
 }catch(e){result.textContent=e.message}
}
let url,seq=0
$('original').onchange=()=>{
 seq++;if(url)URL.revokeObjectURL(url)
 const f=$('original').files[0]
 $('preview').src=f?(url=URL.createObjectURL(f)):''
 update()
}
$('scan').onclick=async()=>{
 let worker
 const f=$('original').files[0],token=seq
 try{
  need(f,'写真を選択してください')
  $('scan').disabled=true;result.textContent='端末内で読み取り中…'
  const base=new URL('./ocr/',location.href).href
  worker=await Tesseract.createWorker('jpn',1,{workerPath:base+'worker.min.js',corePath:base+'tesseract-core-lstm.wasm.js',langPath:base.slice(0,-1),workerBlobURL:false})
  await $('preview').decode()
  const img=$('preview'),scale=Math.min(1,1800/img.naturalWidth,5500/img.naturalHeight)
  let source=f
  if(scale<1||/hei[cf]/i.test(f.type)){
   const c=document.createElement('canvas')
   c.width=Math.round(img.naturalWidth*scale);c.height=Math.round(img.naturalHeight*scale)
   c.getContext('2d').drawImage(img,0,0,c.width,c.height);source=c
  }
  let {data}=await worker.recognize(source)
  const first=fromText(data.text)
  if(!first.total&&!first.lines.length){
   // Local background estimate keeps a dark stripe from swallowing printed text.
   const c=document.createElement('canvas')
   const w=c.width=Math.round(img.naturalWidth*scale),h=c.height=Math.round(img.naturalHeight*scale)
   const g=c.getContext('2d',{willReadFrequently:true})
   g.drawImage(img,0,0,w,h)
   const pixels=g.getImageData(0,0,w,h),v=pixels.data
   const side=48
   for(let y=0;y<h;y+=side)for(let x=0;x<w;x+=side){
    const endY=Math.min(y+side,h),endX=Math.min(x+side,w)
    let bg=0
    for(let j=y;j<endY;j++)for(let i=x;i<endX;i++)bg=Math.max(bg,v[(j*w+i)*4+1])
    for(let j=y;j<endY;j++)for(let i=x;i<endX;i++){
     const k=(j*w+i)*4
     v[k]=v[k+1]=v[k+2]=v[k+1]<bg*0.68?0:255
    }
   }
   g.putImageData(pixels,0,0)
   const retry=(await worker.recognize(c)).data
   if(fromText(retry.text).lines.length)data=retry
  }
  need(token===seq,'写真が変わりました')
  $('paste').value=data.text;result.textContent=data.text.trim()?'文字を確認して「確認欄に反映」を押してください':'読み取れません。手入力してください'
 }catch(e){result.textContent='読み取り失敗 '+e.message}finally{worker?.terminate();$('scan').disabled=false}
}
$('purchase').onsubmit=async e=>{
 e.preventDefault()
 const btn=$('register')
 if(storageReadFailed||btn.disabled)return
 btn.disabled=true
 try{
  const r=draft(),snapshot=JSON.stringify(r),token=seq,f=$('original').files[0];verify(r)
  if(f){
   need(/^image\/(jpeg|png|webp|heic|heif)$/.test(f.type),'対応形式を確認してください')
   await $('preview').decode()
   r.originalHash=await hash(f)
  }
  r.kind='expense'
  need(!db.records.some(a=>duplicate(a,r)),'重複のため保留しました')
  need($('verified').checked,'登録内容を確認してください');if(f)await photo(r.originalHash,f)
  need(token===seq&&$('verified').checked&&JSON.stringify(draft())===snapshot,'内容が変わりました。再確認してください')
  need(!db.records.some(a=>duplicate(a,r)),'重複のため保留しました')
  const next=structuredClone(db)
  if($('keepStore').checked)remember(next,'savedStores',r.store)
  if($('keepPay').checked)remember(next,'savedPayments',r.payment)
  r.lines.forEach((l,i)=>{if($('lines').children[i].querySelector('[type=checkbox]').checked)rememberCategory(next,'expense',l.category)})
  r.id=crypto.randomUUID();r.category=new Set(r.lines.map(l=>l.category)).size===1?r.lines[0].category:'複数'
  r.items=r.lines.map(l=>l.name+' ×'+l.qty+' @'+l.price+' −'+l.discount+' = '+money(l.amount)+' '+l.category).join('\n')
  r.memo=r.mode+' '+money(r.tax)+'／全体値引き '+money(r.discount)
  next.records.push(r);commit(next);if(f)await photo(r.originalHash);render();fill({lines:[]});$('paste').value='';$('original').value='';$('original').onchange();result.textContent='登録しました '+money(r.amount)
 }catch(e){result.textContent=e.message}finally{btn.disabled=storageReadFailed}
}
fill({lines:[]})
try{
 if(storageReadFailed)throw Error('読み込み失敗')
 validate(db)
 backed=localStorage.getItem(KEY+'-before110')!==null
 document.querySelector('main').inert=true
 ;(async()=>{
  need(navigator.locks,'排他制御非対応のため閲覧のみ')
  await new Promise((resolve,reject)=>{
   navigator.locks.request(KEY+'-writer',{ifAvailable:true},lock=>{
    if(!lock){reject(Error('別タブで使用中です。閉じて再読み込みしてください'));return}
    writer=true;resolve()
    return new Promise(release=>addEventListener('pagehide',()=>{writer=false;release()},{once:true}))
   }).catch(reject)
  })
  addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
  need(localStorage.getItem(KEY)===baseline,'更新を検知しました。再読み込みしてください')
  await vault
  for(const r of db.records)if(r.originalHash)await photo(r.originalHash)
  if(baseline!==null&&!backed){
   const backupKey=KEY+'-before110'
   need(localStorage.getItem(KEY)===baseline,'別画面の変更を検知')
   if(localStorage.getItem(backupKey)===null)localStorage.setItem(backupKey,baseline)
   need(localStorage.getItem(backupKey)===baseline,'バックアップ照合失敗')
   backed=true
  }
 })().catch(stop).finally(()=>{document.querySelector('main').inert=false})
}catch(e){stop(e);db={schema:1,records:[],budget:0}}


const group=()=> $('kind').value==='income'?'income':'expense'
function categories(x,k){
 if(x.categoryMenu?.[k])return structuredClone(x.categoryMenu[k])
 const names=k==='expense'?['食費','日用品','交通費','住居費','水道光熱費','通信費','医療費','娯楽費','サブスク','その他',...(x.savedCategories||[])]:['給与','賞与','副収入','その他']
 const seen=new Set()
 return names.filter(n=>!seen.has(storeKey(n))&&seen.add(storeKey(n))).map(name=>({name,hidden:false}))
}
function categoryCheck(x){
 if(x.categoryMenu!==undefined){
  need(x.categoryMenu&&typeof x.categoryMenu==='object'&&!Array.isArray(x.categoryMenu),'カテゴリ形式不正')
  for(const k of ['expense','income'])if(Object.hasOwn(x.categoryMenu,k)){
   const a=x.categoryMenu[k]
   need(Array.isArray(a)&&a.every(r=>label(r?.name)&&typeof r.hidden==='boolean')&&new Set(a.map(r=>storeKey(r.name))).size===a.length,'カテゴリ重複・形式不正')
  }
 }
 if(x.hiddenHistory!==undefined)need(Array.isArray(x.hiddenHistory)&&x.hiddenHistory.every(id=>typeof id==='string'),'履歴設定不正')
}
function rememberCategory(x,k,name){
 need(label(name)&&name.length<=80,'カテゴリは1〜80文字です')
 const a=categories(x,k),r=a.find(c=>storeKey(c.name)===storeKey(name))
 if(r)r.hidden=false
 else a.push({name,hidden:false})
 ;(x.categoryMenu??={})[k]=a
}
function menu(){
 const sel=$('category'),v=sel.value
 const names=k=>categories(db,k).filter(x=>!x.hidden).map(x=>x.name)
 const opts=names(group())
 sel.replaceChildren(...opts.map(n=>new Option(n,n)),new Option('手入力',''))
 if(opts.includes(v))sel.value=v
 $('categories110').replaceChildren(...names('expense').map(n=>new Option(n,n)))
 const k=$('manageKind').value,el=$('manageList'),list=categories(db,k)
 el.replaceChildren()
 list.forEach((c,i)=>{
  const row=document.createElement('div');row.className='catrow'
  const input=document.createElement('input');input.value=c.name;input.maxLength=80;input.setAttribute('aria-label','カテゴリ名 '+c.name)
  row.append(input)
  for(const [action,name] of [['rename','変更'],['toggle',c.hidden?'再表示':'非表示'],['remove','削除']]){
   const btn=document.createElement('button');btn.type='button';btn.textContent=name
   btn.onclick=()=>changeCategory(action,i,input.value.trim());row.append(btn)
  }
  el.append(row)
 })
}
function changeCategory(action,i,name){
 try{
  const x=structuredClone(db),k=$('manageKind').value,a=categories(x,k)
  if(action==='remove'){
   if(!confirm('候補から削除します。過去の明細・集計には影響しません。'))return
   a.splice(i,1)
  }else if(action==='toggle')a[i].hidden=!a[i].hidden
  else{
   need(label(name)&&name.length<=80&&!a.some((r,j)=>j!==i&&storeKey(r.name)===storeKey(name)),'空欄・重複・長すぎる名前です')
   if(action==='add')a.push({name,hidden:false})
   else a[i].name=name
  }
  ;(x.categoryMenu??={})[k]=a
  commit(x);menu();$('newCategory').value='';$('catStatus').textContent='候補を更新しました。過去の記録は保持しています。'
 }catch(e){$('catStatus').textContent=e.message}
}
$('manageKind').onchange=menu
$('addCategory').onclick=()=>changeCategory('add',-1,$('newCategory').value.trim())
$('kind').addEventListener('change',()=>{$('customCategory').value='';$('rememberCategory').checked=false;$('category').value='';menu()})
$('category').onchange=()=>{$('customCategory').value='';$('rememberCategory').checked=false;if(!$('category').value)$('customCategory').focus()}
$('entryForm').addEventListener('reset',()=>queueMicrotask(menu))
function displayText(s){return esc(String(s??'').replace(/(?:sha-?256\s*[:：]?\s*)?[a-f0-9]{64}/ig,'〔照合情報〕'))}
function recordHTML(r,history=false){
 const text=r.lines?r.lines.map(l=>'<li><span>'+displayText(l.name)+' × '+l.qty+'<small>'+displayText(l.category)+'　単価 '+money(l.price)+'　値引 '+money(l.discount)+'</small></span><strong>'+money(l.amount)+'</strong></li>').join(''):''
 const hidden=db.hiddenHistory?.includes(r.id)
 return '<article class="record txn"><div><b>'+displayText(r.store||r.category||'記録')+'</b><small>'+esc(r.date)+' '+esc(r.time||'')+' ｜ '+displayText(r.category)+' ｜ '+displayText(paymentLabel(r.payment))+'</small>'+(text?'<ul>'+text+'</ul>':r.items?'<small>'+displayText(r.items)+'</small>':'')+(r.memo?'<small>'+displayText(r.memo)+'</small>':'')+'</div><div class="tools"><div class="amount '+(r.kind==='income'?'positive':'negative')+'">'+(r.kind==='income'?'+':'−')+money(r.amount)+'</div>'+photoButton(r)+(history?'<button type="button" class="secondary" data-hide="'+esc(r.id)+'">'+(hidden?'履歴に戻す':'履歴で非表示にする')+'</button>':'')+'</div></article>'
}
function historyView(records){
 const hidden=$('showRemoved').checked
 $('historyRecords').innerHTML=records.filter(r=>!!db.hiddenHistory?.includes(r.id)===hidden).map(r=>recordHTML(r,true)).join('')||'<p>対象の記録はありません。</p>'
 for(const b of $('historyRecords').querySelectorAll('[data-hide]'))b.onclick=()=>{
  if(!hidden&&!confirm('履歴で非表示にしますか？ 登録は取り消されません。収支合計・最近の記録・原本はそのまま残り、後から履歴に戻せます。'))return
  const x=structuredClone(db),ids=new Set(x.hiddenHistory||[])
  if(hidden)ids.delete(b.dataset.hide);else ids.add(b.dataset.hide)
  x.hiddenHistory=[...ids];commit(x);render()
 }
}
$('showRemoved').onchange=render
function fingerprint(p){
 return [p.date,p.time,storeKey(p.store),p.kind,p.amount].join('|')
}
function prepareBatch(input){
 need(Array.isArray(input)&&input.length>0&&input.length<=50,'購入は1〜50件まで')
 const next=structuredClone(db),added=[]
 for(const src of input){
  need(src&&Object.keys(src).every(k=>['date','time','store','payment','mode','tax','discount','amount','total','t8','t10','lines','requestId'].includes(k)),'対象外の項目があります。写真付きは1件ずつレシート画面で照合してください')
  const {total,...r}=src
  need(r.amount==null||total==null||r.amount===total,'合計不一致')
  r.amount??=total
  need(typeof r.date==='string'&&typeof r.time==='string'&&Array.isArray(r.lines)&&r.lines.length<=100&&r.lines.every(l=>l&&Object.keys(l).every(k=>['name','category','qty','price','amount','discount'].includes(k))),'明細形式を確認してください')
  verify(r);r.kind='expense'
  need(typeof r.requestId==='string'&&/^[a-zA-Z0-9_-]{4,80}$/.test(r.requestId),'購入ごとに固有のrequestIdが必要です')
  need(!next.records.some(a=>a.requestId===r.requestId||duplicate(a,r)||fingerprint(a)===fingerprint(r)),'重複・ID競合のため全件保留')
  r.category=new Set(r.lines.map(l=>l.category)).size===1?r.lines[0].category:'複数'
  r.id=crypto.randomUUID();r.items=r.lines.map(l=>l.name+' ×'+l.qty).join('\n');r.memo=r.mode+' '+money(r.tax)+'／全体値引き '+money(r.discount)
  next.records.push(r);added.push(r)
 }
 validate(next)
 return {next,added}
}
let staged=null
function clearBatch(){staged=null;$('batchPreview').replaceChildren();$('batchOK').checked=false;$('batchCommit').disabled=true}
$('batchText').oninput=()=>{clearBatch();$('batchStatus').textContent=''}
$('batchOK').onchange=()=>{$('batchCommit').disabled=!staged||!$('batchOK').checked}
$('batchCheck').onclick=()=>{
 clearBatch()
 try{
  const raw=$('batchText').value.trim()
  need(raw.length<=200000,'入力が大きすぎます')
  const {next,added}=prepareBatch(JSON.parse(raw))
  $('batchPreview').innerHTML=added.map(r=>recordHTML(r)).join('')
  $('batchStatus').textContent=added.length+'件・合計 '+money(added.reduce((n,r)=>n+r.amount,0))+'。支払方法・全明細を確認してください。'
  staged={next,added,raw,base:baseline}
 }catch(e){$('batchStatus').textContent=e.message}
}
$('batchCommit').onclick=()=>{
 try{
  need(staged&&$('batchOK').checked&&baseline===staged.base&&$('batchText').value.trim()===staged.raw,'再確認してください')
  const {next,added}=staged
  need(JSON.stringify(next.records.slice(0,db.records.length))===JSON.stringify(db.records),'既存記録が変更されました')
  commit(next)
  const saved=JSON.parse(localStorage.getItem(KEY))
  need(JSON.stringify(saved.records.slice(-added.length))===JSON.stringify(added),'照合保留')
  $('batchText').value='';$('batchStatus').textContent=added.length+'件を追加し、保存内容を照合しました。';render()
 }catch(e){$('batchStatus').textContent=e.message}finally{clearBatch()}
}
render()})();
