# AuctionHub – Online Auction Management System (MERN Stack)

AuctionHub is a role-flexible full-stack MERN web application where every registered user has **one unified account** and can act as both a **seller** (creating and managing auctions) and a **buyer** (browsing and placing bids) without maintaining separate accounts.

## Key Features Implemented

1. **Unified Single-Account Authentication & Profile**
   - Single registration & login (`bcryptjs` password hashing + JWT auth)
   - Forgot password & reset code flow, change password, profile & avatar editing
   - Business rule enforcement: users cannot bid on their own auctions
2. **User Dashboard & Activity Views**
   - Personal stats (total auctions created, active auctions, total bids placed, auctions won)
   - Quick navigation across My Auctions, My Bids, Won Auctions, Watchlist, Notifications, and Transactions
3. **Auction Creation & Lifecycle Management**
   - Multi-image uploads (`multer`) + external image URLs
   - Starting price, minimum bid increment, optional reserve price, start/end schedule, location, terms & conditions
   - Edit & cancel locked automatically once bidding starts
4. **Browse, Search, Filter & Sort**
   - Search by keyword, filter by category, status, price range, and sort by newest, ending soon, highest bid, or most bids
5. **Atomic Real-Time Bidding (Socket.IO)**
   - Atomic `findOneAndUpdate` compare-and-set bidding prevents race conditions when simultaneous bids arrive
   - Live bid feed, outbid alerts, and optional 2-minute anti-sniping extension
6. **Automatic Winner Selection & Timer Scheduler**
   - Automatically activates `upcoming` auctions and closes expired `active` auctions
   - Evaluates reserve price (`sold`, `reserve_not_met`, or `no_bids`) and creates pending transaction records
7. **Transactions, Simulated Payments & Reviews**
   - Statuses: `Payment Pending`, `Payment Completed`, `Payment Failed`, `Order Completed`
   - Buyer/seller ratings & reviews after completed auctions
8. **Admin Management Console**
   - Separate `admin` role to monitor users (suspend/unsuspend), remove inappropriate listings, manage categories, monitor bids & transactions, review fraud reports, and view analytics

## Tech Stack

- **Frontend:** React 18, Vite, React Router, Axios, Socket.IO Client, Lucide Icons
- **Backend:** Node.js, Express.js, Mongoose (MongoDB), Socket.IO, JWT, bcryptjs, Multer
- **Database:** MongoDB (Local or MongoDB Atlas; optional `USE_MEMORY_DB=true` for zero-setup local demos)

## Setup & Running

### 1. Configure Environment
Update `server/.env` with your MongoDB connection string (Local MongoDB or MongoDB Atlas):
```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/auctionhub
JWT_SECRET=your_secret_key
CLIENT_URL=http://localhost:5173
USE_MEMORY_DB=false
```
> Tip: If you do not have MongoDB installed locally yet, set `USE_MEMORY_DB=true` in `server/.env` to run with an embedded in-memory MongoDB server and auto-seeded demo data.

### 2. Install Dependencies
```bash
npm run install:all
```

### 3. Seed Demo Data (when using local MongoDB / Atlas)
```bash
npm run seed
```
Demo credentials created by the seed script:
- **User (Buyer & Seller):** `ganapathi@example.com` / `Demo@123`
- **User (Buyer & Seller):** `ananya@example.com` / `Demo@123`
- **Admin:** `admin@auctionhub.com` / `Admin@123`

### 4. Start Backend & Frontend
In terminal 1:
```bash
npm run dev:server
```
In terminal 2:
```bash
npm run dev:client
```
Open `http://localhost:5173` in your browser.

### 5. Run Automated Tests
```bash
npm test
```
