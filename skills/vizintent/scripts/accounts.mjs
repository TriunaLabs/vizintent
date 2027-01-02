export const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const segments = ['Retail', 'Technology', 'Services', 'Manufacturing', 'Healthcare'];
const territories = {
    West: ['California', 'Colorado', 'Oregon', 'Washington', 'Nevada'],
    South: ['Texas', 'Florida', 'Georgia', 'Virginia', 'Tennessee'],
    Midwest: ['Ohio', 'Illinois', 'Indiana', 'Michigan', 'Wisconsin'],
    Northeast: ['Maine', 'New York', 'Vermont', 'Massachusetts', 'Pennsylvania']
};
const first = 'Alder Alpine Atlas Aurora Ash Birch Blue Cedar Clear Cloud Copper Coral Cypress Delta Eagle Elm Evergreen Fox Granite Harbor Hazel Highland Indigo Juniper Lake Linden Maple North Oak Ocean Olive Orion Pacific Pine Prairie Quartz Red River Sage Silver Spruce Stone Summit Terra Union Valley West Willow'.split(' ');
const last = 'Bridge Brook Canyon Coast Cove Creek Crest Dale Falls Field Forest Forge Glen Grove Hill Lake Landing Mill Park Peak Point Ridge Rock Shore Springs Square Station Trail Vale View Works'.split(' ');
const suffix = 'Partners Co Group Supply Labs Industries Systems Collective Studio Holdings'.split(' ');
const season = [0.73, 0.84, 0.98, 0.90, 1.04, 1.16, 1.02, 0.94, 1.12, 1.21, 1.37, 1.49];
/** Reproducible synthetic accounts in whole USD. No customer or network data. */
export function sampleAccounts(count = 50000, seed = 130) {
    if (!Number.isInteger(count) || count < 0 || count > 100000 || !Number.isInteger(seed))
        throw Error('Choose 0–100000 accounts and an integer seed.');
    let n = seed >>> 0;
    function random() {
        n = (Math.imul(1664525, n) + 1013904223) >>> 0;
        return n / 4294967296;
    }
    function pick(a) { return a[Math.floor(random() * a.length)]; }
    const regions = Object.keys(territories);
    return Array.from({ length: count }, (_, i) => {
        const region = pick(regions), state = pick(territories[region]), segment = pick(segments);
        const account = pick(first) + ' ' + pick(last) + ' ' + pick(suffix);
        const target = (100 + Math.floor(2400 * random() ** 2)) * 12;
        const factor = (0.54 + random() * 0.78) * ({ West: 0.84, Midwest: 0.96, South: 1.13, Northeast: 1.05 })[region];
        const slope = random() - 0.5;
        let revenue = 0;
        const series = {};
        months.forEach((month, index) => {
            const amount = Math.round(target / 12 * factor * season[index] * (0.62 + random() * 0.76) * (1 + slope * (index - 5.5) / 11));
            series[month] = amount;
            revenue += amount;
        });
        return { id: 'AC-' + String(i + 1).padStart(5, '0'), account, region, state, segment, annualTarget: target,
            ...performanceFields(revenue, target), ...series };
    });
}
function performanceFields(revenue, target) {
    return { revenue, target, attainment: Math.floor(revenue / target * 1000) / 10, status: revenue >= target ? 'On target' : 'Below target' };
}
export function accountPeriod(rows, month) {
    if (month !== 'Year' && !months.includes(month))
        throw Error('Choose a month or Year.');
    return rows.map(row => ({ ...row, ...performanceFields(month === 'Year' ? months.reduce((sum, k) => sum + row[k], 0) : row[month], month === 'Year' ? row.annualTarget : row.annualTarget / 12) }));
}
export const accountConfig = {
    key: 'id', columns: ['id', 'account', 'region', 'state', 'segment', 'status', 'attainment', 'annualTarget', 'revenue', 'target', ...months],
    search: ['id', 'account', 'state', 'region'], levels: ['region', 'state', 'segment'], facets: ['region', 'segment', 'status'],
    measures: ['revenue', 'target', 'annualTarget', ...months], pageSize: 25, sort: { column: 'revenue', direction: 'desc' }
};
