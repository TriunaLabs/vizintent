import { createVizIntent, specify, checkContrast, parseRules } from '../skills/vizintent/scripts/api.mjs'
import { goalBars, goalRequest } from '../examples/goal-bars.mjs'
import './review.css'

const rules = [{id:'team.row-limit',metric:'rows',op:'gt',value:3,severity:'warning',
  message:'This report allows up to three rows.',fix:'Filter the records or revise the team limit.'}]
const anchors = {'1.1.1':'non-text-content','1.3.1':'info-and-relationships','1.4.1':'use-of-color','1.4.3':'contrast-minimum','1.4.11':'non-text-contrast','2.4.2':'page-titled','3.1.1':'language-of-page'}
const pretty = v=>JSON.stringify(v,null,2)
const download = (value,name,type='application/json')=>{
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([value],{type}))
  a.download='vizintent-'+name
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1500)
}
export function reviewRequest(request,example=false){
  review(specify(request),request.rows,example)
}

export function review(initial,records,example=false){
  document.getElementById('quality')?.close()
  const engine=createVizIntent()
  engine.registerVisualization(goalBars)
  const panel=document.createElement('dialog')
  panel.id='quality'
  panel.setAttribute('aria-labelledby','qualityHeading')
  panel.innerHTML=`
    <div class="row modalHead">
      <h2 id="qualityHeading">Visualization review</h2>
      <button class="square" id="dismissReview" aria-label="Close review">×</button>
    </div>
    <div class="reviewBody">
      <div class="reviewSource">
        <div class="reviewToggle" role="group" aria-label="Review source">
          <button id="original">Current visual</button>
          <button id="demoPlugin">Goal Bars plugin</button>
        </div>
        <div class="reviewFigure">
          <p class="kicker" id="reviewMeta"></p><h3 id="reviewTitle"></h3>
          <div id="reviewPreview"></div>
          <p id="reviewReason"></p>
        </div>
        <div id="pluginOptions">
          <div class="row"><h3>Selection rules</h3><a href="https://github.com/TriunaLabs/vizintent/blob/main/examples/goal-bars.mjs" target="_blank" rel="noopener">Plugin source ↗</a></div>
          <label><input type="checkbox" id="preferGoals" checked> Prefer Goal Bars when eligible</label>
          <label><input type="checkbox" id="includeGoal" checked> Include the Goal field</label>
          <label class="row" for="editGoal"><span>North store goal</span><input id="editGoal" type="range" min="30" max="160" value="90"><output for="editGoal" id="goalNumber">90</output></label>
          <p id="eligibility" role="status"></p>
        </div>
        <div id="reviewDescriptions">
          <h3>Text alternative</h3>
          <strong id="reviewShort"></strong><p id="reviewLong"></p>
        </div>
        <div class="reviewTools">
          <button id="reviewDownload" class="primary">Download report</button>
          <button id="reviewPlan">Save spec</button><button id="reviewSVG">Save SVG</button>
        </div>
      </div>
      <div class="reviewResults">
        <div class="reviewTabs" role="group" aria-label="Review tools">
          <button data-tool="findings">Findings</button>
          <button data-tool="contrast">Contrast</button>
          <button data-tool="rules">Custom rules</button>
        </div>
        <div id="tally" role="status"></div>
        <div id="review-findings">
          <p id="scopeNote"></p>
          <div id="reviewList"></div>
        </div>
        <div id="review-contrast" hidden>
          <h3>WCAG contrast calculator</h3>
          <p>Choose an adjacent pair from your visual. The calculator tests this sample independently of the chart.</p>
          <div class="reviewColors">
            <label>Foreground<input type="color" id="foreground" value="#14745d"><span id="fgCode"></span></label>
            <label>Background<input type="color" id="background" value="#ffffff"><span id="bgCode"></span></label>
          </div>
          <label>Element<select id="pairType">
            <option value="text">Normal text · 4.5 to 1</option>
            <option value="large-text">Large text · 3 to 1</option>
            <option value="graphic">Essential graphic · 3 to 1</option>
          </select></label>
          <div id="contrastSwatch" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
          <p role="status" id="contrastSummary"></p>
          <div class="reviewTools"><button id="lightGray">Try low contrast</button><button id="darkGreen">Reset colors</button></div>
          <p>Use large text only at 18 pt or larger, or at least 14 pt bold. Check backgrounds and opacity in context.</p>
        </div>
        <div id="review-rules" hidden>
          <h3>Team policy</h3>
          <p>Enable this example, then change the row limit or severity. Only JSON settings run here. The policy stays in this dialog.</p>
          <label><input type="checkbox" id="ruleOn"> Apply custom rules</label>
          <label for="policyText">Rule list · JSON</label>
          <textarea id="policyText" spellcheck="false"></textarea>
          <div class="reviewTools"><button id="resetPolicy">Reset</button><button id="savePolicy">Save rules</button>
          <a href="https://github.com/TriunaLabs/vizintent/blob/main/docs/QUALITY.md" target="_blank" rel="noopener">Rule guide ↗</a></div>
          <p role="status" id="policySummary"></p>
        </div>
        <p id="reviewError" role="alert"></p>
        <p class="reviewFooter">WCAG 2.2 checks cover specific features. Review the final visualization in context before publishing.</p>
      </div>
    </div>`
  const $ = id=>panel.querySelector('#'+id)
  const text = (id,v)=>{$(id).textContent=v}
  const create = (tag,label)=>{const n=document.createElement(tag);n.textContent=label;return n}
  const tabs=panel.querySelectorAll('[data-tool]')
  const select=tool=>tabs.forEach(b=>{
    const active=b.dataset.tool===tool
    b.setAttribute('aria-pressed',String(active))
    $('review-'+b.dataset.tool).hidden=!active
  })
  tabs.forEach(b=>b.onclick=()=>select(b.dataset.tool))
  select('findings')
  $('policyText').value=pretty(rules)
  let plan,report,svg,removePreference
  function findings(){
    const list=$('reviewList')
    list.replaceChildren()
    $('tally').replaceChildren(...['error','warning','review'].map(key=>{
      const n=report.summary[key],name=key==='review'?'to review':key+(n===1?'':'s')
      const chip=create('span',n+' '+name)
      chip.className=n?key:''
      return chip
    }))
    text('scopeNote',report.artifact==='none'?'Metadata review · bind records to check the rendered output.':
      'Checked the plan, records and standalone HTML, including its SVG.')
    const rank={error:0,warning:1,review:2}
    for(const f of [...report.findings].sort((a,b)=>rank[a.severity]-rank[b.severity])){
      const item=document.createElement('div')
      item.className='finding '+f.severity
      const heading=create('strong',f.message)
      if(f.criterion){
        const a=create('a','WCAG '+f.criterion+' ↗')
        a.href='https://www.w3.org/WAI/WCAG22/Understanding/'+anchors[f.criterion]+'.html'
        a.target='_blank'
        a.rel='noopener'
        heading.append(a)
      }
      item.append(create('span',f.severity+' · '+f.id),heading,create('p',f.fix))
      list.append(item)
    }
  }
  function update(){
    let rows=records
    plan=initial
    $('original').setAttribute('aria-pressed',String(!example))
    $('demoPlugin').setAttribute('aria-pressed',String(example))
    $('pluginOptions').hidden=!example
    $('reviewDescriptions').hidden=example
    const controls=['reviewPlan','reviewSVG','reviewDownload','savePolicy']
    text('reviewError','')
    try {
      removePreference?.()
      if(example){
        rows=structuredClone(goalRequest.data)
        rows[0].Goal=Number($('editGoal').value)
        text('goalNumber',rows[0].Goal)
        const fields={...goalRequest.fields}
        const include=$('includeGoal').checked
        $('editGoal').disabled=!include
        if(!include){
          delete fields.target
          for (const row of rows) delete row.Goal
        }
        if($('preferGoals').checked)removePreference=engine.registerPreference({
          id:'team.goals',family:'charts',prefer:goalBars.id,reason:'Show each store’s goal on the same scale as its orders.'
        })
        const width=Math.max(300,Math.round($('reviewPreview').clientWidth))
        plan=engine.specify({...goalRequest,fields,data:rows,width})
        text('eligibility',!include?'Missing Goal. The base selector compares orders by store.':
          plan.plugin?'The plugin has all three required fields.':'The plugin is eligible as an alternative. The default ranking applies.')
      }
      text('reviewMeta',[plan.plugin?'Goal Bars · plugin':plan.visualization.id.replaceAll('-',' '),rows?rows.length+' rows':'Metadata only'].join(' · '))
      text('reviewTitle',plan.visualization.title)
      text('reviewReason',plan.decision.reasons[0].replace(/^team\.goals — /,''))
      text('reviewShort',plan.accessibility.shortDescription)
      text('reviewLong',plan.accessibility.longDescription)
      if(rows){
        svg=engine.render(plan,rows)
        const graphic=new DOMParser().parseFromString(svg,'image/svg+xml').documentElement
        if(graphic.localName!=='svg')throw Error('Invalid SVG.')
        $('reviewPreview').replaceChildren(document.importNode(graphic,true))
      }else text('reviewPreview',plan.accessibility.shortDescription)
      const pair={foreground:$('foreground').value,background:$('background').value,role:$('pairType').value}
      const result=checkContrast(pair)
      text('fgCode',pair.foreground)
      text('bgCode',pair.background)
      const swatch=$('contrastSwatch')
      swatch.style.background=pair.background
      swatch.style.color=pair.foreground

      text('contrastSummary',result.ratio.toFixed(3)+' : 1 · '+(result.passes?'Meets':'Below')+' the '+result.minimum+' : 1 threshold')
      const policies=parseRules(JSON.parse($('policyText').value))
      report=engine.lint(plan,rows,{contrast:[pair],rules:$('ruleOn').checked?policies:[]})
      findings()
      const n=report.findings.filter(f=>f.category==='custom').length
      text('policySummary',$('ruleOn').checked?n+' custom finding'+(n===1?'':'s')+'. Check Findings for details.':'No custom rules active.')
      for(const id of controls)$(id).disabled=false
      $('reviewSVG').disabled=!rows
    }catch(e){
      for(const id of controls)$(id).disabled=true
      text('reviewError',e.issues?.[0]?.message??e.message)
      text('policySummary','')
      text('scopeNote','')
      text('reviewList','')
      text('tally','Review paused. Check the inputs.')
    }
  }
  $('dismissReview').onclick=()=>panel.close()
  panel.onclose=()=>panel.remove()
  $('original').onclick=()=>{example=false;update()}
  $('demoPlugin').onclick=()=>{example=true;update()}
  $('lightGray').onclick=()=>{$('foreground').value='#aaaaaa';$('background').value='#ffffff';update()}
  $('darkGreen').onclick=()=>{$('foreground').value='#14745d';$('background').value='#ffffff';update()}
  $('reviewDownload').onclick=()=>download(pretty(report),'review.json')
  $('reviewPlan').onclick=()=>download(engine.serialize(plan),'spec.json')
  $('reviewSVG').onclick=()=>download(svg,'review.svg','image/svg+xml')
  $('resetPolicy').onclick=()=>{$('policyText').value=pretty(rules);update()}
  $('savePolicy').onclick=()=>download($('policyText').value,'rules.json')
  panel.oninput=update
  document.body.append(panel)
  panel.showModal()
  update()
  const resize=new ResizeObserver(()=>{
    if(example && panel.open && plan?.layout.width!==Math.max(300,Math.round($('reviewPreview').clientWidth)))update()
  })
  resize.observe($('reviewPreview'))
  panel.addEventListener('close',()=>resize.disconnect(),{once:true})
}
