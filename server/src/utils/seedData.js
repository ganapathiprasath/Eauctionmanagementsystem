const bcrypt = require('bcryptjs');
const Category = require('../models/Category');
const User = require('../models/User');
const Auction = require('../models/Auction');
const Bid = require('../models/Bid');
const Notification = require('../models/Notification');

const DEFAULT_CATEGORIES = [
  { name: 'Electronics', slug: 'electronics', description: 'Laptops, smartphones, cameras, audio gear, and gadgets', icon: 'laptop' },
  { name: 'Vehicles', slug: 'vehicles', description: 'Cars, motorcycles, scooters, and automotive accessories', icon: 'car' },
  { name: 'Furniture', slug: 'furniture', description: 'Home & office furniture, desks, chairs, and decor', icon: 'armchair' },
  { name: 'Fashion', slug: 'fashion', description: 'Watches, sneakers, bags, apparel, and accessories', icon: 'watch' },
  { name: 'Collectibles', slug: 'collectibles', description: 'Vintage items, art, coins, stamps, and memorabilia', icon: 'gem' },
  { name: 'Books', slug: 'books', description: 'Textbooks, rare editions, comics, and literature', icon: 'book-open' },
  { name: 'Sports Equipment', slug: 'sports-equipment', description: 'Bicycles, fitness gear, cricket, and outdoor equipment', icon: 'dumbbell' },
  { name: 'Other Products', slug: 'other-products', description: 'Tools, musical instruments, and miscellaneous items', icon: 'package' },
];

async function ensureDefaultCategoriesAndAdmin() {
  for (const cat of DEFAULT_CATEGORIES) {
    await Category.findOneAndUpdate(
      { slug: cat.slug },
      { $setOnInsert: cat },
      { upsert: true, new: true }
    );
  }

  const adminEmail = 'admin@auctionhub.com';
  const existingAdmin = await User.findOne({ email: adminEmail });
  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash('Admin@123', 10);
    await User.create({
      name: 'AuctionHub Admin',
      email: adminEmail,
      phone: '+91 9876500000',
      passwordHash,
      role: 'admin',
      location: 'Bengaluru, India',
      bio: 'Platform Administrator for AuctionHub',
    });
  }
}

