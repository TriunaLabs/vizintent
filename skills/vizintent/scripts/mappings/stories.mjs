// Original synthetic operating examples for the guide. Authored captions are opt-in.
// Only diagramExample and the playground associate the text with these exact rows.
const stories = {};
function example(id, title, subtitle, note, rows, options = {}) {
    stories[id] = { title, rows, diagram: { subtitle, note, ...options } };
}
const nodes = (...rows) => rows.map(([id, group, detail]) => ({ id, group, detail }));
const links = (...rows) => rows.map(([from, to, kind, label]) => ({ from, to, kind, label }));
example('architecture', 'Checkout and fulfillment', 'How an order travels from the storefront to the packing line', 'Checkout waits for payment and stock confirmation. Warehouse work starts from a queued event.', [
    ['Storefront', 'Gateway', 'HTTPS'], ['Mobile app', 'Gateway', 'HTTPS'], ['Gateway', 'Orders', 'POST /orders'],
    ['Orders', 'Inventory', 'Reserve'], ['Orders', 'Payments', 'Authorize'], ['Orders', 'Order bus', 'OrderPlaced'],
    ['Order bus', 'Warehouse', 'Pick ticket'], ['Order bus', 'Receipts', 'Email job']
], { focus: 'Orders', nodes: nodes(['Storefront', 'Clients', 'Web checkout'], ['Mobile app', 'Clients', 'Native checkout'], ['Gateway', 'Edge', 'Request validation'], ['Orders', 'Core', 'Order lifecycle'], ['Inventory', 'Services', 'Available stock'], ['Payments', 'Services', 'Card processor'], ['Order bus', 'Services', 'Durable queue'], ['Warehouse', 'Consumers', 'Pick and pack'], ['Receipts', 'Consumers', 'Customer mail']),
    links: links(['Orders', 'Order bus', 'async', 'OrderPlaced'], ['Order bus', 'Warehouse', 'async', 'Pick ticket'], ['Order bus', 'Receipts', 'async', 'Email job']) });
