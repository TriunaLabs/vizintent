import { sample } from './model.mjs'

export const diagramForms={}
export const diagramSamples=[]
const systems='Systems & software',work='Workflows',structure='Structures & space',
  planning='Planning & people',values='Measures & comparisons',data='Data platforms'
const steps=[['Collect',1,'Desk'],['Check',2,'Stock'],['Pack',3,'Stock'],['Send',4,'Courier']]
const services=[['Portal','Orders'],['Orders','Stock'],['Orders','Billing']]
const tree=[['Studio','Research'],['Studio','Design'],['Design','Print']]
const cross=[['East','Web',42],['East','Desk',13],['West','Web',36],['West','Desk',27]]
const scores=[['Oak',4,3,5,4],['Pine',3,5,3,2],['Elm',5,4,4,3]]
const terms=[['East',43],['West',32],['South',16],['North',9]]
const time=[['Jan',42],['Feb',29],['Mar',37],['Apr',52],['May',48]]
// The lead type uses all columns plus its stated assumptions. Optional
// projections express which simpler questions survive when a field is removed.
function add(id,group,title,subject,keys,rows,why,watch,extra='',alternatives='',reference=id){
  const requires=[...keys.split(' '),...extra.split(' ').filter(Boolean).map(k=>'+'+k)]
  diagramForms[id]={title,why,watch,reference}
  diagramSamples.push(sample(id,group,subject,keys,rows,requires.join(',')+':'+id+' '+alternatives))
}

add('architecture',systems,'Architecture','Connected software components','component peer interface',services.map(([a,b])=>[a,b,'API']),
  'Links identify which components interact. Interface names can describe the connections.','Separate runtime connections from ownership.',
  '')
add('architecture-delta',systems,'Architecture delta','Connections before and after a change','component before after',[['Portal','Orders','Gateway'],['Orders','Stock','Stock'],['Billing','Mail','Queue']],
  'Stable component names anchor two views so readers can trace the changed connections.','Match component IDs before describing additions or removals.',
  'compare','component,after:architecture')
add('it-state',systems,'IT current-state','Existing tools by department','department system use',[['Sales','CRM','Leads'],['Sales','Sheets','Quotes'],['Service','Desk','Support']],
  'Grouping tools by department makes parallel systems and handoffs visible.','Date the inventory and distinguish planned changes from installed tools.',
  '','department,system:nested')
add('flowchart',work,'Flowchart','Decisions with named outcomes','from to condition',[['Review','Pack','Approved'],['Review','Revise','Incomplete'],['Revise','Review','Ready']],
  'Conditions determine which outgoing path a reader follows.','Label every branch, including the exception path.',
  'branches','')
add('sequence',systems,'Sequence','Ordered messages between actors','sender receiver message order',[
  ['Reader','Desk','Request',1],['Desk','Shelf','Reserve',2],['Shelf','Desk','Held',3],['Desk','Reader','Confirm',4]],
  'Actor columns identify participants. Order fixes the position of each message along their lifelines.','Preserve ordering and identify asynchronous replies.',
  '','sender,receiver,message:data-flow sender,receiver:architecture')
add('state',work,'State machine','Rules for changing state','from to trigger guard',[['Draft','Review','Submit','Complete'],['Review','Draft','Return','Edits'],['Review','Live','Approve','Signed']],
  'Current state, trigger and guard specify which transitions a policy permits.','Observed events alone cannot establish everything the policy allows.',
  'policy','from,to,guard,+branches:flowchart')
add('er',systems,'ER / data model','Entities and cardinality','entity attribute related multiplicity',[['Reader','name','Loan','1 to many'],['Loan','due','Book','many to 1'],['Book','isbn','Author','many to many']],
  'Entities, attributes and relationship counts define a conceptual data model.','Distinguish optional participation from one required link.')
add('steps',work,'Steps','An ordered method','step order',steps.map(r=>r.slice(0,2)),
  'A number gives each action one definite place in a short method.','Use branches if an action depends on a decision.')
add('timeline',planning,'Timeline','Milestones on specific dates','event date',[['Brief','2026-02-03'],['Test','2026-02-21'],['Launch','2026-04-08']],
  'A date anchors each event to a shared calendar.','Label uneven gaps if the display compresses time.')
