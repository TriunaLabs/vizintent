import {stories} from './stories.mjs'
import { sample } from './model.mjs'

export const diagramForms={}
export const diagramSamples=[]
const systems='Systems & software',work='Workflows',structure='Structures & space',
  planning='Planning & people',values='Measures & comparisons',data='Data platforms'
const services=[['Portal','Orders'],['Orders','Stock'],['Orders','Billing']]
const cross=[['East','Web',42],['East','Desk',13],['West','Web',36],['West','Desk',27]]
// The lead type uses all columns plus its stated assumptions. Optional
// projections express which simpler questions survive when a field is removed.
function add(id,group,title,subject,keys,rows,why,watch,extra='',alternatives='',reference=id){
  const requires=[...keys.split(' '),...extra.split(' ').filter(Boolean).map(k=>'+'+k)]
  diagramForms[id]={title,why,watch,reference}
  diagramSamples.push(sample(id,group,subject,keys,rows,requires.join(',')+':'+id+' '+alternatives))
}

add('architecture',systems,'Architecture','Connected software components','component peer interface',stories['architecture'].rows,
  'Links identify which components interact. Interface names can describe the connections.','Separate runtime connections from ownership.',
  '')
add('architecture-delta',systems,'Architecture delta','Connections before and after a change','component before after',stories['architecture-delta'].rows,
  'Stable component names anchor two views so readers can trace the changed connections.','Match component IDs before describing additions or removals.',
  'compare','component,after:architecture')
add('it-state',systems,'IT current-state','Existing tools by department','department system use',stories['it-state'].rows,
  'Grouping tools by department makes parallel systems and handoffs visible.','Date the inventory and distinguish planned changes from installed tools.',
  '','department,system:nested')
add('flowchart',work,'Flowchart','Decisions with named outcomes','from to condition',stories['flowchart'].rows,
  'Conditions determine which outgoing path a reader follows.','Label every branch, including the exception path.',
  'branches','')
add('sequence',systems,'Sequence','Ordered messages between actors','sender receiver message order',stories['sequence'].rows,
  'Actor columns identify participants. Order fixes the position of each message along their lifelines.','Preserve ordering and identify asynchronous replies.',
  '','sender,receiver,message:data-flow sender,receiver:architecture')
add('state',work,'State machine','Rules for changing state','from to trigger guard',stories['state'].rows,
  'Current state, trigger and guard specify which transitions a policy permits.','Observed events alone cannot establish everything the policy allows.',
  'policy','from,to,guard,+branches:flowchart')
add('er',systems,'ER / data model','Entities and cardinality','entity attribute related multiplicity',stories['er'].rows,
  'Entities, attributes and relationship counts define a conceptual data model.','Distinguish optional participation from one required link.')
add('steps',work,'Steps','An ordered method','step order',stories['steps'].rows,
  'A number gives each action one definite place in a short method.','Use branches if an action depends on a decision.')
add('timeline',planning,'Timeline','Milestones on specific dates','event date',stories['timeline'].rows,
  'A date anchors each event to a shared calendar.','Label uneven gaps if the display compresses time.')
add('git-graph',systems,'Git graph','Commits and merge parents','commit parent branch',stories['git-graph'].rows,
  'Commit IDs and parent links reveal divergence and the merge back to the main branch.','A merge has more than one parent. Keep both edges.',
  'dependency','commit,parent,+dependency:dependency')
add('swimlane',work,'Swimlane','Work handed between owners','step order owner',stories['swimlane'].rows,
  'The owner chooses the lane and the order locates each handoff.','Use consistent owner names across steps.',
  '','step,order:steps')
add('quadrant',planning,'Quadrant','Initiatives by effort and impact','initiative effort impact',stories['quadrant'].rows,
  'Two numeric ratings and agreed cutoffs place options into four decision regions.','Explain why the thresholds belong where they are.',
  'bands','effort,impact:scatter')
add('radar',values,'Radar / Spider','Teams rated on comparable criteria','team speed cost reach quality',stories['radar'].rows,
  'Each team has the same four criteria and rating scale. The outline reveals its profile.','Changing axis order changes the profile shape.',
  'common','team,speed:bar')
add('polar',values,'Polar chart','A measure around a cycle','hour arrivals',stories['polar'].rows,
  'A repeating sequence sets angle while the magnitude sets radius.','Use a common radial origin and keep labels upright.',
  'cycle','hour,arrivals:line,bar')
add('loop',work,'Loop','A cycle with a feedback step','step order',stories['loop'].rows,
  'The final action feeds the next round, so closing the path carries meaning.','Identify what changes on each pass.',
  'loop','step,order:steps')
add('nested',structure,'Nested','Scopes within scopes','site room zone',stories['nested'].rows,
  'Each successive column identifies a smaller scope within its parent.','A shared child requires links between containers.',
  'nested','site,room:tree')
