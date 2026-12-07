'use strict';

const $ = id => document.getElementById(id);
const DAY = 86400000;
const storageKey = 'civiltrack.v1';
const labels = { done: '已完成', late: '已延遲', active: '進行中', pending: '未開工', key: '里程碑' };
const taipei = new Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Taipei', year:'numeric', month:'2-digit', day:'2-digit'});
const day = iso => Date.parse(iso + 'T00:00:00Z') / DAY;
const iso = number => new Date(number * DAY).toISOString().slice(0, 10);
const today = () => day(taipei.format(new Date()));
const end = item => day(item.start) + (item.days || 1) - 1;
const overdue = (item, now) => item.kind === 'task' && item.progress !== 100 ? Math.max(0, now - end(item)) : 0;

function status(item, now) {
  if (item.kind === 'key') return 'key';
  if (item.progress === 100) return 'done';
  if (overdue(item, now)) return 'late';
  if (!item.started && item.progress === 0) return 'pending';
  return 'active';
}

function demo() {
  const tasks = [
    ['整地放樣',-104,12,'青嶺土木',100], ['基礎開挖',-92,14,'青嶺土木',100],
    ['基礎結構',-78,23,'北川營造',100], ['地下室結構',-55,26,'北川營造',100],
    ['地上層結構',-29,24,'北川營造',92], ['機電管線',-17,45,'晟原機電',46],
    ['屋頂防水',5,16,'禾立防水',0], ['室內裝修',18,30,'沐石工程',0],
    ['竣工驗收',49,10,'北川營造',0]
  ].map(([name,offset,days,vendor,progress],id) => ({
    id: String(id), kind:'task', name, start:iso(today()+offset), days, vendor, progress, started:progress>0
  }));
  const keys = [['開工',-104],['上樑典禮',7],['竣工驗收',58]].map(([name,offset],id) => ({
    id:'m'+id, kind:'key', name, start:iso(today()+offset)
  }));
  return { name:'青澄市民活動中心新建工程', items:[...tasks,...keys] };
}

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (typeof saved?.name === 'string' && Array.isArray(saved.items)) return saved;
  } catch {
    $('notice').textContent = '無法讀取本機資料，已載入示範工程。';
  }
  const initial = demo();
  save(initial);
  return initial;
}

function save(value) {
  try {
    localStorage.setItem(storageKey,JSON.stringify(value));
    $('notice').textContent = '';
  } catch {
    $('notice').textContent = '瀏覽器無法儲存資料，請先匯出 CSV。';
  }
}

const project = load();
const element = (tag, text, className) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
};
const svg = (tag, attrs, text) => {
  const node = document.createElementNS('http://www.w3.org/2000/svg',tag);
  Object.entries(attrs).forEach(([key,value]) => node.setAttribute(key,value));
  if (text !== undefined) node.textContent = text;
  return node;
};