add('git-graph',systems,'Git graph','Commits and merge parents','commit parent branch',[['r2','r1','main'],['r3','r1','fix'],['r4','r2','main'],['r4','r3','main']],
  'Commit IDs and parent links reveal divergence and the merge back to the main branch.','A merge has more than one parent. Keep both edges.',
  'dependency','commit,parent,+dependency:dependency')
add('swimlane',work,'Swimlane','Work handed between owners','step order owner',steps,
  'The owner chooses the lane and the order locates each handoff.','Use consistent owner names across steps.',
  '','step,order:steps')
add('quadrant',planning,'Quadrant','Initiatives by effort and impact','initiative effort impact',[['Guide',2,8],['Portal',8,9],['Audit',6,3],['Labels',3,4]],
  'Two numeric ratings and agreed cutoffs place options into four decision regions.','Explain why the thresholds belong where they are.',
  'bands','effort,impact:scatter')
add('radar',values,'Radar / Spider','Teams rated on comparable criteria','team speed cost reach quality',scores,
  'Each team has the same four criteria and rating scale. The outline reveals its profile.','Changing axis order changes the profile shape.',
  'common','team,speed:bar')
add('polar',values,'Polar chart','A measure around a cycle','hour arrivals',[[0,3],[4,2],[8,26],[12,17],[16,32],[20,12]],
  'A repeating sequence sets angle while the magnitude sets radius.','Use a common radial origin and keep labels upright.',
  'cycle','hour,arrivals:line,bar')
add('loop',work,'Loop','A cycle with a feedback step','step order',[['Plan',1],['Make',2],['Review',3],['Learn',4]],
  'The final action feeds the next round, so closing the path carries meaning.','Identify what changes on each pass.',
  'loop','step,order:steps')
add('nested',structure,'Nested','Scopes within scopes','site room zone',[['East','Lab','Wet'],['East','Lab','Dry'],['East','Office','Desk'],['West','Hall','Entry']],
  'Each successive column identifies a smaller scope within its parent.','A shared child requires links between containers.',
  'nested','site,room:tree')
add('tree',structure,'Tree','Parent and child relationships','parent child',tree,
  'A single parent for each child creates a branching structure with a clear root.','Check for cycles and children with multiple parents.',
  'nested','')
add('org-chart',planning,'Org chart','Roles and their managers','manager report',tree,
  'Reporting lines determine who answers to whom. Levels show distance from the lead.','Use dotted lines for secondary reporting relationships.',
  'reporting','manager,report,+nested:tree')
add('layers',structure,'Layer stack','Levels of a system','level layer',[[1,'Interface'],[2,'Logic'],[3,'Storage']],
  'Ordering abstractions by level shows what each layer rests on.','Layer position describes structure. It does not determine execution time.',
  'levels')
add('exploded',structure,'Exploded axonometric','Parts along an assembly axis','part level thickness',[['Cover',1,2],['Display',2,5],['Frame',3,6],['Base',4,3]],
  'A common axis and assembly levels let readers align the separated parts.','Keep the viewing angle fixed and distinguish separation from thickness.',
  '','level,part:layers')
add('axonometric-plan',structure,'Axonometric plan','Rooms with spatial footprints','room x y width depth',[['Lobby',0,0,5,4],['Depot',5,0,3,4],['Studio',0,4,8,5]],
  'Plan coordinates and dimensions describe how rooms fit together on one level.','Verify units and orientation before using distances.',
  '','x,y:scatter')
add('venn',structure,'Venn','Overlapping memberships','item set',[['Elm','Park'],['Oak','Park'],['Oak','Hill'],['Ash','Hill']],
  'Repeated item IDs identify the overlap between the two groups.','Label intersection counts. Circle area in this sketch is illustrative.',
  'overlap')
add('pyramid',values,'Pyramid / funnel','Counts through successive stages','stage order count',[['Visit',1,100],['Trial',2,62],['Join',3,23]],
  'Ordered stages and decreasing counts show how much remains at each step.','Confirm that all stages track the same cohort.',
  '','stage,count:bar stage,order:steps')
