const router = require('express').Router();
const Settings = require('../models/Settings');
const asyncHandler = require('../utils/asyncHandler');
const { MALAYSIAN_STATES } = require('../utils/helpers');

// Public storefront settings
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const s = await Settings.getGlobal();
    res.json({
      siteName: s.siteName,
      supportEmail: s.supportEmail,
      supportPhone: s.supportPhone,
      currency: s.currency,
      taxRate: s.taxRate,
      freeShippingThreshold: s.freeShippingThreshold,
      shippingFeeWest: s.shippingFeeWest,
      shippingFeeEast: s.shippingFeeEast,
      codEnabled: s.codEnabled,
      announcement: s.announcement,
      maintenanceMode: s.maintenanceMode,
      states: MALAYSIAN_STATES,
    });
  })
);

module.exports = router;