add('tree',structure,'Tree','Parent and child relationships','parent child',stories['tree'].rows,
  'A single parent for each child creates a branching structure with a clear root.','Check for cycles and children with multiple parents.',
  'nested','')
add('org-chart',planning,'Org chart','Roles and their managers','manager report',stories['org-chart'].rows,
  'Reporting lines determine who answers to whom. Levels show distance from the lead.','Use dotted lines for secondary reporting relationships.',
  'reporting','manager,report,+nested:tree')
add('layers',structure,'Layer stack','Levels of a system','level layer',stories['layers'].rows,
  'Ordering abstractions by level shows what each layer rests on.','Layer position describes structure. It does not determine execution time.',
  'levels')
add('exploded',structure,'Exploded axonometric','Parts along an assembly axis','part level thickness',stories['exploded'].rows,
  'A common axis and assembly levels let readers align the separated parts.','Keep the viewing angle fixed and distinguish separation from thickness.',
  '','level,part:layers')
add('axonometric-plan',structure,'Axonometric plan','Rooms with spatial footprints','room x y width depth',stories['axonometric-plan'].rows,
  'Plan coordinates and dimensions describe how rooms fit together on one level.','Verify units and orientation before using distances.',
  '','x,y:scatter')
add('venn',structure,'Venn','Overlapping memberships','item set',stories['venn'].rows,
  'Repeated item IDs identify the overlap between the two groups.','Label intersection counts. Circle area in this sketch is illustrative.',
  'overlap')
add('pyramid',values,'Pyramid / funnel','Counts through successive stages','stage order count',stories['pyramid'].rows,
  'Ordered stages and decreasing counts show how much remains at each step.','Confirm that all stages track the same cohort.',
  '','stage,count:bar stage,order:steps')
add('bar',values,'Bar chart','One amount for each region','region amount',stories['bar'].rows,
  'A single length for each label makes differences readable from a shared baseline.','Use a zero baseline for the bars.')
add('waterfall',values,'Waterfall','A starting balance and signed changes','item order delta',stories['waterfall'].rows,
  'Each contribution starts where the previous balance ended, explaining the net change.','Mark the opening balance and any intermediate totals.',
  '','item,delta:bar')
add('treemap',values,'Treemap','Proportions within departments','department team amount',stories['treemap'].rows,
  'Grouping rectangles by department and sizing leaves by amount shows which teams contribute most.','Compare the smallest groups with bars when precision matters.',
  'parts','department,team,amount:heatmap')
add('heatmap',values,'Heatmap','Two classifications and a value','region channel amount',stories['heatmap'].rows,
  'Each region and channel pair selects a cell. Its color represents the recorded amount.','Separate missing combinations from zero values.')
add('line',values,'Line chart','An ordered numeric series','month value',stories['line'].rows,
  'An ordered axis joins successive observations to show movement.','Leave a gap when the reading is unknown.',
  'order','month,value:bar')
add('gantt',planning,'Gantt','Tasks with date intervals','task start end',stories['gantt'].rows,
  'A start and end define a horizontal interval for each task. Overlap reveals concurrency.','A time overlap does not prove a dependency.',
  '','task,start:timeline')
add('scatter',values,'Scatter plot','A pair of numeric coordinates','hours cost',stories['scatter'].rows,
  'Two numeric positions locate each observation, revealing association and unusual points.','Check for overplotting before drawing conclusions.')

add('high-level',data,'High-level platform','Services inside a computing cluster','cluster service store',stories['high-level'].rows,
  'The cluster sets the boundary while services and stores identify the main platform components.','Keep low-level ports in a deployment view.',
  '','service,store:architecture')
add('process',work,'Process','Steps with owners and outputs','step order owner output',stories['process'].rows,
  'Ordered actions and named outputs explain what passes from one actor to the next.','Record the artifact at each handoff.',
  '','step,order,owner:swimlane step,order:steps')
add('medallion',data,'Medallion','Data tiers and quality controls','level tier check audience',stories['medallion'].rows,
  'Data changes quality and audience as it passes through successive storage tiers.','State the test that earns a promotion between tiers.',
  '','level,tier:layers')
add('data-flow',data,'Data flow','Payloads passed between roles','sender receiver payload',stories['data-flow'].rows,
  'A named payload on each directed edge specifies what moves between participants.','Describe the information being sent separately from control signals.',
  '','sender,receiver:architecture')
add('dp-integration',data,'DP integration','Sources, platform and consumers','source core consumer',stories['dp-integration'].rows,
  'A shared middle system brings multiple sources together and distributes outputs.','Separate ingestion and delivery directions.',
  '','source,core:architecture')