function renderChart(items, now) {
  if (!items.length) {
    $('chart').replaceChildren(element('p','目前沒有符合條件的紀錄。','heading'));
    return;
  }
  // Diagram Design Gantt guide: align a label column with a left-to-right time scale and 40 px rows.
  const left = 206, top = 50, row = 40, chartWidth = 820, width = 1046;
  const first = Math.min(now,...project.items.map(item => day(item.start))) - 3;
  const last = Math.max(now,...project.items.map(end)) + 4;
  const x = date => left + (date-first)*chartWidth/(last-first);
  const height = top + items.length*row + 8;
  const graph = svg('svg',{viewBox:[0,0,width,height].join(' '),role:'img','aria-labelledby':'chartTitle chartDesc'});
  graph.append(svg('title',{id:'chartTitle'},'施工進度甘特圖'),svg('desc',{id:'chartDesc'},'以日期表示工項起訖與里程碑。虛線標示今日，完整資料可在下方明細表查閱。'));
  const palette = {done:['#d6efe3','#187653'],active:['#d9e9fd','#1756a7'],late:['#fae0e4','#af3041'],pending:['#e8edf3','#586a80']};
  items.forEach((item,i) => {
    const y = top+i*row;
    graph.append(svg('rect',{x:0,y,width,height:row,fill:i%2?'#f6f9fc':'#fff'}));
    graph.append(svg('text',{x:16,y:y+25,fill:status(item,now)==='late'?'#af3041':'#172944','font-size':13,'font-weight':650},item.name.length>13?item.name.slice(0,12)+'…':item.name));
  });
  const tickStep = Math.max(7,Math.ceil((last-first)/70)*7);
  for(let date=first;date<=last;date+=tickStep) {
    graph.append(svg('line',{x1:x(date),x2:x(date),y1:top,y2:height-8,stroke:'#dfe6ef'}));
    const nearRightEdge = x(date) > width - 43;
    graph.append(svg('text',{x:x(date)+(nearRightEdge?-3:3),y:36,fill:'#52647c','font-size':11,'text-anchor':nearRightEdge?'end':'start'},iso(date).slice(5).replace('-','/')));
  }
  graph.append(svg('text',{x:16,y:36,fill:'#52647c','font-size':12},'工項／里程碑'));
  graph.append(svg('line',{x1:x(now),x2:x(now),y1:top-5,y2:height-8,stroke:'#284f81','stroke-width':2,'stroke-dasharray':'5 4'}));
  graph.append(svg('text',{x:x(now),y:19,fill:'#284f81','font-size':12,'text-anchor':'middle','font-weight':700},'今日'));
  items.forEach((item,i) => {
    const start = x(day(item.start)), y = top+i*row+row/2, state = status(item,now);
    const mark = item.kind === 'key'
      ? svg('path',{d:'M '+start+' '+(y-8)+' l 8 8 -8 8 -8 -8 z',fill:'#d7a03a',stroke:'#875704'})
      : svg('rect',{x:start,y:y-12,width:Math.max(1,x(end(item)+1)-start),height:24,rx:4,fill:palette[state][0],stroke:palette[state][1]});
    mark.append(svg('title',{},item.name+'｜'+item.start+(item.kind==='task'?' ～ '+iso(end(item))+'｜'+item.progress+'%｜'+labels[state]:'')));
    graph.append(mark);
  });
  $('chart').replaceChildren(graph);
}

function render() {
  const now=today(), tasks=project.items.filter(item=>item.kind==='task');
  const total=tasks.reduce((sum,item)=>sum+item.days,0);
  const progress=total?Math.round(tasks.reduce((sum,item)=>sum+item.days*item.progress,0)/total):0;
  const counts=kind=>tasks.filter(item=>status(item,now)===kind).length;
  $('project').textContent=project.name;
  $('today').textContent='今日 '+iso(now)+'（台灣時間）';
  const cards=[['整體進度',progress+'%'],['已完成工項',counts('done')+' / '+tasks.length],['進行中工項',counts('active')+' 項'],['已延遲工項',counts('late')+' 項']];
  $('stats').replaceChildren(...cards.map(([label,value],i)=>{
    const box=element('div',undefined,'stat');
    box.append(element('span',label),element('strong',value,i===3&&counts('late')?'late':''));
    if(i===0) {
      const meter=element('progress');
      meter.max=100; meter.value=progress;
      meter.setAttribute('aria-label','依工期加權的整體進度');
      box.append(meter);
    }
    return box;
  }));
  const filter=$('filter').value;
  const visible=project.items.filter(item=>filter==='all'||status(item,now)===filter).sort((a,b)=>a.start.localeCompare(b.start)||(b.kind==='key')-(a.kind==='key'));
  renderChart(visible,now);
  $('rows').replaceChildren(...visible.map(item=>{
    const isTask=item.kind==='task', state=status(item,now);
    const tr=element('tr',undefined,state==='late'?'late-row':'');
    const values=[(isTask?'':'◆ ')+item.name,item.vendor||'—',item.start,isTask?item.days:'—',iso(end(item)),isTask?item.progress+'%':'—',labels[state],isTask?overdue(item,now)+' 天':'—'];
    values.forEach((value,i)=>tr.append(element('td',value,i===6?state:'')));
    const controls=element('td');
    const edit=element('button','修改'), remove=element('button','刪除');
    edit.setAttribute('aria-label','修改 '+item.name);
    remove.setAttribute('aria-label','刪除 '+item.name);
    edit.onclick=()=>openEditor(item.kind,item);
    remove.onclick=()=>{
      if(confirm('確定刪除「'+item.name+'」？')) {
        project.items=project.items.filter(candidate=>candidate.id!==item.id);
        persist();
      }
    };
    controls.append(edit,remove);
    tr.append(controls);
    return tr;
  }));
}