add('bar',values,'Bar chart','One amount for each region','region amount',terms,
  'A single length for each label makes differences readable from a shared baseline.','Use a zero baseline for the bars.')
add('waterfall',values,'Waterfall','A starting balance and signed changes','item order delta',[['Opening',1,100],['Sales',2,32],['Fees',3,-16],['Returns',4,-7]],
  'Each contribution starts where the previous balance ended, explaining the net change.','Mark the opening balance and any intermediate totals.',
  '','item,delta:bar')
add('treemap',values,'Treemap','Proportions within departments','department team amount',cross,
  'Grouping rectangles by department and sizing leaves by amount shows which teams contribute most.','Compare the smallest groups with bars when precision matters.',
  'parts','department,team,amount:heatmap')
add('heatmap',values,'Heatmap','Two classifications and a value','region channel amount',cross,
  'Each region and channel pair selects a cell. Its color represents the recorded amount.','Separate missing combinations from zero values.')
add('line',values,'Line chart','An ordered numeric series','month value',time,
  'An ordered axis joins successive observations to show movement.','Leave a gap when the reading is unknown.',
  'order','month,value:bar')
add('gantt',planning,'Gantt','Tasks with date intervals','task start end',[['Write','2026-02-01','2026-02-06'],['Test','2026-02-04','2026-02-09'],['Ship','2026-02-10','2026-02-12']],
  'A start and end define a horizontal interval for each task. Overlap reveals concurrency.','A time overlap does not prove a dependency.',
  '','task,start:timeline')
add('scatter',values,'Scatter plot','A pair of numeric coordinates','hours cost',[[2,33],[4,48],[5,30],[7,64],[9,83],[10,71]],
  'Two numeric positions locate each observation, revealing association and unusual points.','Check for overplotting before drawing conclusions.')

add('high-level',data,'High-level platform','Services inside a computing cluster','cluster service store',[['West','Jobs','Lake'],['West','Reports','Mart'],['East','Queries','Lake']],
  'The cluster sets the boundary while services and stores identify the main platform components.','Keep low-level ports in a deployment view.',
  '','service,store:architecture')
add('process',work,'Process','Steps with owners and outputs','step order owner output',steps.map((r,i)=>[...r,['Order','Check','Box','Receipt'][i]]),
  'Ordered actions and named outputs explain what passes from one actor to the next.','Record the artifact at each handoff.',
  '','step,order,owner:swimlane step,order:steps')
add('medallion',data,'Medallion','Data tiers and quality controls','level tier check audience',[[1,'Bronze','Recorded','Ingest'],[2,'Silver','Cleaned','Analysts'],[3,'Gold','Certified','Reports']],
  'Data changes quality and audience as it passes through successive storage tiers.','State the test that earns a promotion between tiers.',
  '','level,tier:layers')
add('data-flow',data,'Data flow','Payloads passed between roles','sender receiver payload',[['Reader','Desk','Request'],['Desk','Store','Ticket'],['Store','Reader','Notice']],
  'A named payload on each directed edge specifies what moves between participants.','Describe the information being sent separately from control signals.',
  '','sender,receiver:architecture')
add('dp-integration',data,'DP integration','Sources, platform and consumers','source core consumer',[['Web','Lake','Reports'],['POS','Lake','Finance'],['CRM','Lake','Reports']],
  'A shared middle system brings multiple sources together and distributes outputs.','Separate ingestion and delivery directions.',
  '','source,core:architecture')
add('dp-security-matrix',data,'DP security matrix','Permissions by role and resource','role resource access',[['Analyst','Mart','Read'],['Analyst','Raw','Deny'],['Service','Raw','Write'],['Service','Mart','Read']],
  'Role and resource locate each cell. Its label specifies which operation is permitted.','Leave unverified entries unknown. Check explicit denials.',
  'rules')
add('sankey',values,'Sankey','Transfers that split and merge','source target amount',[['Dock','Hub',30],['Rail','Hub',40],['Hub','Shop',45],['Hub','Store',25]],
  'A measured amount gives each connection a width, revealing how the total splits.','Check the incoming and outgoing amounts at each junction.',
  'flow','source,target,amount:heatmap')
