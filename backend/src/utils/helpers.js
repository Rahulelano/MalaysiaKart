const ActivityLog = require('../models/ActivityLog');

const MALAYSIAN_STATES = [
  'Johor', 'Kedah', 'Kelantan', 'Melaka', 'Negeri Sembilan', 'Pahang', 'Perak', 'Perlis',
  'Pulau Pinang', 'Sabah', 'Sarawak', 'Selangor', 'Terengganu',
  'W.P. Kuala Lumpur', 'W.P. Labuan', 'W.P. Putrajaya',
];
const EAST_MALAYSIA = new Set(['Sabah', 'Sarawak', 'W.P. Labuan']);

function slugify(text) {
  return String(text)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const round2 = (n) => Math.round(n * 100) / 100;

function calcTotals(itemsTotal, state, settings, discount = 0) {
  const afterDiscount = Math.max(0, itemsTotal - discount);
  let shippingFee = 0;
  if (itemsTotal > 0 && itemsTotal < settings.freeShippingThreshold) {
    shippingFee = EAST_MALAYSIA.has(state) ? settings.shippingFeeEast : settings.shippingFeeWest;
  }
  const tax = round2((afterDiscount * (settings.taxRate || 0)) / 100);
  return {
    itemsTotal: round2(itemsTotal),
    discount: round2(discount),
    shippingFee: round2(shippingFee),
    tax,
    total: round2(afterDiscount + shippingFee + tax),
  };
}

// Only allow plain string values from query params (blocks ?a[$ne]=x operator injection)
const str = (v) => (typeof v === 'string' ? v : undefined);

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function pick(obj, keys) {
  const out = {};
  keys.forEach((k) => {
    if (obj[k] !== undefined) out[k] = obj[k];
  });
  return out;
}

async function logActivity(user, action, target, meta) {
  try {
    await ActivityLog.create({
      actor: user && user._id,
      actorName: user && user.name,
      actorRole: user && user.role,
      action,
      target,
      meta,
    });
  } catch (e) {
    /* logging must never break a request */
  }
}

module.exports = { MALAYSIAN_STATES, EAST_MALAYSIA, slugify, round2, calcTotals, str, escapeRegex, pick, logActivity };