function persist() {
  save(project);
  render();
}

const form=$('editForm'), fields=form.elements;
let editing;
function openEditor(kind,item) {
  editing={kind,item};
  form.reset();
  const isTask=kind==='task', isProject=kind==='project';
  $('editTitle').textContent=isProject?'設定工程名稱':(item?'修改':'新增')+(isTask?'工項':'里程碑');
  $('startLabel').hidden=isProject;
  fields.start.disabled=isProject;
  $('taskFields').hidden=!isTask;
  ['vendor','days','progress','started'].forEach(name=>fields[name].disabled=!isTask);
  fields.name.value=isProject?project.name:item?.name||'';
  fields.start.value=item?.start||iso(today());
  fields.vendor.value=item?.vendor||'';
  fields.days.value=item?.days||1;
  fields.progress.value=item?.progress||0;
  fields.started.checked=item?.started||false;
  updatePlanned();
  $('editor').showModal();
}
function updatePlanned() {
  $('planned').textContent=fields.start.value&&fields.days.valueAsNumber>=1&&fields.days.valueAsNumber<=3650
    ? '預定完成 '+iso(day(fields.start.value)+fields.days.valueAsNumber-1):'';
}
form.addEventListener('input',updatePlanned);
form.addEventListener('submit',event=>{
  event.preventDefault();
  const name=fields.name.value.trim(), vendor=fields.vendor.value.trim(), {kind,item}=editing;
  if(!name || kind==='task'&&!vendor) {
    (name?fields.vendor:fields.name).focus();
    $('editTitle').textContent='請填寫名稱與必要欄位';
    return;
  }
  if(kind==='project') project.name=name;
  else {
    const entry={id:item?.id||globalThis.crypto?.randomUUID?.()||String(Date.now()),kind,name,start:fields.start.value};
    if(kind==='task') Object.assign(entry,{days:fields.days.valueAsNumber,vendor,progress:fields.progress.valueAsNumber,started:fields.started.checked});
    project.items=item?project.items.map(candidate=>candidate.id===item.id?entry:candidate):[...project.items,entry];
    if($('filter').value!=='all' && $('filter').value!==status(entry,today())) $('filter').value='all';
  }
  $('editor').close();
  persist();
});
$('cancel').onclick=()=>$('editor').close();
$('rename').onclick=()=>openEditor('project');
$('add').onclick=()=>openEditor('task');
$('addMilestone').onclick=()=>openEditor('key');
$('filter').onchange=render;
$('print').onclick=()=>print();
$('csv').onclick=()=>{
  const now=today();
  const records=[['工程名稱','類型','名稱','負責廠商','開始日期','工期天數','預定完成','完成百分比','狀態','逾期天數']];
  project.items.forEach(item=>records.push([project.name,item.kind==='task'?'工項':'里程碑',item.name,item.vendor??'',item.start,item.days??'',iso(end(item)),item.progress??'',labels[status(item,now)],item.kind==='task'?overdue(item,now):'']));
  const field=value=>{
    const raw=String(value);
    const safe=/^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(raw)?"'"+raw:raw;
    return '"'+safe.replaceAll('"','""')+'"';
  };
  const url=URL.createObjectURL(new Blob(['\uFEFF'+records.map(record=>record.map(field).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
  const a=element('a');
  a.href=url; a.download='CivilTrack-工程進度.csv'; a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
};
render();