add('dp-security-matrix',data,'DP security matrix','Permissions by role and resource','role resource access',stories['dp-security-matrix'].rows,
  'Role and resource locate each cell. Its label specifies which operation is permitted.','Leave unverified entries unknown. Check explicit denials.',
  'rules')
add('sankey',values,'Sankey','Transfers that split and merge','source target amount',stories['sankey'].rows,
  'A measured amount gives each connection a width, revealing how the total splits.','Check the incoming and outgoing amounts at each junction.',
  'flow','source,target,amount:heatmap')
add('fishbone',work,'Fishbone','Candidate causes of one effect','effect group cause',stories['fishbone'].rows,
  'All branches converge on the same effect. Categories organize the possible causes.','Evidence is needed before attributing a cause.',
  'cause','group,cause:tree')
add('wardley',planning,'Wardley map','User needs and component maturity','need component visibility maturity dependsOn',stories['wardley'].rows,
  'User visibility and maturity place each component. Dependency links expose the value chain.','Treat maturity as an assessment that can change.',
  'dependency','component,dependsOn,+dependency:dependency visibility,maturity:scatter')
add('kanban',planning,'Kanban','Work items by status and capacity','item status limit blocked',stories['kanban'].rows,
  'A status chooses a column for each work item. Limits and blockers show congestion.','Show active limits and identify blocked items explicitly.')
add('journey',planning,'User journey','Stages, actions and sentiment','stage order action mood',stories['journey'].rows,
  'The same person moves across ordered stages. A sentiment score identifies friction.','Document whose experience the sentiment reflects.',
  '','stage,order:steps order,mood:line')
add('service-blueprint',planning,'Service blueprint','Visible service and backstage work','stage order customer visible backstage',stories['service-blueprint'].rows,
  'Aligned stages connect customer actions to visible responses and hidden operations.','Mark the boundary between what the customer sees and what stays backstage.',
  '','stage,order:steps')
add('deployment',systems,'Deployment','Software placed on hosts','zone host service replicas port',stories['deployment'].rows,
  'Zones enclose hosts. Each host carries a deployed service with a replica count and port.','Keep runtime placement distinct from code ownership.',
  '','zone,host,service:nested host,service:architecture')
add('dependency',systems,'Dependency graph','Items and prerequisites','task prerequisite',stories['dependency'].rows,
  'Explicit prerequisites form a directed graph in which a task can have several parents.','A cycle prevents a simple execution order.',
  'dependency')
add('uml-class',systems,'UML class','Classes with operations and inheritance','className property method parent',stories['uml-class'].rows,
  'Member fields and operations belong to classes. Parent links describe inheritance.','Distinguish ownership from inheritance.',
  '','parent,className:tree')
add('story-map',planning,'Story map','User activities split across releases','activity story release order',stories['story-map'].rows,
  'Activities order the narrative and release rows separate the first usable version from later work.','Keep the same activity order for every release.')
add('db-schema',systems,'Database schema','Physical tables and key constraints','table column sqlType key references',stories['db-schema'].rows,
  'SQL types, column names and foreign keys describe physical storage and joins.','Show optional fields and confirm constraints in the schema.')
add('sbgn',structure,'SBGN','Abstract entities and process nodes','input process output',stories['sbgn'].rows,
  'Entity nodes alternate with process nodes. Directed edges distinguish inputs from outputs.','This abstract notation sketch omits domain-specific annotations.')
add('requirement-traceability',planning,'Requirement traceability','Requirements linked to design and tests','requirement design test',stories['requirement-traceability'].rows,
  'Stable IDs connect each requirement to its design and test. A missing link exposes a coverage gap.','A linked test is not proof of a passing result.')
add('event-modeling',systems,'Event modeling','Commands, recorded events and views','order command event view',stories['event-modeling'].rows,
  'Ordering each command, resulting event and updated view reveals the information available at each step.','Keep requests separate from facts that have already occurred.',
  '','event,order:steps')
add('unit-grid',values,'Unit grid','A count out of one hundred','item completed',stories['unit-grid'].rows,
  'Each cell represents one of a hundred units. Filled cells count the completed share.','Use an explicit denominator and disclose any rounding.',
  'share','item,completed:bar')
add('schedule-network',planning,'Schedule network','Durations and predecessors','task predecessor days',stories['schedule-network'].rows,
  'Predecessors constrain the start of each task. Durations allow a critical path calculation.','Use consistent duration units and resolve cycles before calculating slack.',
  'dependency clock','task,predecessor,+dependency:dependency')
add('packet-structure',systems,'Packet structure','Fields with bit offsets and lengths','field offset bits',stories['packet-structure'].rows,
  'The offset determines the start of a field and the bit count determines its span.','Specify bit numbering and mark any gaps or overlaps.')
add('procedure-chart',work,'Procedure chart','Document movement and review','step order owner document action',stories['procedure-chart'].rows,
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
