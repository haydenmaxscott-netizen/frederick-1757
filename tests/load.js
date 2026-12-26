/* Loads the rules without a browser, in the order index.html does. */
for (const f of ['data/places', 'data/geo', 'data/history', 'rules/map', 'rules/campaign']) require('../js/' + f + '.js');
module.exports = globalThis.FRD;
