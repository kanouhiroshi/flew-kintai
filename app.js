'use strict';
const $=id=>document.getElementById(id), MIN='2026-07-01', KEY='flex-kintai-pink-v1', weekdays='日月火水木金土', modes={work:'勤務',flex:'フレ休',paid:'有休',off:'休日'};
const pad=n=>String(n).padStart(2,'0'), dateKey=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()), today=()=>dateKey(new Date()), dt=s=>new Date(s+'T12:00:00'), weekend=s=>[0,6].includes(dt(s).getDay()), time=n=>pad(Math.floor(n/60))+':'+pad(n%60);
// Japanese national holidays; 2026–2027 checked against the Cabinet Office calendar.
const holidayCache=new Map();
function holidayMap(year){
  if(holidayCache.has(year))return holidayCache.get(year);
  const days=new Map(), key=(m,d)=>year+'-'+pad(m)+'-'+pad(d), add=(m,d,name)=>days.set(key(m,d),name);
  const monday=(m,n)=>1+(8-new Date(year,m-1,1).getDay())%7+(n-1)*7;
  add(1,1,'元日');add(1,monday(1,2),'成人の日');add(2,11,'建国記念の日');add(2,23,'天皇誕生日');
  // Equinox dates beyond the published calendar are estimates under current rules.
  add(3,year===2026?20:year===2027?21:Math.floor(20.8431+0.242194*(year-1980)-Math.floor((year-1980)/4)),'春分の日');
  add(4,29,'昭和の日');add(5,3,'憲法記念日');add(5,4,'みどりの日');add(5,5,'こどもの日');
  add(7,monday(7,3),'海の日');add(8,11,'山の日');add(9,monday(9,3),'敬老の日');
  add(9,year===2026||year===2027?23:Math.floor(23.2488+0.242194*(year-1980)-Math.floor((year-1980)/4)),'秋分の日');
  add(10,monday(10,2),'スポーツの日');add(11,3,'文化の日');add(11,23,'勤労感謝の日');
  const national=new Map(days), shift=(d,n)=>{const x=dt(d);x.setDate(x.getDate()+n);return dateKey(x)};
  for(const d of national.keys()){
    const middle=shift(d,1);
    if(!national.has(middle)&&national.has(shift(d,2)))days.set(middle,'国民の休日');
  }
  for(const d of national.keys()){
    if(dt(d).getDay()!==0)continue;
    let next=shift(d,1);while(national.has(next))next=shift(next,1);
    days.set(next,'振替休日');
  }
  holidayCache.set(year,days);return days;
}
const holidayName=d=>holidayMap(Number(d.slice(0,4))).get(d)||'', isHoliday=d=>weekend(d)||!!holidayName(d);
const modeName=(d,r)=>r.mode==='work'&&isHoliday(d)?'休日出勤':modes[r.mode];
function format(n,signed=true){return (n<0?'−':n>0&&signed?'＋':'')+Math.floor(Math.abs(n)/60)+'時間'+pad(Math.abs(n)%60)+'分'}
function signedColor(el,n){el.classList.toggle('positive',n>0);el.classList.toggle('negative',n<0)}
function validDate(s){return typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&s>=MIN&&!isNaN(dt(s))&&dateKey(dt(s))===s}
const defaults=()=>({mode:'work',start:495,end:1035,rest:60});
function calc(date,r){const base=isHoliday(date)?0:480;if(r.mode!=='work')return {actual:0,delta:r.mode==='flex'&&base?-base:0};const duration=(r.end-r.start+1440)%1440;if(r.rest>duration)return {error:'休憩時間が勤務時間を超えています。'};return {actual:duration-r.rest,delta:duration-r.rest-base}}
function validateRecord(date,r){return validDate(date)&&r&&Object.hasOwn(modes,r.mode)&&Number.isInteger(r.start)&&r.start>=0&&r.start<1440&&Number.isInteger(r.end)&&r.end>=0&&r.end<1440&&Number.isInteger(r.rest)&&r.rest>=0&&r.rest<=1440&&!calc(date,r).error}
let records={},storageOK=true;
try{const raw=localStorage.getItem(KEY);if(raw){const parsed=JSON.parse(raw);for(const [k,v] of Object.entries(parsed))if(validateRecord(k,v))records[k]=v;}}catch(e){storageOK=false}
let selected=today()<MIN?MIN:today(), month=selected.slice(0,7), draft=defaults(), tab='entry', toastTimer;
function notify(str){$('toast').textContent=str;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),3000)}
function persist(next){try{localStorage.setItem(KEY,JSON.stringify(next));records=next;storageOK=true;return true}catch(e){alert('保存できませんでした。ブラウザの保存設定や空き容量を確認してください。');return false}}
function total(filter=()=>true){return Object.entries(records).reduce((sum,[d,r])=>sum+(filter(d)?calc(d,r).delta:0),0)}
function updateHero(){const n=total(), m=total(d=>d.startsWith(today().slice(0,7)));$('balance').textContent=format(n);$('balance').classList.toggle('negative',n<0);$('monthLabel').textContent=Number(today().slice(5,7))+'月の増減';$('monthDelta').textContent=format(m)}
function option(el,n,label){el.add(new Option(label,String(n)))}
for(let n=0;n<1440;n+=15){option($('start'),n,time(n));option($('end'),n,time(n))}
for(let n=0;n<=240;n+=15)option($('rest'),n,n+'分');
function setSelect(el,v,label){if(!Array.from(el.options).some(o=>o.value===String(v)))option(el,v,label);el.value=String(v)}
function loadDay(date){if(!validDate(date))return;selected=date;draft={...(records[date]||defaults())};$('date').value=date;drawEntry()}
function drawEntry(){const existing=!!records[selected];$('recordState').textContent=existing?'保存済み':'未入力';$('recordState').classList.toggle('saved',existing);const holiday=holidayName(selected);$('dayInfo').textContent=weekdays[dt(selected).getDay()]+'曜日 · '+(holiday?holiday+'（実働を全加算）':weekend(selected)?'土日（実働を全加算）':'平日（実働8時間基準）');$('dayInfo').classList.toggle('holiday-info',!!holiday);document.querySelector('[data-mode=work]').textContent=isHoliday(selected)?'休日出勤':'勤務';$('prevDay').disabled=selected===MIN;$('delete').hidden=!existing;document.querySelectorAll('[data-mode]').forEach(el=>{const active=el.dataset.mode===draft.mode;el.classList.toggle('active',active);el.setAttribute('aria-pressed',active)});$('timeFields').hidden=draft.mode!=='work';setSelect($('start'),draft.start,time(draft.start));setSelect($('end'),draft.end,time(draft.end));setSelect($('rest'),draft.rest,draft.rest+'分');$('modeHelp').textContent=draft.mode==='flex'?(isHoliday(selected)?'土日・祝日のフレ休は増減なし。':'残業の貯金から8時間を差し引きます。'):draft.mode==='paid'?'有休の増減は0時間です。':draft.mode==='off'?'休日として記録し、増減は0時間です。':draft.end<draft.start?'退勤時刻は翌日として計算します。':'';const c=calc(selected,draft);$('worked').textContent=c.error?'—':format(c.actual,false);$('delta').textContent=c.error?'—':format(c.delta);signedColor($('delta'),c.delta||0);$('error').textContent=c.error||'';$('save').disabled=!!c.error}
function shiftDay(n){const d=dt(selected);d.setDate(d.getDate()+n);loadDay(dateKey(d))}
$('prevDay').onclick=()=>shiftDay(-1);$('nextDay').onclick=()=>shiftDay(1);$('todayBtn').onclick=()=>loadDay(today()<MIN?MIN:today());$('date').onchange=e=>{if(validDate(e.target.value))loadDay(e.target.value);else e.target.value=selected};
document.querySelectorAll('[data-mode]').forEach(el=>el.onclick=()=>{draft.mode=el.dataset.mode;drawEntry()});
for(const id of ['start','end','rest'])$(id).onchange=e=>{draft[id]=Number(e.target.value);drawEntry()};
$('save').onclick=()=>{if(!validateRecord(selected,draft))return;if(persist({...records,[selected]:{...draft}})){drawEntry();updateHero();notify('勤怠を保存しました')}};
$('delete').onclick=()=>{if(!confirm('この日の勤怠を削除しますか？'))return;const next={...records};delete next[selected];if(persist(next)){loadDay(selected);updateHero();notify('記録を削除しました')}};
function showTab(name){tab=name;for(const id of ['entry','calendar','summary','data'])$(id).hidden=id!==name;document.querySelectorAll('[data-tab]').forEach(el=>{el.classList.toggle('active',el.dataset.tab===name);el.setAttribute('aria-pressed',el.dataset.tab===name)});if(name==='calendar')drawCalendar();if(name==='summary')drawSummary();if(name==='data')$('recordCount').textContent='保存済み：'+Object.keys(records).length+'件';window.scrollTo(0,0)}
document.querySelectorAll('[data-tab]').forEach(el=>el.onclick=()=>{if(el.dataset.tab==='calendar'&&tab==='entry')month=selected.slice(0,7);showTab(el.dataset.tab)});
$('dataBtn').onclick=()=>showTab('data');$('closeData').onclick=()=>showTab('entry');
function changeMonth(n){const d=dt(month+'-01');d.setMonth(d.getMonth()+n);const m=dateKey(d).slice(0,7);if(m>='2026-07'){month=m;drawCalendar()}}
$('prevMonth').onclick=()=>changeMonth(-1);$('nextMonth').onclick=()=>changeMonth(1);$('calToday').onclick=()=>{month=(today()<MIN?MIN:today()).slice(0,7);drawCalendar()};$('calMonth').onchange=e=>{if(/^\d{4}-\d{2}$/.test(e.target.value)&&e.target.value>='2026-07'){month=e.target.value;drawCalendar()}else e.target.value=month};
function element(tag,cls,txt){const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e}
function openRecord(d){loadDay(d);showTab('entry')}
function drawCalendar(){$('calMonth').value=month;$('prevMonth').disabled=month==='2026-07';const grid=$('calendarGrid');grid.replaceChildren();for(let i=0;i<7;i++)grid.append(element('div','weekday '+(i===0?'sunday':i===6?'saturday':''),weekdays[i]));const first=dt(month+'-01'),days=new Date(first.getFullYear(),first.getMonth()+1,0).getDate();for(let i=0;i<first.getDay();i++)grid.append(element('div'));for(let i=1;i<=days;i++){const d=month+'-'+pad(i),r=records[d],w=dt(d).getDay(),holiday=holidayName(d),b=element('button','day '+(d===today()?'today ':'')+(holiday||w===0?'sunday ':w===6?'saturday ':'')+(holiday?'holiday ':'')+(r?r.mode:''));const dateLabel=element('span','',i);if(holiday)dateLabel.append(element('sup','holiday-mark','祝'));b.append(dateLabel);if(r){const n=calc(d,r).delta;const short=r.mode==='work'?(n>0?'+':n<0?'−':'')+(Math.abs(n)/60).toLocaleString('ja-JP',{maximumFractionDigits:2})+'h':modes[r.mode];b.append(element('small','',short))}b.setAttribute('aria-label',d+' '+(holiday?holiday+' ':'')+(r?modeName(d,r):'未入力'));b.onclick=()=>openRecord(d);grid.append(b)}
const history=$('history');history.replaceChildren();const entries=Object.entries(records).filter(([d])=>d.startsWith(month)).sort((a,b)=>b[0].localeCompare(a[0]));$('historyCount').textContent=entries.length+'件';if(!entries.length)history.append(element('p','empty','この月の記録はまだありません'));for(const [d,r] of entries){const row=element('button','record'),day=element('div','record-date',Number(d.slice(8))+'日');day.append(element('small',holidayName(d)?'holiday-info':'',weekdays[dt(d).getDay()]+'曜日'+(holidayName(d)?'・祝':'')));const info=element('div');info.append(element('strong','',modeName(d,r)));if(r.mode==='work')info.append(element('small','',time(r.start)+'〜'+time(r.end)+' / 休憩'+r.rest+'分'));const v=calc(d,r).delta;row.append(day,info,element('strong',v>0?'positive':v<0?'negative':'',format(v)));row.onclick=()=>openRecord(d);history.append(row)}}
function drawSummary(){const y=$('year'),old=y.value||today().slice(0,4),years=Object.keys(records).map(d=>Number(d.slice(0,4))),max=Math.max(2026,Number(today().slice(0,4))+1,...years);y.replaceChildren();for(let i=2026;i<=max;i++)option(y,i,i+'年');y.value=Number(old)>=2026&&Number(old)<=max?old:'2026';renderSummary()}
function renderSummary(){const yr=Number($('year').value),rows=$('summaryRows');rows.replaceChildren();for(let m=yr===2026?7:1;m<=12;m++){const prefix=yr+'-'+pad(m),monthly=total(d=>d.startsWith(prefix)),acc=total(d=>d.slice(0,7)<=prefix);const row=element('div','summary-row');row.append(element('span','',m+'月'),element('span',monthly>0?'positive':monthly<0?'negative':'',format(monthly)),element('span',acc>0?'positive':acc<0?'negative':'',format(acc)));rows.append(row)}}
$('year').onchange=renderSummary;
function backupBlob(){return new Blob([JSON.stringify({version:1,exportedAt:new Date().toISOString(),records},null,2)],{type:'application/json'})}
function download(blob,name){const url=URL.createObjectURL(blob),a=element('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)}
$('export').onclick=()=>{download(backupBlob(),'flex-kintai-'+today()+'.json');notify('バックアップを書き出しました')};
if(navigator.share&&navigator.canShare&&typeof File!=='undefined'){
 const sample=new File(['{}'],'flex-kintai.json',{type:'application/json'});
 if(navigator.canShare({files:[sample]})){$('shareBackup').hidden=false;$('shareBackup').onclick=async()=>{try{await navigator.share({files:[new File([backupBlob()],'flex-kintai-'+today()+'.json',{type:'application/json'})]})}catch(e){if(e.name!=='AbortError')notify('共有できませんでした。バックアップ保存をご利用ください。')}}}
}
const exportHeader=['日付','曜日','祝日名','勤務区分','出勤','退勤','休憩（分）','実働（分）','残業増減（分）','累計（分）'];
function exportRows(source=records){let acc=0;return Object.entries(source).sort((a,b)=>a[0].localeCompare(b[0])).map(([d,r])=>{const c=calc(d,r);acc+=c.delta;return [d,weekdays[dt(d).getDay()]+'曜日',holidayName(d),modeName(d,r),r.mode==='work'?time(r.start):'',r.mode==='work'?time(r.end):'',r.mode==='work'?r.rest:'',c.actual,c.delta,acc]})}
function exportSheets(source=records){const rows=exportRows(source),groups=new Map();for(const row of rows){const m=row[0].slice(0,7);if(!groups.has(m))groups.set(m,[]);groups.get(m).push(row)}
 const summary=[['年月','記録件数','実働（分）','残業増減（分）','累計（分）']];let acc=0;
 for(const [m,rs] of groups){const delta=rs.reduce((n,r)=>n+r[8],0);acc+=delta;summary.push([m,rs.length,rs.reduce((n,r)=>n+r[7],0),delta,acc])}
 return [{name:'月別集計',rows:summary},...[...groups].map(([m,rs])=>({name:m.slice(0,4)+'年'+Number(m.slice(5))+'月',rows:[exportHeader,...rs]}))];
}
function csvText(rows){const q=v=>'"'+String(v??'').replace(/"/g,'""')+'"';return '\ufeff'+rows.map(r=>r.map(q).join(',')).join('\r\n')+'\r\n'}
$('exportCsv').onclick=()=>{download(new Blob([csvText([exportHeader,...exportRows()])],{type:'text/csv;charset=utf-8'}),'flex-kintai-'+today()+'.csv');notify('CSVを書き出しました')};
$('exportXlsx').onclick=()=>{try{download(XlsxExport.build(exportSheets()),'flex-kintai-'+today()+'.xlsx');notify('Excelを書き出しました')}catch(e){notify('Excelの出力に失敗しました')}};
function mergeImport(incoming,skipped=0){const keys=Object.keys(incoming),conflicts=keys.filter(k=>records[k]).length;if(!keys.length)throw Error('取り込める勤怠記録がありませんでした。');if(!confirm(keys.length+'件を取り込みます。'+(conflicts?'同じ日付の'+conflicts+'件は上書きします。':'既存の他の日付は保持します。')+' よろしいですか？'))return;if(persist({...records,...incoming})){loadDay(selected);updateHero();$('recordCount').textContent='保存済み：'+Object.keys(records).length+'件';$('dataMsg').textContent=keys.length+'件を取り込みました。'+(skipped?' 無効・未完成の行を'+skipped+'件スキップしました。':'');notify('取り込み完了')}}
$('importJson').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const j=JSON.parse(await f.text());if(j.version!==1||!j.records||typeof j.records!=='object')throw Error('バックアップ形式が正しくありません。');const incoming={};let skipped=0;for(const [k,v] of Object.entries(j.records)){if(validateRecord(k,v))incoming[k]=v;else skipped++}mergeImport(incoming,skipped)}catch(err){$('dataMsg').textContent=err.message}finally{e.target.value=''}};
// Read ordinary XLSX ZIP containers locally, including shared and inline strings.
async function unzip(file){const data=new Uint8Array(await file.arrayBuffer()),v=new DataView(data.buffer),u16=p=>v.getUint16(p,true),u32=p=>v.getUint32(p,true);let p=data.length-22;while(p>=Math.max(0,data.length-65557)&&u32(p)!==0x06054b50)p--;if(p<0||u32(p)!==0x06054b50)throw Error('有効なExcelファイルではありません。');let at=u32(p+16),count=u16(p+10);const files={},dec=new TextDecoder();for(let i=0;i<count;i++){if(u32(at)!==0x02014b50)throw Error('Excelの形式を読み込めません。');const method=u16(at+10),size=u32(at+20),nameLen=u16(at+28),extra=u16(at+30),comment=u16(at+32),local=u32(at+42),name=dec.decode(data.subarray(at+46,at+46+nameLen));at+=46+nameLen+extra+comment;if(!/\.xml$|\.rels$/.test(name))continue;const start=local+30+u16(local+26)+u16(local+28),block=data.slice(start,start+size);if(method===0)files[name]=dec.decode(block);else if(method===8){const ds=new DecompressionStream('deflate-raw');files[name]=await new Response(new Blob([block]).stream().pipeThrough(ds)).text()}else throw Error('非対応の圧縮形式です。')}return files}
function xml(s){return new DOMParser().parseFromString(s||'','application/xml')}
const tags=(root,name)=>Array.from(root.getElementsByTagNameNS('*',name)), nodeText=(node,name)=>tags(node,name)[0]?.textContent||'';
function readRows(doc,shared){return tags(doc,'row').map(row=>{const cells={};for(const c of tags(row,'c')){const col=(c.getAttribute('r')||'').match(/^[A-Z]+/)?.[0],t=c.getAttribute('t'),v=nodeText(c,'v');if(!col)continue;cells[col]=t==='s'?shared[Number(v)]||'':t==='inlineStr'?tags(c,'t').map(x=>x.textContent).join(''):t==='n'||!t?(v!==''?Number(v):''):v;}return cells})}
function excelDate(v,yr,mo){if(typeof v==='number'){if(v>=25569)return new Date(Math.round((v-25569)*86400000)).toISOString().slice(0,10);if(v>=1&&v<=31)return yr+'-'+pad(mo)+'-'+pad(v)}const s=String(v||'').trim();let m=s.match(/^(\d{4})[\/年-](\d{1,2})[\/月-](\d{1,2})/);if(m)return m[1]+'-'+pad(+m[2])+'-'+pad(+m[3]);m=s.match(/^(\d{1,2})[\/月](\d{1,2})/);if(m)return yr+'-'+pad(+m[1])+'-'+pad(+m[2]);m=s.match(/^(\d{1,2})(?:日|\s|\(|（|$)/);return m?yr+'-'+pad(mo)+'-'+pad(+m[1]):''}
function parseTime(v){if(typeof v==='number')return v>=0&&v<1?Math.round(v*1440):NaN;const m=String(v||'').trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);return m?Number(m[1])*60+Number(m[2]):NaN}
function parseRest(v){if(v===''||v==null)return 60;if(typeof v==='number')return v>0&&v<1?Math.round(v*1440):Math.round(v);const t=String(v).trim();if(/^\d+(?:\.\d+)?(?:分)?$/.test(t))return Math.round(parseFloat(t));return parseTime(t)}
async function readExcel(file){const fs=await unzip(file),book=xml(fs['xl/workbook.xml']),rels=xml(fs['xl/_rels/workbook.xml.rels']),targets={};for(const r of tags(rels,'Relationship'))targets[r.getAttribute('Id')]=r.getAttribute('Target');const shared=tags(xml(fs['xl/sharedStrings.xml']),'si').map(si=>tags(si,'t').map(t=>t.textContent).join('')),incoming={};let skipped=0;for(const s of tags(book,'sheet')){const name=s.getAttribute('name')||'',monthMatch=name.match(/(\d{1,2})月$/);if(!monthMatch)continue;const mo=+monthMatch[1];if(mo<1||mo>12)continue;const ymatch=name.match(/(20\d{2})/),yr=ymatch?+ymatch[1]:2026;const id=s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id')||s.getAttribute('r:id'),target=targets[id];if(!target)continue;const path=target.startsWith('/')?target.slice(1):'xl/'+target.replace(/^\.\//,'');const rows=readRows(xml(fs[path]),shared);let headerIndex=-1,cols={};for(let i=0;i<rows.length;i++){const entries=Object.entries(rows[i]);const find=re=>entries.find(([_,v])=>re.test(String(v).trim()))?.[0];const date=find(/^日付$|^日$/),start=find(/出勤|始業/),end=find(/退勤|終業/),rest=find(/休憩/),mode=find(/勤務区分|勤怠区分/);if(date&&start&&end){headerIndex=i;cols={date,start,end,rest,mode};break}}if(headerIndex<0)continue;for(const row of rows.slice(headerIndex+1)){const date=excelDate(row[cols.date],yr,mo);if(!validDate(date))continue;const a=row[cols.start],b=row[cols.end],r=row[cols.rest];const explicit=String(row[cols.mode]??'').trim();if((a===''||a==null)&&(b===''||b==null)&&!explicit)continue;let rec=defaults();const mode=explicit||String(a).trim();if(/フレ休|フレックス休/.test(mode))rec.mode='flex';else if(/有休|有給/.test(mode))rec.mode='paid';else if(/^(休日|公休)$/.test(mode))rec.mode='off';else{rec.start=parseTime(a);rec.end=parseTime(b);rec.rest=parseRest(r)}if(validateRecord(date,rec))incoming[date]=rec;else skipped++}}return {incoming,skipped}}
$('importExcel').onchange=async e=>{const f=e.target.files[0];if(!f)return;$('dataMsg').textContent='Excelを読み込み中…';try{const {incoming,skipped}=await readExcel(f);$('dataMsg').textContent='';mergeImport(incoming,skipped)}catch(err){$('dataMsg').textContent='取り込みできませんでした：'+err.message}finally{e.target.value=''}};
loadDay(selected);updateHero();if(!storageOK)notify('以前のデータを読み込めませんでした。バックアップを確認してください。');

