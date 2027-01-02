/** A fixed, public, synthetic workload. There are no names or customer identifiers. */
export const orderCount = 1000000;
export const regions = ['East', 'Midwest', 'South', 'West'];
export const channels = ['Direct', 'Online', 'Partner'];
export const products = ['Audio', 'Cameras', 'Displays', 'Storage', 'Wearables'];
export const orderLevels = ['region', 'channel', 'product'];
export const orderFields = ['id', 'month', 'region', 'channel', 'product', 'units', 'revenue'];
function mix(n) {
    n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
    n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
    return (n ^ (n >>> 16)) >>> 0;
}
export function sampleOrder(id) {
    if (!Number.isInteger(id) || id < 1 || id > orderCount)
        throw Error('Use order numbers 1–1000000.');
    const a = mix(id), b = mix(id + orderCount);
    const month = 1 + a % 12, units = 1 + b % 18;
    const region = regions[(a >>> 9) % 4], channel = channels[(b >>> 6) % 3];
    const index = (a >>> 16) % 5, product = products[index];
    const amount = [85, 340, 215, 119, 165][index];
    const revenue = units * (amount + ((b >>> 16) % 59) + month);
    return { id, month, region, channel, product, units, revenue };
}
