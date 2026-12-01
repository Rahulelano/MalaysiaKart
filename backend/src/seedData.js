const User = require('./models/User');
const Category = require('./models/Category');
const Product = require('./models/Product');
const Coupon = require('./models/Coupon');
const Settings = require('./models/Settings');
const Vendor = require('./models/Vendor');
const Banner = require('./models/Banner');
const { slugify } = require('./utils/helpers');

const CATEGORIES = [
  { name: 'Mobiles & Electronics', icon: '📱', description: 'Phones, laptops, audio and gadgets' },
  { name: 'Fashion', icon: '👗', description: 'Clothing, batik, baju kurung and accessories' },
  { name: 'Home & Kitchen', icon: '🏠', description: 'Cookware, appliances and home decor' },
  { name: 'Beauty & Health', icon: '💄', description: 'Skincare, makeup and wellness' },
  { name: 'Groceries', icon: '🛒', description: 'Local favourites and daily essentials' },
  { name: 'Sports & Outdoors', icon: '🏸', description: 'Badminton, fitness and camping gear' },
  { name: 'Books & Stationery', icon: '📚', description: 'Books, notebooks and office supplies' },
  { name: 'Toys & Baby', icon: '🧸', description: 'Toys, games and baby care' },
];

// [category index, name, brand, price, mrp, stock, featured, highlights]
const PRODUCTS = [
  [0, 'Nova X12 5G Smartphone 8GB/256GB', 'Nova', 1299, 1599, 40, true, ['6.7" AMOLED 120Hz display', '50MP triple camera', '5000mAh battery, 45W fast charge']],
  [0, 'AirBeat Pro Wireless Earbuds', 'AirBeat', 189, 259, 120, true, ['Active noise cancellation', '30h total battery', 'IPX5 water resistant']],
  [0, 'Zenbook Lite 14" Laptop i5 16GB', 'Zentek', 2899, 3299, 15, true, ['Intel Core i5, 16GB RAM', '512GB NVMe SSD', '1.3kg ultra-light']],
  [0, 'PowerGo 20000mAh Power Bank', 'PowerGo', 79, 119, 200, false, ['22.5W fast charging', 'USB-C in/out', 'Flight safe']],
  [0, 'SmartFit Watch S3', 'SmartFit', 249, 349, 4, false, ['Heart rate & SpO2', '14-day battery', 'Built-in GPS']],
  [1, 'Premium Batik Shirt Long Sleeve', 'Batik House', 129, 169, 60, true, ['100% cotton', 'Hand-drawn Malaysian batik', 'Sizes S - XXL']],
  [1, 'Baju Kurung Moden Satin', 'Seri Ayu', 159, 219, 35, true, ['Soft satin silk', 'Modern cut', 'Perfect for Hari Raya']],
  [1, 'Men Classic Sneakers White', 'Langkah', 149, 199, 80, false, ['Breathable mesh lining', 'Cushioned sole', 'Unisex sizing']],
  [1, 'Chiffon Bawal Tudung Printed', 'Seri Ayu', 35, 49, 150, false, ['Lightweight chiffon', 'Easy to style', '45" square']],
  [2, 'Digital Rice Cooker 1.8L', 'Dapur', 199, 259, 45, true, ['Fuzzy logic cooking', 'Non-stick inner pot', 'Keep warm 24h']],
  [2, 'Air Fryer 5.5L Touch Panel', 'Dapur', 259, 359, 30, true, ['8 preset menus', 'Oil-less cooking', 'Dishwasher-safe basket']],
  [2, 'Cordless Stick Vacuum', 'CleanPro', 499, 699, 20, false, ['25kPa suction', '45 min runtime', 'Wall-mount dock']],
  [2, 'Ceramic Dinner Set 16pcs', 'Kayu Living', 119, 159, 25, false, ['Microwave safe', 'Service for 4', 'Minimalist design']],
  [3, 'Vitamin C Brightening Serum 30ml', 'GlowLab', 59, 89, 100, true, ['15% Vitamin C', 'Fragrance free', 'Suitable for humid climate']],
  [3, 'Daily Sunscreen SPF50 PA++++', 'GlowLab', 45, 59, 140, false, ['Lightweight gel', 'No white cast', 'Halal certified']],
  [3, 'Herbal Hair Oil Bunga Raya', 'Warisan', 29, 39, 90, false, ['Traditional formula', 'Strengthens roots', '100ml']],
  [4, 'Teh Tarik Premium 3-in-1 (30 sachets)', 'Teh Tarik Co', 22.9, 26.9, 300, true, ['Rich creamy taste', 'Ready in seconds', 'Halal']],
  [4, 'Sambal Nyonya Homemade 350g', 'Mak Cik Kitchen', 18.5, 22, 160, false, ['No preservatives', 'Medium spicy', 'Made in Melaka']],
  [4, 'Durian Musang King Freeze-Dried 100g', 'Tropika', 69, 89, 3, true, ['100% Musang King', 'Freeze-dried crunchy', 'Product of Pahang']],
  [4, 'Basmathi Rice 5kg', 'Padi Emas', 39.9, 45.9, 0, false, ['Long grain', 'Aromatic', 'Aged 12 months']],
  [5, 'Pro Carbon Badminton Racket', 'Harimau Sports', 219, 299, 50, true, ['Full carbon frame', '4U weight, 30lbs max tension', 'Includes cover']],
  [5, 'Yoga Mat 6mm Anti-Slip', 'Harimau Sports', 49, 79, 70, false, ['TPE eco material', 'Carry strap included', '183 x 61 cm']],
  [6, 'Malaysian Folk Tales Collection', 'Penerbit Nusantara', 39, 49, 40, false, ['Illustrated hardcover', 'English & Bahasa Melayu', '256 pages']],
  [7, 'Building Blocks KL Skyline Set', 'BinaBlok', 129, 169, 25, true, ['820 pieces', 'Ages 10+', 'Twin towers model']],
];