add('fishbone',work,'Fishbone','Candidate causes of one effect','effect group cause',[['Delay','Tools','Queue'],['Delay','Tools','Printer'],['Delay','People','Handoff'],['Delay','Travel','Traffic']],
  'All branches converge on the same effect. Categories organize the possible causes.','Evidence is needed before attributing a cause.',
  'cause','group,cause:tree')
add('wardley',planning,'Wardley map','User needs and component maturity','need component visibility maturity dependsOn',[
  ['Book','Search',4,2,'Catalog'],['Book','Catalog',3,3,'Storage'],['Book','Storage',1,4,'Power']],
  'User visibility and maturity place each component. Dependency links expose the value chain.','Treat maturity as an assessment that can change.',
  'dependency','component,dependsOn,+dependency:dependency visibility,maturity:scatter')
add('kanban',planning,'Kanban','Work items by status and capacity','item status limit blocked',[['Guide','Ready',4,false],['Labels','Doing',2,true],['Search','Doing',2,false],['Index','Done',6,false]],
  'A status chooses a column for each work item. Limits and blockers show congestion.','Show active limits and identify blocked items explicitly.')
add('journey',planning,'User journey','Stages, actions and sentiment','stage order action mood',[['Find',1,'Search',3],['Join',2,'Register',2],['Try',3,'Explore',4],['Keep',4,'Save',5]],
  'The same person moves across ordered stages. A sentiment score identifies friction.','Document whose experience the sentiment reflects.',
  '','stage,order:steps order,mood:line')
add('service-blueprint',planning,'Service blueprint','Visible service and backstage work','stage order customer visible backstage',[
  ['Ask',1,'Request','Confirm','Log'],['Wait',2,'Track','Update','Check'],['Collect',3,'Accept','Deliver','Close']],
  'Aligned stages connect customer actions to visible responses and hidden operations.','Mark the boundary between what the customer sees and what stays backstage.',
  '','stage,order:steps')
add('deployment',systems,'Deployment','Software placed on hosts','zone host service replicas port',[['West','A','Web',3,443],['West','B','Jobs',2,9100],['East','C','Reports',1,8443]],
  'Zones enclose hosts. Each host carries a deployed service with a replica count and port.','Keep runtime placement distinct from code ownership.',
  '','zone,host,service:nested host,service:architecture')
add('dependency',systems,'Dependency graph','Items and prerequisites','task prerequisite',[['Review','Draft'],['Test','Draft'],['Ship','Review'],['Ship','Test']],
  'Explicit prerequisites form a directed graph in which a task can have several parents.','A cycle prevents a simple execution order.',
  'dependency')
add('uml-class',systems,'UML class','Classes with operations and inheritance','className property method parent',[['Book','title','loan()','Item'],['Journal','issue','read()','Item'],['Guide','topic','find()','Book']],
  'Member fields and operations belong to classes. Parent links describe inheritance.','Distinguish ownership from inheritance.',
  '','parent,className:tree')
add('story-map',planning,'Story map','User activities split across releases','activity story release order',[
  ['Find','Search','R1',1],['Find','Filter','R2',1],['Buy','Checkout','R1',2],['Buy','Gift','R2',2]],
  'Activities order the narrative and release rows separate the first usable version from later work.','Keep the same activity order for every release.')
add('db-schema',systems,'Database schema','Physical tables and key constraints','table column sqlType key references',[
  ['Books','id','INT','PK','—'],['Loans','id','INT','PK','—'],['Loans','book','INT','FK','Books.id']],
  'SQL types, column names and foreign keys describe physical storage and joins.','Show optional fields and confirm constraints in the schema.')
add('sbgn',structure,'SBGN','Abstract entities and process nodes','input process output',[['Entity A','P1','Entity B'],['Entity B','P2','Entity C']],
  'Entity nodes alternate with process nodes. Directed edges distinguish inputs from outputs.','This abstract notation sketch omits domain-specific annotations.')
add('requirement-traceability',planning,'Requirement traceability','Requirements linked to design and tests','requirement design test',[['R1','D1','T1'],['R2','D1','T2'],['R3','D2',null]],
  'Stable IDs connect each requirement to its design and test. A missing link exposes a coverage gap.','A linked test is not proof of a passing result.')