async function seedDemoData() {
  await ensureDefaultCategoriesAndAdmin();

  const existingAuctions = await Auction.countDocuments();
  if (existingAuctions > 0) {
    return { seeded: false, message: 'Database already contains auctions.' };
  }

  const passwordHash = await bcrypt.hash('Demo@123', 10);

  const [ganapathi, ananya, rohan] = await Promise.all([
    User.findOneAndUpdate(
      { email: 'ganapathi@example.com' },
      {
        $setOnInsert: {
          name: 'Ganapathi Prasath',
          email: 'ganapathi@example.com',
          phone: '+91 9876543210',
          passwordHash,
          role: 'user',
          location: 'Chennai, India',
          bio: 'Tech enthusiast buying and selling laptops, gadgets, and collectibles.',
        },
      },
      { upsert: true, new: true }
    ),
    User.findOneAndUpdate(
      { email: 'ananya@example.com' },
      {
        $setOnInsert: {
          name: 'Ananya Sharma',
          email: 'ananya@example.com',
          phone: '+91 9876543211',
          passwordHash,
          role: 'user',
          location: 'Bengaluru, India',
          bio: 'Design student & vintage watch collector.',
        },
      },
      { upsert: true, new: true }
    ),
    User.findOneAndUpdate(
      { email: 'rohan@example.com' },
      {
        $setOnInsert: {
          name: 'Rohan Mehta',
          email: 'rohan@example.com',
          phone: '+91 9876543212',
          passwordHash,
          role: 'user',
          location: 'Pune, India',
          bio: 'Cyclist and photography hobbyist.',
        },
      },
      { upsert: true, new: true }
    ),
  ]);

  const categories = await Category.find();
  const catMap = Object.fromEntries(categories.map((c) => [c.slug, c._id]));

  const now = Date.now();
  const hours = (h) => new Date(now + h * 60 * 60 * 1000);

  const sampleAuctions = await Auction.insertMany([
    {
      title: 'Dell Inspiron 15 Laptop (16GB RAM, 512GB SSD)',
      description:
        'Well-maintained Dell Inspiron 15 laptop with Intel i7 12th Gen processor, 16GB DDR4 RAM, 512GB NVMe SSD, backlit keyboard, and original 65W charger. Zero scratches on screen.',
      category: catMap['electronics'],
      images: [
        'https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?auto=format&fit=crop&w=900&q=80',
      ],
      startingPrice: 15000,
      minimumIncrement: 500,
      reservePrice: 20000,
      currentBid: 16500,
      bidCount: 3,
      highestBidder: ananya._id,
      seller: ganapathi._id,
      startDate: hours(-12),
      endDate: hours(48),
      location: 'Chennai, Tamil Nadu',
      termsAndConditions: 'Includes original charger and laptop sleeve. Local pickup or insured courier available.',
      status: 'active',
    },
    {
      title: 'Apple iPhone 14 Pro 256GB – Space Black',
      description:
        'Unlocked iPhone 14 Pro 256GB in Space Black. Battery health at 91%, original box and USB-C to Lightning cable included. Always used with tempered glass.',
      category: catMap['electronics'],
      images: [
        'https://images.unsplash.com/photo-1678685888221-cda773a3dcdb?auto=format&fit=crop&w=900&q=80',
      ],
      startingPrice: 35000,
      minimumIncrement: 1000,
      reservePrice: 0,
      currentBid: 38000,
      bidCount: 2,
      highestBidder: ganapathi._id,
      seller: ananya._id,
      startDate: hours(-6),
      endDate: hours(18),
      location: 'Bengaluru, Karnataka',
      termsAndConditions: 'Payment within 48 hours of auction close.',
      status: 'active',
    },
    {
      title: 'Seiko 5 Sports Automatic Mechanical Watch',
      description:
        'Authentic Seiko 5 Sports SRPD55 automatic watch with exhibition case back, stainless steel bracelet, and original warranty card.',
      category: catMap['fashion'],
      images: [
        'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=900&q=80',
      ],
      startingPrice: 8000,
      minimumIncrement: 500,
      reservePrice: 10000,
      currentBid: 9500,
      bidCount: 2,
      highestBidder: rohan._id,
      seller: ananya._id,
      startDate: hours(-20),
      endDate: hours(4),
      location: 'Bengaluru, Karnataka',
      status: 'active',
    },
    {
      title: 'Trek Marlin 6 Mountain Bike – 29" Wheels',
      description:
        'Lightweight Alpha Silver Aluminum frame mountain bike with Shimano Deore 1x10 drivetrain and hydraulic disc brakes. Serviced last month.',
      category: catMap['sports-equipment'],
      images: [
        'https://images.unsplash.com/photo-1532298229144-0ec0c57515c7?auto=format&fit=crop&w=900&q=80',
      ],
      startingPrice: 18000,
      minimumIncrement: 1000,
      reservePrice: 0,
      currentBid: 0,
      bidCount: 0,
      seller: rohan._id,
      startDate: hours(-2),
      endDate: hours(72),
      location: 'Pune, Maharashtra',
      status: 'active',
    },
    {
      title: 'Ergonomic Mesh Office Chair with Lumbar Support',
      description:
        'Breathable high-back ergonomic study/office chair with adjustable armrests, tilt lock, and smooth rolling casters. Ideal for long coding sessions.',
      category: catMap['furniture'],
      images: [
        'https://images.unsplash.com/photo-1580480055273-228ff5388ef8?auto=format&fit=crop&w=900&q=80',
      ],
      startingPrice: 4000,
      minimumIncrement: 250,
      reservePrice: 0,
      currentBid: 4500,
      bidCount: 2,
      highestBidder: ganapathi._id,
      seller: rohan._id,
      startDate: hours(-10),
      endDate: hours(24),
      location: 'Pune, Maharashtra',
      status: 'active',
    },
    {
      title: 'Sony Alpha A6400 Mirrorless Camera + 16-50mm Lens',
      description:
        'Low shutter count (~4,200 clicks). Includes kit lens, 2 batteries, dual charger, and 64GB UHS-II SD card. Auction opens soon!',
      category: catMap['electronics'],
      images: [
        'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=900&q=80',
      ],
      startingPrice: 42000,
      minimumIncrement: 1500,
      reservePrice: 48000,
      currentBid: 0,
      bidCount: 0,
      seller: ganapathi._id,
      startDate: hours(6),
      endDate: hours(96),
      location: 'Chennai, Tamil Nadu',
      status: 'upcoming',
    },
  ]);

  const [laptop, iphone, watch, _bike, chair] = sampleAuctions;

  await Bid.insertMany([
    { auction: laptop._id, bidder: ananya._id, amount: 15000, createdAt: hours(-10) },
    { auction: laptop._id, bidder: rohan._id, amount: 15500, createdAt: hours(-8) },
    { auction: laptop._id, bidder: ananya._id, amount: 16500, createdAt: hours(-5) },

    { auction: iphone._id, bidder: rohan._id, amount: 35000, createdAt: hours(-4) },
    { auction: iphone._id, bidder: ganapathi._id, amount: 38000, createdAt: hours(-2) },

    { auction: watch._id, bidder: ganapathi._id, amount: 8000, createdAt: hours(-12) },
    { auction: watch._id, bidder: rohan._id, amount: 9500, createdAt: hours(-6) },

    { auction: chair._id, bidder: ananya._id, amount: 4000, createdAt: hours(-7) },
    { auction: chair._id, bidder: ganapathi._id, amount: 4500, createdAt: hours(-3) },
  ]);

  await Notification.insertMany([
    {
      user: ganapathi._id,
      type: 'new_bid',
      title: 'New bid on your laptop',
      message: 'Ananya Sharma placed a bid of ₹16,500 on "Dell Inspiron 15 Laptop".',
      link: `/auctions/${laptop._id}`,
      relatedAuction: laptop._id,
    },
    {
      user: ganapathi._id,
      type: 'highest_bidder',
      title: 'You are currently the highest bidder!',
      message: 'Your bid of ₹38,000 leads on "Apple iPhone 14 Pro 256GB – Space Black".',
      link: `/auctions/${iphone._id}`,
      relatedAuction: iphone._id,
    },
    {
      user: ganapathi._id,
      type: 'outbid',
      title: 'You were outbid',
      message: 'Rohan Mehta bid ₹9,500 on "Seiko 5 Sports Automatic Mechanical Watch".',
      link: `/auctions/${watch._id}`,
      relatedAuction: watch._id,
    },
  ]);

  return { seeded: true, message: 'Demo users, categories, auctions, and bids seeded.' };
}

module.exports = {
  DEFAULT_CATEGORIES,
  ensureDefaultCategoriesAndAdmin,
  seedDemoData,
};