// Demo marketplace sellers: one approved (with products) and one waiting for verification.
async function seedVendors(log) {
  if (!(await User.exists({ email: 'seller@malaysiakart.my' }))) {
    const u = await User.create({ name: 'Farah Seller', email: 'seller@malaysiakart.my', password: 'Seller@123', role: 'vendor', phone: '017-2223344' });
    const v = await Vendor.create({
      user: u._id, shopName: 'Batik Nusantara Store', slug: 'batik-nusantara-store', phone: '017-2223344',
      businessRegNo: '202301012345 (1234567-A)', description: 'Handmade batik and songket from Kelantan & Terengganu.',
      address: { line1: 'Lot 5, Jalan Sultanah Zainab', city: 'Kota Bharu', state: 'Kelantan', postcode: '15000' },
      status: 'approved', approvedAt: new Date(), reviewedAt: new Date(),
    });
    const fashion = await Category.findOne({ slug: 'fashion' });
    const home = await Category.findOne({ slug: 'home-kitchen' });
    if (fashion && home) {
      const items = [
        [fashion, 'Kelantan Batik Sarong Hand-drawn', 89, 129, 30, ['Pure cotton', 'Hand-drawn canting batik', '2 metres']],
        [fashion, 'Songket Samping Royal Gold', 249, 320, 8, ['Traditional loom woven', 'Gold thread motif', 'For weddings & Raya']],
        [home, 'Batik Cushion Cover Set of 4', 59, 79, 40, ['45 x 45 cm', 'Zip closure', 'Machine washable']],
      ];
      for (const [cat, name, price, mrp, stock, highlights] of items) {
        // eslint-disable-next-line no-await-in-loop
        await Product.create({
          name, slug: slugify(name), brand: 'Batik Nusantara', price, mrp, stock, highlights, category: cat._id,
          description: `${name}. ${highlights.join('. ')}. Sold and shipped by Batik Nusantara Store, Kota Bharu.`,
          vendor: v._id, createdBy: u._id,
        });
      }
    }
    log('Seeded approved seller "Batik Nusantara Store" with 3 products.');
  }
  if (!(await User.exists({ email: 'newseller@malaysiakart.my' }))) {
    const u = await User.create({ name: 'Jason Lim', email: 'newseller@malaysiakart.my', password: 'Seller@123', phone: '016-5556677' });
    await Vendor.create({
      user: u._id, shopName: 'Kraf Borneo Sabah', slug: 'kraf-borneo-sabah', phone: '016-5556677',
      businessRegNo: '202401098765 (7654321-K)', description: 'Sabah handicrafts, pearls and Tenom coffee.',
      address: { line1: '12, Jalan Gaya', city: 'Kota Kinabalu', state: 'Sabah', postcode: '88000' },
    });
    log('Seeded pending seller application "Kraf Borneo Sabah".');
  }
}