add('event-modeling',systems,'Event modeling','Commands, recorded events and views','order command event view',[[1,'Add','Added','Cart'],[2,'Pay','Paid','Receipt'],[3,'Ship','Sent','Tracking']],
  'Ordering each command, resulting event and updated view reveals the information available at each step.','Keep requests separate from facts that have already occurred.',
  '','event,order:steps')
add('unit-grid',values,'Unit grid','A count out of one hundred','item completed',[['Checks',68]],
  'Each cell represents one of a hundred units. Filled cells count the completed share.','Use an explicit denominator and disclose any rounding.',
  'share','item,completed:bar')
add('schedule-network',planning,'Schedule network','Durations and predecessors','task predecessor days',[['A',null,3],['B','A',2],['C','A',4],['D','B',1],['D','C',1]],
  'Predecessors constrain the start of each task. Durations allow a critical path calculation.','Use consistent duration units and resolve cycles before calculating slack.',
  'dependency clock','task,predecessor,+dependency:dependency')
add('packet-structure',systems,'Packet structure','Fields with bit offsets and lengths','field offset bits',[['Kind',0,4],['Flags',4,4],['Length',8,8],['Body',16,16]],
  'The offset determines the start of a field and the bit count determines its span.','Specify bit numbering and mark any gaps or overlaps.')
add('procedure-chart',work,'Procedure chart','Document movement and review','step order owner document action',[
  ['Receive',1,'Desk','Form','Intake'],['Check',2,'Clerk','Form','Inspect'],['Hold',3,'Desk','Form','Wait'],['File',4,'Admin','Form','Store']],
  'A running document ID and activity type distinguish checks, waits and filing at each handoff.','Use a legend for action symbols and account for copies.',
  '','step,order,owner:swimlane step,order:steps')

// Distinct variants named inside the type guide share their parent reference.
add('slope',values,'Slopegraph','Two readings per named item','item before after',[['A',4,7],['B',8,5],['C',3,4]],
  'With exactly two snapshots, slope shows which items gained and which lost.','Keep both scales identical.','compare','item,after:bar','line')
add('bump',values,'Bump chart','Rank across snapshots','team week position',[['A',1,1],['B',1,2],['A',2,2],['B',2,1],['A',3,1],['B',3,2]],
  'Following each name through successive rankings reveals changes of place.','Rank hides the size of the original differences.','rank','','line')
add('beeswarm',values,'Beeswarm','Individual observations on one axis','score',[2,3,3,4,4,4,5,6,6,7,9].map(x=>[x]),
  'Offsetting dots makes repeated measurements visible without changing their value.','Spacing across the second axis only prevents overlap.','repeat','','scatter')
add('punch',values,'Punch card','Magnitude at each row and column','row column count',cross,
  'A circle at each intersection encodes a nonnegative count by area.','Give circles enough space to keep neighbors separate.','volume','row,column,count:heatmap','unit-grid')

add('bubble',values,'Bubble chart','Positions with a size measure','hours cost volume',[[2,30,25],[5,60,90],[7,50,42],[9,80,35]],
  'A positive third measurement controls area alongside two coordinates.','Scale the area of each circle to its value.','volume','hours,cost:scatter','scatter')
add('boxplot',values,'Box plot','Individual readings grouped for quartiles','site value',Array.from({length:40},(_,i)=>[i%2?'A':'B',(i*13)%23]),
  'One distribution per group supplies its median, quartiles and whiskers.','Indicate the whisker convention.','repeat','','scatter')
add('ridgeline',values,'Ridgeline plot','Distributions in sequence','day value',Array.from({length:120},(_,i)=>[i%4+1,Math.round(30+Math.sin(i)*6+i%7)]),
  'Stacking distribution curves in day order reveals shifts over time.','Apply the same smoothing to each day.','density','day,value,+repeat:boxplot','line')
add('arc',systems,'Arc diagram','Ordered nodes and a list of dependencies','source target',services,
  'Edges above an ordered row of components expose long-range dependencies.','Different node orders change the spans.','order dependency','source,target,+dependency:dependency','dependency')
