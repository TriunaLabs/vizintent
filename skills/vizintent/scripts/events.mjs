// An independent example. All records are generated from fixed fictional fixtures.
const teams = [
    ['Platform', 'Gateway', 'Identity'], ['Payments', 'Checkout', 'Billing'],
    ['Delivery', 'Routing', 'Dispatch'], ['Data', 'Ingest', 'Reports']
];
const types = ['Release', 'Incident', 'Maintenance'];
const subjects = [
    ['Updated routing rules', 'Enabled batch requests', 'Published API update', 'Added retry support'],
    ['Elevated response time', 'Delayed jobs', 'Request timeouts', 'Connection failures'],
    ['Rotated certificates', 'Rebuilt cache', 'Scheduled restart', 'Upgraded storage']
];
function examples() {
    const data = [];
    for (let day = 0; day < 7; day++)
        teams.forEach(([team, first, second], lane) => {
            for (let i = 0; i < 1 + (lane * 2 + day) % 3; i++) {
                const n = data.length, kind = [0, 1, 0, 2, 1, 2, 0, 0, 1, 0, 2][(n * 7 + day) % 11];
                data.push({
                    id: 'EV-' + (1001 + n), time: new Date(Date.UTC(2026, 4, 11 + day, 6 + 6 * i + lane, (n * 17) % 60)).toISOString(),
                    team, service: (day + i) % 2 === 0 ? first : second, type: types[kind],
                    title: subjects[kind][(day + lane + i) % 4], minutes: 5 + 5 * ((n * 7 + day + lane) % (kind === 0 ? 6 : 18))
                });
            }
        });
    return data;
}
export const eventRequest = {
    family: 'explorers', prefer: 'service-events', width: 840,
    title: 'Service events', source: 'Fictional service log', data: examples()
};
export const eventExplorer = {
    family: 'explorers', id: 'service-events', version: '1.0.0', title: 'Service events',
    accepts: { id: 'string', time: 'date', team: 'string', service: 'string', type: 'string', title: 'string', minutes: 'number' },
    explorer: {
        key: 'id', levels: ['team', 'service'], facets: ['type', 'team'], ranges: ['time', 'minutes'],
        search: ['title', 'service', 'team', 'id'], motion: { duration: 260, easing: 'ease-out' }
    },
    caution: 'Only days with visible events are shown. Spacing within a day represents order, not elapsed time.',
    validate({ rows, fields }) {
        if (rows?.some(row => !types.some(type => type === row[fields.type])))
            return ['Expected Release, Incident or Maintenance.'];
        if (rows?.some(row => Number(row[fields.minutes]) < 0))
            return ['Duration cannot be negative.'];
        return [];
    },
    recommend: () => 'Each event has a stable ID, a timestamp and two levels of ownership.',
    describe: () => ({
        shortDescription: 'Service events grouped by owner and UTC day.',
        longDescription: 'Rows show teams or services. Read across each day in time order. Circles show releases, squares show incidents and crosses show maintenance. An outline marks the selected event. Only dates with events are shown.'
    }),
    render({ fields, rows, width, view }) {
        const marks = [];
        const role = view?.path.length ? 'service' : 'team';
        const get = (row, k) => String(row[fields[k]]);
        const groups = new Map();
        const events = rows.map(row => {
            const time = Date.parse(get(row, 'time'));
            return { id: get(row, 'id'), group: get(row, role), type: get(row, 'type'), time, date: new Date(time).toISOString().slice(0, 10) };
        });
        for (const e of events) {
            if (!groups.has(e.group))
                groups.set(e.group, new Map());
            const group = groups.get(e.group);
            if (!group.has(e.date))
                group.set(e.date, []);
            group.get(e.date).push(e);
        }
        const dates = [...new Set(events.map(e => e.date))].sort();
        const left = 118, capacity = Math.max(1, Math.floor((width - left - 4) / 82));
        const text = (x, y, text, fill, size = 13, anchor = 'start', key) => marks.push({ type: 'text', x, y, text, fill, size, anchor, ...(key ? { key } : {}) });
        const line = (x1, y1, x2, y2, stroke, strokeWidth = 1, key) => marks.push({ type: 'line', x1, y1, x2, y2, stroke, strokeWidth, ...(key ? { key } : {}) });
        const dateFormat = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC', ...(dates[0].slice(0, 4) !== dates.at(-1).slice(0, 4) ? { year: '2-digit' } : {}) });
        let y = 0;
        for (let offset = 0; offset < dates.length; offset += capacity) {
            const days = dates.slice(offset, offset + capacity);
            const column = (width - left - 4) / days.length;
            const across = Math.floor((column - 8) / 23);
            y += 28;
            text(10, y - 10, role === 'team' ? 'TEAM' : 'SERVICE', '#516c65', 11);
            days.forEach((date, i) => text(left + column * (i + .5), y - 10, dateFormat.format(new Date(date)), '#425f59', 13, 'middle'));
            let index = 0;
            for (const [name, byDay] of groups) {
                const height = Math.max(54, 14 + 24 * Math.ceil(Math.max(...days.map(d => byDay.get(d)?.length ?? 0)) / across));
                marks.push({ type: 'rect', x: 0, y, width, height, fill: index % 2 ? '#ffffff' : '#f3f7f6' });
                const label = name.length > 13 ? name.slice(0, 12) + '…' : name;
                const groupKey = (view?.path.length ?? 0) < 2 ? 'group-' + index : undefined;
                text(10, y + height / 2 + 5, label, '#154f43', 14, 'start', groupKey);
                days.forEach((day, i) => {
                    const x = left + column * i;
                    line(x, y, x, y + height, '#dce6e2');
                    const batch = byDay.get(day) ?? [];
                    batch.sort((a, b) => a.time - b.time).forEach((e, j) => {
                        const row = Math.floor(j / across), count = Math.min(across, batch.length - row * across);
                        const cx = x + column / 2 + 23 * (j % across - (count - 1) / 2);
                        const cy = y + height / 2 + 24 * (row - (Math.ceil(batch.length / across) - 1) / 2);
                        const key = 'event-' + e.id;
                        if (e.id === view?.selected) {
                            marks.push({ type: 'circle', cx, cy, r: 11, fill: '#102f2a', key }, { type: 'circle', cx, cy, r: 9, fill: '#ffffff', key });
                        }
                        if (e.type === 'Release')
                            marks.push({ type: 'circle', cx, cy, r: 6.5, fill: '#087860', key });
                        else if (e.type === 'Incident')
                            marks.push({ type: 'rect', x: cx - 6, y: cy - 6, width: 12, height: 12, fill: '#c04722', key });
                        else {
                            line(cx - 7, cy, cx + 7, cy, '#6146b0', 4, key);
                            line(cx, cy - 7, cx, cy + 7, '#6146b0', 4, key);
                        }
                    });
                });
                y += height;
                index++;
            }
            line(0, y, width, y, '#dce6e2');
            y += 10;
        }
        return { height: y, marks };
    }
};
