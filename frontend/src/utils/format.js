export const rm = (n) =>
  `RM ${Number(n || 0).toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const discountPct = (price, mrp) => (mrp && mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0);

export const fmtDate = (d, withTime = false) =>
  d
    ? new Date(d).toLocaleString('en-MY', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
      })
    : '';

export const STATUS_COLORS = {
  Pending: 'amber',
  Confirmed: 'blue',
  Packed: 'blue',
  Shipped: 'indigo',
  'Out for Delivery': 'indigo',
  Delivered: 'green',
  Cancelled: 'red',
  Paid: 'green',
  Refunded: 'gray',
  Failed: 'red',
};

export const ORDER_FLOW = ['Pending', 'Confirmed', 'Packed', 'Shipped', 'Out for Delivery', 'Delivered'];

export const PAYMENT_LABELS = {
  COD: 'Cash on Delivery',
  FPX: 'FPX Online Banking',
  Card: 'Credit / Debit Card',
  eWallet: 'eWallet (TNG / GrabPay / Boost)',
};