example('architecture-delta', 'Moving fulfillment off the request path', 'Order service migration · v1 to v2', 'Only the fulfillment and receipt destinations change. Verify delivery before retiring the direct calls.', [
    ['Storefront', 'Gateway', 'Gateway'], ['Gateway', 'Orders', 'Orders'], ['Stock check', 'Inventory', 'Inventory'], ['Authorization', 'Payments', 'Payments'], ['Fulfillment', 'Warehouse', 'Order bus'], ['Receipts', 'Mailer', 'Order bus']
]);
example('it-state', 'Store operations inventory', 'Installed systems · September 2026', 'Support uses the same order source as retail. Finance reconciles the payment ledger separately.', [
    ['Retail', 'Register', 'Store sales'], ['Retail', 'Orders', 'Customer lookup'], ['Warehouse', 'Scanner', 'Picking'], ['Warehouse', 'Stock ledger', 'Cycle counts'], ['Support', 'Help desk', 'Cases'], ['Support', 'Orders', 'Returns'], ['Finance', 'Payments', 'Refunds'], ['Finance', 'Ledger', 'Settlement']
]);
example('flowchart', 'Routing a return', 'Return desk · eligibility and inspection', 'A failed inspection needs a manual review. The desk can resolve an expired return immediately.', [
    ['Request', 'Eligible?', 'Look up order'], ['Eligible?', 'Inspect', 'Yes'], ['Eligible?', 'Decline', 'Expired'], ['Inspect', 'Resalable?', 'Check seal'], ['Resalable?', 'Refund', 'Yes'], ['Resalable?', 'Review', 'Damaged'], ['Review', 'Refund', 'Approve'], ['Review', 'Decline', 'Reject']
], { focus: 'Review' });
example('sequence', 'Reserve an item for pickup', 'Checkout · inventory · payments · store', 'The store receives the pick request only after authorization. The receipt returns to the shopper.', [
    ['Shopper', 'Checkout', 'Place order', 1], ['Checkout', 'Inventory', 'Reserve SKU', 2], ['Inventory', 'Checkout', 'Hold confirmed', 3], ['Checkout', 'Payments', 'Authorize', 4], ['Payments', 'Checkout', 'Approved', 5], ['Checkout', 'Store', 'Prepare pickup', 6], ['Store', 'Checkout', 'Ticket issued', 7], ['Checkout', 'Shopper', 'Send receipt', 8]
], { focus: 'Checkout', links: links(['Inventory', 'Checkout', 'return', 'Hold confirmed'], ['Payments', 'Checkout', 'return', 'Approved'], ['Store', 'Checkout', 'return', 'Ticket issued'], ['Checkout', 'Shopper', 'return', 'Send receipt'], ['Checkout', 'Store', 'async', 'Prepare pickup']) });
example('state', 'Pickup order lifecycle', 'Order transitions and required conditions', 'An expired hold releases inventory. Collection is possible only after the order reaches Ready.', [
    ['Draft', 'Held', 'Reserve', 'In stock'], ['Held', 'Paid', 'Capture', 'Approved'], ['Held', 'Canceled', 'Expire', '15 min'], ['Paid', 'Ready', 'Pick', 'Complete'], ['Ready', 'Collected', 'Scan', 'Code valid'], ['Ready', 'Canceled', 'Refund', 'Unclaimed']
], { focus: 'Ready' });
example('er', 'Membership and borrowing', 'A neighborhood lending library', 'Each loan links a member to a copy. A reservation refers to a title, independent of the copy assigned.', [
    ['Member', 'member_id', 'Loan', '1 to many'], ['Member', 'email', 'Loan', '1 to many'], ['Member', 'joined_on', 'Reservation', '1 to many'],
    ['Loan', 'due_on', 'Copy', 'many to 1'], ['Loan', 'returned_on', 'Copy', 'many to 1'], ['Copy', 'barcode', 'Title', 'many to 1'],
    ['Copy', 'shelf', 'Title', 'many to 1'], ['Reservation', 'placed_on', 'Title', 'many to 1'], ['Title', 'isbn', 'Publisher', 'many to 1'], ['Title', 'name', 'Publisher', 'many to 1']
], { focus: 'Loan' });
const route = ['Confirm', 'Reserve', 'Pick', 'Pack', 'Dispatch', 'Deliver'];
const owners = ['Sales', 'Stock', 'Stock', 'Packing', 'Carrier', 'Carrier'];
example('steps', 'From order to doorstep', 'Standard parcel service · six milestones', 'Dispatch starts carrier tracking. Delivery closes the fulfillment record.', route.map((s, i) => [s, i + 1]), { focus: 'Dispatch' });
example('timeline', 'Opening the north depot', 'Launch milestones · spring 2026', 'The trial shipment precedes the first public collection window.', [
    ['Lease signed', '2026-03-02'], ['Racks installed', '2026-03-16'], ['Network live', '2026-03-24'], ['Stock received', '2026-04-08'], ['Trial shipment', '2026-04-15'], ['Depot opens', '2026-05-04']
]);
example('git-graph', 'Shipping the pickup feature', 'Feature merge and release correction', 'The pickup change merges at c54. The receipt fix rejoins main at f28.', [
    ['a18', 'a10', 'main'], ['b24', 'a18', 'pickup'], ['b35', 'b24', 'pickup'], ['c40', 'a18', 'main'], ['c54', 'c40', 'main'], ['c54', 'b35', 'main'], ['d12', 'c54', 'fix'], ['e10', 'c54', 'main'], ['f28', 'e10', 'main'], ['f28', 'd12', 'main']
], { focus: 'f28' });
example('swimlane', 'Who owns the parcel?', 'Ownership from confirmation through delivery', 'Three handoffs change responsibility. Picking and reservation stay with the stock team.', route.map((s, i) => [s, i + 1, owners[i]]));
example('quadrant', 'Prioritizing warehouse improvements', 'Effort and impact scored from 0 to 10 · midpoint 5', 'Start with the high-impact work in the upper left. The scores are planning estimates.', [
    ['Scan labels', 2, 9], ['Pick routes', 4, 7], ['New sorter', 8, 9], ['Dock sensors', 7, 6], ['Bin colors', 2, 3], ['Badges', 4, 1], ['New racks', 8, 3], ['Kiosks', 6, 2]
]);
example('radar', 'Choosing a delivery partner', 'Team ratings · 1 to 5 · higher is better on every axis', 'City Fleet leads on speed. Regional Post has the strongest reach. Cost scores measure affordability.', [
    ['City Fleet', 5, 3, 2, 4], ['Regional Post', 3, 4, 5, 3], ['Direct Van', 4, 2, 3, 5], ['Economy', 2, 5, 4, 2]
]);
example('polar', 'When trucks reach the dock', 'Arrivals by three-hour window · local time', 'The morning receiving shift sees the largest volume at 09:00.', [[0, 3], [3, 5], [6, 19], [9, 34], [12, 23], [15, 27], [18, 14], [21, 6]]);
example('loop', 'Weekly stock review', 'Replenishment planning · recurring cycle', 'The variance review informs the next count. Each iteration uses a fresh inventory snapshot.', [
    ['Count', 1], ['Reconcile', 2], ['Forecast', 3], ['Order', 4], ['Receive', 5], ['Review', 6]
], { hub: 'Stock ledger', focus: 'Reconcile' });
example('nested', 'Depot storage zones', 'Sites contain rooms. Rooms contain storage zones.', 'North keeps chilled and frozen stock in separate zones. South separates local and long-haul dispatch.', [
    ['North', 'Receiving', 'Inspection'], ['North', 'Receiving', 'Put-away'], ['North', 'Cold room', 'Chilled'], ['North', 'Cold room', 'Frozen'], ['South', 'Storage', 'Ambient'], ['South', 'Storage', 'Oversize'], ['South', 'Dispatch', 'Local'], ['South', 'Dispatch', 'Line haul']
]);
example('tree', 'Storefront navigation', 'Department and category hierarchy', 'Navigation separates kitchen essentials, home textiles and garden tools.', [
    ['Shop', 'Kitchen'], ['Shop', 'Home'], ['Shop', 'Garden'], ['Kitchen', 'Cookware'], ['Kitchen', 'Utensils'], ['Home', 'Bedding'], ['Home', 'Bath'], ['Garden', 'Planters'], ['Garden', 'Tools']
]);
example('org-chart', 'Regional operations team', 'Solid reporting lines · one operations director', 'The two site leads manage different shifts. Quality reports directly to the director.', [
    ['Director', 'North lead'], ['Director', 'South lead'], ['Director', 'Quality'], ['North lead', 'Day shift'], ['North lead', 'Night shift'], ['South lead', 'Receiving'], ['South lead', 'Dispatch']
], { nodes: nodes(['Director', 'Leadership', 'Alex Hall'], ['North lead', 'Site', 'Drew Chen'], ['South lead', 'Site', 'Jules Reed'], ['Quality', 'Assurance', 'Kai Shah'], ['Day shift', 'Operations', '8 associates'], ['Night shift', 'Operations', '5 associates'], ['Receiving', 'Operations', '4 associates'], ['Dispatch', 'Operations', '6 associates']) });
example('layers', 'Order platform stack', 'From customer interaction to durable storage', 'The application layer coordinates inventory and payment services.', [
    [1, 'Storefront'], [2, 'API gateway'], [3, 'Application'], [4, 'Domain'], [5, 'Storage']
], { nodes: nodes(['Storefront', 'Interface', 'Catalog and basket'], ['API gateway', 'Transport', 'Routing and validation'], ['Application', 'Workflow', 'Order orchestration'], ['Domain', 'Rules', 'Inventory and pricing'], ['Storage', 'Persistence', 'Orders and events']) });
example('exploded', 'Handheld scanner assembly', 'Mechanical stack · thickness in millimeters', 'The battery is the thickest layer. The gaps separate parts for inspection.', [
    ['Lens', 1, 2], ['Display', 2, 4], ['Sensor board', 3, 3], ['Battery', 4, 7], ['Housing', 5, 3]
]);
example('axonometric-plan', 'Parcel counter layout', 'Room footprints · dimensions in meters', 'The packing bench sits between receiving and dispatch. Footprints show the assigned work areas.', [
    ['Receiving', 0, 0, 4, 4], ['Packing', 4, 0, 3, 4], ['Dispatch', 7, 0, 3, 4], ['Returns', 0, 4, 3, 4], ['Counter', 3, 4, 4, 4], ['Office', 7, 4, 3, 4]
]);
example('venn', 'Products eligible for both services', 'Pickup and home delivery eligibility', 'Mugs and towels qualify for both services. Each product is counted once per set.', [
    ['Vases', 'Pickup'], ['Plants', 'Pickup'], ['Mugs', 'Pickup'], ['Towels', 'Pickup'], ['Mugs', 'Delivery'], ['Towels', 'Delivery'], ['Books', 'Delivery'], ['Lamps', 'Delivery']
]);
example('pyramid', 'Trial conversion funnel', 'September signups · progress over the first 30 days', 'Only 14% of signups subscribed. The largest drop in users came before the first import.', [
    ['Signed up', 1, 1200], ['Imported data', 2, 684], ['Shared a report', 3, 426], ['Subscribed', 4, 168]
]);
example('bar', 'Orders by sales territory', 'Completed orders · September 2026', 'The Northwest team handled the most orders during the month.', [
    ['Northwest', 1482], ['Coastal', 1305], ['Central', 1193], ['Southwest', 984], ['Mountain', 731], ['Lakes', 610]
]);
example('waterfall', 'Monthly parcel margin', 'Operating contribution · USD thousands', 'Carrier costs are the biggest deduction. The total includes the opening contribution and all changes.', [
    ['Opening', 1, 248], ['New sales', 2, 112], ['Upgrades', 3, 41], ['Carriers', 4, -72], ['Returns', 5, -26], ['Labor', 6, -31]
]);
const sales = [['North', 'Store', 412], ['North', 'Online', 362], ['North', 'Phone', 78], ['South', 'Store', 280], ['South', 'Online', 407], ['South', 'Phone', 95], ['West', 'Store', 317], ['West', 'Online', 472], ['West', 'Phone', 121]];
example('treemap', 'Revenue by division and team', 'Net sales · USD thousands', 'Online is the largest team in the West division.', sales);
example('heatmap', 'Regional channel performance', 'Net sales · USD thousands', 'West online sales lead the matrix. Phone revenue is lower in each region.', sales);
example('line', 'Orders through the year', 'Monthly completions · January to December 2026', 'Volume peaks in November, ahead of the December shipping cutoff.', 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ').map((m, i) => [m, [820, 905, 870, 945, 1080, 1130, 970, 1150, 1290, 1505, 1810, 1620][i]]));
example('gantt', 'Rolling out pickup lockers', 'Pilot schedule · August and September 2026', 'Site preparation overlaps procurement. The depot receives stock before staff training starts.', [
    ['Survey site', '2026-08-03', '2026-08-08'], ['Procurement', '2026-08-05', '2026-08-21'], ['Prepare site', '2026-08-10', '2026-08-19'], ['Install', '2026-08-21', '2026-08-27'], ['Load stock', '2026-08-27', '2026-09-01'], ['Train staff', '2026-09-01', '2026-09-06'], ['Pilot', '2026-09-07', '2026-09-18']
]);
example('scatter', 'Driver hours and route cost', 'Daily routes · cost in USD', 'Longer routes generally cost more. Routes lasting six hours vary in cost.', [[2, 93], [3, 121], [3, 146], [4, 149], [4, 170], [5, 198], [5, 226], [6, 210], [6, 274], [7, 252], [8, 315], [8, 344], [9, 356], [10, 392]]);
example('high-level', 'From storefront to reporting', 'Platform overview · services and their stores', 'Sales and fulfillment publish separate operational records. Reporting queries the shared warehouse.', [
    ['Sales', 'Catalog', 'Product DB'], ['Sales', 'Checkout', 'Order DB'], ['Fulfillment', 'Allocation', 'Stock DB'], ['Fulfillment', 'Dispatch', 'Parcel DB'], ['Analytics', 'Metrics', 'Warehouse'], ['Analytics', 'Forecast', 'Warehouse']
], { links: links(['Catalog', 'Checkout', 'request', 'Basket'], ['Checkout', 'Allocation', 'async', 'Order'], ['Allocation', 'Dispatch', 'request', 'Pick'], ['Dispatch', 'Metrics', 'async', 'Events'], ['Metrics', 'Forecast', 'request', 'History']) });
example('process', 'Dispatching a paid order', 'From checkout to proof of delivery', 'The packing team owns the parcel until the carrier accepts the manifest.', route.map((s, i) => [s, i + 1, owners[i], ['Order ID', 'Stock hold', 'Tote', 'Parcel', 'Manifest', 'Signature'][i]]), { focus: 'Dispatch', links: links(['Confirm', 'Reserve', 'request', 'Order'], ['Pick', 'Pack', 'request', 'Tote'], ['Pack', 'Dispatch', 'async', 'Manifest']) });
example('medallion', 'Publishing trusted order metrics', 'Source records become a governed reporting table', 'Silver removes duplicate orders. Gold reconciles totals before publication.', [
    [1, 'Bronze', 'Capture source and timestamp', 'Ingestion'], [2, 'Silver', 'Validate keys and deduplicate', 'Analysts'], [3, 'Gold', 'Reconcile daily revenue', 'Finance']
]);
example('data-flow', 'Parcel tracking events', 'Data exchanged between the depot and customer services', 'Both the status page and notifications read tracking events. Only billing receives the settlement file.', [
    ['Depot', 'Scanner', 'Parcel ID'], ['Scanner', 'Event bus', 'Scan event'], ['Carrier', 'Event bus', 'Delivery event'], ['Event bus', 'Status page', 'Timeline'], ['Event bus', 'Notifier', 'Status change'], ['Carrier', 'Billing', 'Settlement']
], { focus: 'Event bus', links: links(['Scanner', 'Event bus', 'async', 'Scan event'], ['Carrier', 'Event bus', 'async', 'Delivery event'], ['Carrier', 'Billing', 'batch', 'Settlement']) });
example('dp-integration', 'Connecting commerce data', 'Source systems, integration services and consumers', 'Real-time stock and order events feed the store. Nightly warehouse loads support accounting.', [
    ['Register', 'Event bus', 'Stock view'], ['Web orders', 'Event bus', 'Stock view'], ['Web orders', 'Event bus', 'Dispatch'], ['Register', 'Warehouse', 'Finance'], ['Returns', 'Warehouse', 'Finance'], ['Returns', 'Warehouse', 'Quality']
]);
example('dp-security-matrix', 'Reporting access by role', 'Illustrative grants · access review', 'The support team can read orders but cannot open payment records. This is a diagram of grants only.', ['Support', 'Analyst', 'Warehouse', 'Steward'].flatMap((name, i) => ['Orders', 'Inventory', 'Payments', 'Reports'].map((field, j) => [name, field, [['Read', 'Read', 'Deny', 'Deny'], ['Masked', 'Read', 'Deny', 'Write'], ['Read', 'Write', 'Deny', 'Read'], ['Admin', 'Admin', 'Read', 'Admin']][i][j]])));
example('sankey', 'Routing 1,000 orders', 'Weekly volume by channel, depot and delivery method', 'Both depots support home delivery and pickup. Totals balance at each depot.', [
    ['Web', 'North', 380], ['Web', 'South', 270], ['Store', 'North', 140], ['Store', 'South', 210], ['North', 'Delivery', 390], ['North', 'Pickup', 130], ['South', 'Delivery', 260], ['South', 'Pickup', 220]
]);
example('fishbone', 'Investigating missed dispatches', 'Potential contributors · review with the shift team', 'These are hypotheses. Validate the suspected causes against scanner and carrier timestamps.', [
    ['Late parcels', 'Equipment', 'Printer jam'], ['Late parcels', 'Equipment', 'Flat battery'], ['Late parcels', 'Staffing', 'Shift gap'], ['Late parcels', 'Staffing', 'New starter'], ['Late parcels', 'Process', 'Late pick'], ['Late parcels', 'Process', 'Relabel'], ['Late parcels', 'Inventory', 'Wrong bin'], ['Late parcels', 'Inventory', 'Low stock']
]);
example('wardley', 'Where to invest in tracking', 'Customer visibility and component maturity', 'Tracking is visible to customers. Storage and hosting sit further down the dependency chain.', [
    ['Track parcel', 'Tracking', 4, 1.4, 'Timeline'], ['Track parcel', 'Timeline', 3.4, 2.1, 'Scan API'], ['Track parcel', 'Scan API', 2.6, 2.6, 'Event bus'], ['Track parcel', 'Event bus', 2, 3.1, 'Storage'], ['Track parcel', 'Storage', 1.4, 3.6, 'Hosting']
]);
example('kanban', 'Pickup launch board', 'Work in progress against team limits', 'The build column has reached its limit. Resolve the blocked printer task before pulling more work.', [
    ['Locker signs', 'Backlog', 5, false], ['Staff guide', 'Backlog', 5, false], ['Pickup email', 'Build', 3, false], ['Printer driver', 'Build', 3, true], ['Scan codes', 'Build', 3, false], ['Return labels', 'Review', 2, false], ['Choose site', 'Done', 8, false], ['Order lockers', 'Done', 8, false], ['Map outlets', 'Done', 8, false]
]);
example('journey', 'Collecting an online order', 'Customer sentiment · 1 low to 5 high', 'Waiting for a pickup code is the low point. Collection recovers once the shopper has a locker number.', [
    ['Choose', 1, 'Select store', 4], ['Pay', 2, 'Confirm basket', 4], ['Wait', 3, 'Check inbox', 2], ['Arrive', 4, 'Find locker', 3], ['Collect', 5, 'Scan code', 5]
], { focus: 'Wait' });
example('service-blueprint', 'Operating a pickup locker', 'Customer actions, visible touchpoints and backstage services', 'A successful scan triggers an inventory update below the line of visibility.', [
    ['Choose', 1, 'Pick store', 'Store list', 'Check stock'], ['Order', 2, 'Pay', 'Receipt', 'Reserve item'], ['Wait', 3, 'Read email', 'Pickup code', 'Load locker'], ['Collect', 4, 'Scan code', 'Door opens', 'Update stock'], ['Finish', 5, 'Take parcel', 'Confirmation', 'Close order']
]);
example('deployment', 'Regional checkout deployment', 'Workload placement · replicas and service ports', 'The edge sends checkout traffic to two sites. The reporting replica receives a separate data stream.', [
    ['Edge', 'proxy-1', 'Gateway', 2, 443], ['North', 'app-1', 'Orders', 4, 8080], ['North', 'db-1', 'Primary DB', 1, 5432], ['South', 'app-2', 'Standby', 2, 8080], ['South', 'db-2', 'Read DB', 1, 5432]
], { links: links(['Gateway', 'Orders', 'request', 'TLS'], ['Gateway', 'Standby', 'async', 'Failover'], ['Orders', 'Primary DB', 'request', 'SQL'], ['Standby', 'Read DB', 'request', 'SQL'], ['Primary DB', 'Read DB', 'async', 'Replica']), focus: 'Orders' });
example('dependency', 'Locker rollout dependencies', 'Deployment prerequisites · arrows point to the dependent task', 'Commissioning waits for both network and hardware tests.', [
    ['Site prep', 'Lease'], ['Power', 'Site prep'], ['Network', 'Site prep'], ['Install', 'Power'], ['Hardware test', 'Install'], ['Network test', 'Network'], ['Commission', 'Network test'], ['Commission', 'Hardware test'], ['Open', 'Commission']
]);
example('uml-class', 'Lending catalog classes', 'Catalog hierarchy · data members and operations', 'Book and Journal share a catalog base. Digital books specialize Book and add a download operation.', [
    ['Book', 'title', 'loan()', 'CatalogItem'], ['Book', 'isbn', 'reserve()', 'CatalogItem'], ['Journal', 'issue', 'read()', 'CatalogItem'], ['Journal', 'volume', 'archive()', 'CatalogItem'], ['DigitalBook', 'fileSize', 'download()', 'Book'], ['DigitalBook', 'license', 'renew()', 'Book']
]);
example('story-map', 'Pickup release plan', 'Customer activities by release', 'The pilot covers the complete journey. Follow-up releases improve scheduling and recovery.', [
    ['Choose', 'Find store', 'Pilot', 1], ['Choose', 'Check stock', 'Pilot', 2], ['Pay', 'Pay by card', 'Pilot', 3], ['Collect', 'Scan code', 'Pilot', 4], ['Choose', 'Pick a slot', 'Launch', 5], ['Pay', 'Use credit', 'Launch', 6], ['Collect', 'Resend code', 'Launch', 7], ['Collect', 'Extend hold', 'Launch', 8], ['Choose', 'Save store', 'Later', 9], ['Pay', 'Split tender', 'Later', 10], ['Collect', 'Share pickup', 'Later', 11]
]);
example('db-schema', 'Order storage model', 'Keys and relationships · checkout database', 'Each line references an order and product. The order holds the customer reference.', [
    ['Customers', 'id', 'INT', 'PK', '—'], ['Customers', 'joined', 'DATE', '—', '—'], ['Orders', 'id', 'INT', 'PK', '—'], ['Orders', 'buyer', 'INT', 'FK', 'Customers.id'], ['Orders', 'placed', 'DATE', '—', '—'], ['Lines', 'id', 'INT', 'PK', '—'], ['Lines', 'order_id', 'INT', 'FK', 'Orders.id'], ['Lines', 'sku', 'TEXT', 'FK', 'Products.sku'], ['Lines', 'qty', 'INT', '—', '—'], ['Products', 'sku', 'TEXT', 'PK', '—'], ['Products', 'price', 'DECIMAL', '—', '—']
]);
example('sbgn', 'A simplified carbon cycle', 'Conceptual process map · selected compounds only', 'The shared sugar and carbon dioxide nodes connect the two processes. This view omits reaction quantities.', [
    ['Carbon dioxide', 'Photosynthesis', 'Sugar'], ['Water', 'Photosynthesis', 'Oxygen'], ['Sugar', 'Respiration', 'Carbon dioxide'], ['Oxygen', 'Respiration', 'Water']
]);
example('requirement-traceability', 'Pickup acceptance coverage', 'Requirements, designs and verification cases', 'The receipt requirement has no verification case. Assign one before release.', [
    ['R1 Reserve', 'D1 Stock', 'T1 Hold'], ['R2 Expire', 'D1 Stock', 'T2 Release'], ['R3 Unlock', 'D2 Locker', 'T3 Code'], ['R4 Reject', 'D2 Locker', 'T4 Deny'], ['R5 Receipt', 'D3 Email', null]
]);
example('event-modeling', 'What changes after checkout', 'Commands, recorded events and resulting views', 'The dispatch view becomes available only after a parcel is packed.', [
    [1, 'Place order', 'Order placed', 'Order list'], [2, 'Reserve', 'Stock held', 'Pick list'], [3, 'Pack', 'Parcel ready', 'Dispatch'], [4, 'Ship', 'In transit', 'Tracking'], [5, 'Deliver', 'Delivered', 'History']
]);
example('unit-grid', 'First-attempt deliveries', '100 consecutive parcels · one square per delivery', 'Of the 100 sampled parcels, 14 needed another delivery attempt.', [['On first attempt', 86]]);
example('schedule-network', 'Critical path to opening day', 'Task duration and total float · working days', 'An opening date depends on both equipment and connectivity. Tasks with zero float determine the earliest finish.', [
    ['Survey', null, 2], ['Order kit', 'Survey', 4], ['Cabling', 'Survey', 3], ['Install', 'Order kit', 2], ['Install', 'Cabling', 2], ['Network', 'Cabling', 2], ['Test', 'Install', 2], ['Test', 'Network', 2], ['Open', 'Test', 1]
]);
example('packet-structure', 'Scanner event header', 'Two 32-bit words · offsets counted from zero', 'The first word identifies the event. The second carries the timestamp and a check value.', [
    ['Version', 0, 4], ['Flags', 4, 4], ['Type', 8, 8], ['Parcel ID', 16, 16], ['Timestamp', 32, 24], ['CRC', 56, 8]
]);
example('procedure-chart', 'Approving a damaged return', 'Documents and decisions by responsible team', 'The desk records evidence before inspection. Finance files the credit record after repayment.', [
    ['Register', 1, 'Desk', 'Return', 'Create'], ['Photograph', 2, 'Desk', 'Evidence', 'Attach'], ['Inspect', 3, 'Quality', 'Report', 'Check'], ['Approve', 4, 'Quality', 'Claim', 'Sign'], ['Repay', 5, 'Finance', 'Credit', 'Issue'], ['Archive', 6, 'Finance', 'Record', 'File']
]);
export { stories };