// Demo colour options on a few products + editable hero banners (only added once)
async function seedColoursAndBanners(log) {
  const COLOURS = {
    'airbeat-pro-wireless-earbuds': [['Midnight Black', '#1f2430', 50], ['Pearl White', '#f2f2f2', 40], ['Ocean Blue', '#1e5bb8', 30]],
    'premium-batik-shirt-long-sleeve': [['Merah Maroon', '#8c1d2c', 20], ['Biru Laut', '#0b3d91', 25], ['Hijau Pandan', '#2f7d4a', 15]],
    'smartfit-watch-s3': [['Graphite', '#3a3f47', 2, null], ['Rose Gold', '#d4a59a', 2, 269]],
  };
  let n = 0;
  for (const [slug, list] of Object.entries(COLOURS)) {
    // eslint-disable-next-line no-await-in-loop
    const p = await Product.findOne({ slug });
    if (p && !p.variants.length) {
      p.variants = list.map(([name, hex, stock, price]) => ({ name, hex, stock, ...(price ? { price } : {}) }));
      // eslint-disable-next-line no-await-in-loop
      await p.save();
      n += 1;
    }
  }
  if (n) log(`Added colour options to ${n} products.`);

  if (!(await Banner.estimatedDocumentCount())) {
    await Banner.insertMany([
      { title: 'Mega Year-End Sale', subtitle: 'Up to 40% off electronics & gadgets', link: '/category/mobiles-electronics', theme: 'blue', sortOrder: 0 },
      { title: 'Rasa Malaysia', subtitle: 'Local favourites delivered to your door', link: '/category/groceries', theme: 'yellow', sortOrder: 1 },
      { title: 'Fesyen Raya', subtitle: 'Batik, baju kurung & more from RM 35', link: '/category/fashion', theme: 'red', sortOrder: 2 },
    ]);
    log('Seeded 3 hero banners (upload images for them in Admin → Hero Banners).');
  }
}

async function seedDatabase({ log = console.log } = {}) {
  await Settings.getGlobal();

  const users = [
    { name: 'Super Admin', email: process.env.SUPERADMIN_EMAIL || 'superadmin@malaysiakart.my', password: process.env.SUPERADMIN_PASSWORD || 'SuperAdmin@123', role: 'superadmin' },
    { name: 'Store Admin', email: 'admin@malaysiakart.my', password: 'Admin@123', role: 'admin' },
    { name: 'Aisyah Rahman', email: 'customer@malaysiakart.my', password: 'Customer@123', role: 'customer', phone: '012-3456789',
      addresses: [{ label: 'Home', fullName: 'Aisyah Rahman', phone: '012-3456789', line1: '12, Jalan Bukit Bintang', city: 'Kuala Lumpur', state: 'W.P. Kuala Lumpur', postcode: '55100', isDefault: true }] },
  ];
  for (const u of users) {
    // eslint-disable-next-line no-await-in-loop
    if (!(await User.exists({ email: u.email }))) await User.create(u);
  }

  if (await Category.estimatedDocumentCount()) {
    log('Catalog already present — skipped categories/products.');
  } else {
    const cats = await Category.insertMany(CATEGORIES.map((c) => ({ ...c, slug: slugify(c.name) })));
    await Product.insertMany(
      PRODUCTS.map(([ci, name, brand, price, mrp, stock, featured, highlights]) => ({
        name,
        slug: slugify(name),
        brand,
        price,
        mrp,
        stock,
        featured,
        highlights,
        category: cats[ci]._id,
        description: `${name} by ${brand}. ${highlights.join('. ')}. Shipped from our Malaysian warehouse with fast delivery nationwide.`,
        images: [],
      }))
    );
    log(`Seeded ${cats.length} categories and ${PRODUCTS.length} products.`);
  }

  await seedVendors(log);
  await seedColoursAndBanners(log);

  if (!(await Coupon.estimatedDocumentCount())) {
    await Coupon.insertMany([
      { code: 'SELAMAT10', description: '10% off, max RM 50', type: 'percent', value: 10, maxDiscount: 50, minOrder: 50 },
      { code: 'MERDEKA20', description: 'RM 20 off orders above RM 150', type: 'flat', value: 20, minOrder: 150 },
    ]);
    log('Seeded coupons SELAMAT10 and MERDEKA20.');
  }
}

module.exports = { seedDatabase };
