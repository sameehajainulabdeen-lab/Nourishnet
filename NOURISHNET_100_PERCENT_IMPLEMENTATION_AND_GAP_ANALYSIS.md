# NOURISHNET: COMPLETE SYSTEM GAP ANALYSIS & 100% PRODUCT IMPLEMENTATION BLUEPRINT

**Document:** `NOURISHNET_100_PERCENT_IMPLEMENTATION_AND_GAP_ANALYSIS.md`  
**Project Title:** NourishNet – Community-Driven Food Redistribution and Food Wastage Reduction App  
**Academic Degree:** Final-Year BSc (Hons) in Information Technology – Capstone Project Part 2 (IT402)  
**Candidate Name:** Sameeha (Roll No: `2025102200000001`)  
**Department:** Department of Information Technology, International Open University  
**Audit Baseline:**  
1. `NourishNet_Deliverable1_Sameeha.docx` (Part 1, Deliverable 1: Software Requirements Specification - SRS)  
2. `Nourishnet_Deliverable2.docx` (Part 1, Deliverable 2: System Analysis and Design Documentation)  
3. `d:\NOURISHNET-IT CAPSTONE-2 Deliverable 1.docx` (Part 2, Deliverable 1: Project Report - 50% Implementation Milestone)  
4. Actual Source Code Repository (`c:\Users\abbas\Downloads\Nourishnet-main\Nourishnet-main\nourishnet`)  

---

## TABLE OF CONTENTS
1. [Executive Summary & Cross-Document Alignment](#1-executive-summary--cross-document-alignment)
2. [What is COMPLETED (Verified Implemented Functionality - ~50%)](#2-what-is-completed-verified-implemented-functionality---50)
3. [What is PARTIALLY COMPLETED & Existing Defects / Inconsistencies](#3-what-is-partially-completed--existing-defects--inconsistencies)
4. [What is NOT COMPLETED (Missing SRS & Design Features)](#4-what-is-not-completed-missing-srs--design-features)
5. [Architectural & Technical Blueprint for 100% Product Completion](#5-architectural--technical-blueprint-for-100-product-completion)
   - [5.1 Database Models & Schemas to Add / Update](#51-database-models--schemas-to-add--update)
   - [5.2 REST API Route Handlers to Implement](#52-rest-api-route-handlers-to-implement)
   - [5.3 Frontend Pages, Components & UI Views to Build](#53-frontend-pages-components--ui-views-to-build)
   - [5.4 State Management & Real-Time Sync Strategy](#54-state-management--real-time-sync-strategy)
6. [Step-by-Step Implementation Action Plan (Phase-by-Phase Roadmap)](#6-step-by-step-implementation-action-plan-phase-by-phase-roadmap)
7. [Comprehensive 100% QA & Testing Master Matrix (45 Test Scenarios)](#7-comprehensive-100-qa--testing-master-matrix-45-test-scenarios)
8. [Acceptance Criteria for 100% Final Project Sign-Off](#8-acceptance-criteria-for-100-final-project-sign-off)

---

## 1. EXECUTIVE SUMMARY & CROSS-DOCUMENT ALIGNMENT

NourishNet was conceived across earlier project milestones as an end-to-end community food redistribution ecosystem connecting surplus food donors (restaurants, bakeries, corporate cafeterias, and private households) with recipients (charities, NGOs, welfare shelters, and individuals in need).

### Cross-Milestone Evolution Summary
| Project Document | Milestone Focus | Claimed Architectural Scope | Real Code Status |
| :--- | :--- | :--- | :--- |
| **IT401 Deliverable 1 (SRS)** | Requirements Definition | 14 Functional Requirements (FR1–FR14), 8 Use Cases, 3 Actors (Donor, Recipient, Admin). | Baseline requirements defined; high-level. |
| **IT401 Deliverable 2 (Design)** | System Analysis & Design | 5 Mongoose Models (`User`, `FoodListing`, `FoodRequest`, `ReviewRating`, `Notification`), Express.js backend assumed. | Detailed UML class diagrams, sequence diagrams, and schema definitions. |
| **IT402 Deliverable 1 (Report)** | 50% Implementation Report | Unified Next.js 16 App Router full-stack architecture, 3 Mongoose Models, Core "Happy Path" implemented. | Accurately documents that ~50% is complete and transparently identifies Phase 2 backlog. |
| **Current Source Code** | Working Repository | Next.js 16.1.1, React 19.2.3, TypeScript 5, Mongoose 9.0.2, Redux Toolkit, Tailwind CSS. | **Core Happy Path works**, but major modules (reviews, notifications, chat, admin, search/maps, pickup confirmation) remain unbuilt. |

```
+-------------------------------------------------------------------------------------------------+
|                                NOURISHNET COMPLETION STATUS OVERVIEW                            |
+-------------------------------------------------------------------------------------------------+
| [======================================] [----------------------------------------------------] |
|               COMPLETED (~50%)                                     REMAINING (~50%)             |
|   * User Registration & Bcrypt Hashing                * Handover / Pickup Completion Lifecycle  |
|   * Login & JWT Stateless Bearer Token                * 1-5 Star Ratings & Qualitative Reviews  |
|   * Redux Store & LocalStorage Sync                   * In-App Chat / Messaging Coordination    |
|   * Post Food Donation Listing                        * Live In-App & Push Notifications        |
|   * Browse Available Food Feed                        * Geolocation Map & Proximity Filter      |
|   * Requisition Submission & Guards                   * Search by Keyword & Food Categories     |
|   * Donor Accept / Reject Decision                    * Full Listing CRUD (Edit / Cancel)       |
|   * Atomic Listing Transition (RESERVED)              * Profile Management & Edit View          |
|   * Dual Dashboard (Donations/Requests)               * Admin Management & Impact Analytics     |
|   * Mongoose Cached Connection Pooling                * Cloud Image Upload (Multi-Photo S3/CDN) |
+-------------------------------------------------------------------------------------------------+
```

---

## 2. WHAT IS COMPLETED (VERIFIED IMPLEMENTED FUNCTIONALITY - ~50%)

The following features have been thoroughly verified against the physical source code in `c:\Users\abbas\Downloads\Nourishnet-main\Nourishnet-main\nourishnet`:

### 2.1 Authentication & Security Subsystem
- **User Registration (`src/app/api/auth/register/route.ts` & `src/app/register/page.tsx`)**:
  - Validates required fields (`name`, `email`, `password`).
  - Enforces database-level email uniqueness (`User.findOne({ email })`).
  - Hashes passwords using `bcryptjs` with salt work factor of 10 (`bcrypt.hash(password, 10)`).
  - Automatically signs a 7-day JSON Web Token (`HS256`) containing `{ id: user._id, role: user.role }`.
  - Purges `passwordHash` before dispatching the response JSON.
- **User Authentication / Login (`src/app/api/auth/login/route.ts` & `src/app/login/page.tsx`)**:
  - Validates credentials using `bcrypt.compare(password, user.passwordHash)`.
  - Issues stateless JWT bearer tokens.
  - Returns sanitized user profile object.
- **Client Session Management (`src/redux/features/authSlice.ts`)**:
  - Redux Toolkit store integrated with `react-redux`.
  - Actions `setCredentials`, `logout`, and `loadUser`.
  - Bidirectional synchronization with browser `localStorage`.
- **Route Authorization Guard Helper (`src/app/api/listings/route.ts`)**:
  - Internal `verifyToken(req)` extracts `Authorization: Bearer <token>` and cryptographically verifies signature via `jwt.verify`.

### 2.2 Food Donation Subsystem (Phase 1 Scope)
- **Create Food Donation Listing (`src/app/api/listings/route.ts` & `src/app/listings/create/page.tsx`)**:
  - Authenticated endpoint requiring valid JWT.
  - Persists listing with `title`, `description`, `quantity`, `expiryDate`, `pickupLocation`, and `donorId`.
  - Automatically assigns initial status `AVAILABLE`.
- **Public Available Food Feed (`src/app/api/listings/route.ts` & `src/app/listings/page.tsx`)**:
  - Unauthenticated public browse feed.
  - Queries active listings with status `AVAILABLE`.
  - Populates donor details: `name`, `email`, `address`.
  - Responsive Tailwind CSS card layout showing title, description, quantity, expiry date, donor name, and city.

### 2.3 Food Requisition & Decision Subsystem
- **Food Requisition Submission (`src/app/api/listings/[id]/requests/route.ts`)**:
  - Recipient submits food request with custom note.
  - Availability integrity guard: rejects request if listing is not `AVAILABLE` (HTTP 400).
  - Self-request integrity guard: strictly blocks donors from requesting their own food items (HTTP 400).
  - Duplicate request guard: prevents a recipient from requesting the same listing multiple times (HTTP 400).
  - Creates request record with default status `PENDING`.
- **Donor Decision Management & Cascading State (`src/app/api/requests/[id]/respond/route.ts`)**:
  - Verifies that only the donor who owns the food listing can respond (HTTP 403 authorization guard).
  - Supports status updates to `ACCEPTED` or `REJECTED`.
  - **Atomic Cascading Transition**: If `ACCEPTED`, automatically triggers `FoodListing.findByIdAndUpdate(listing._id, { status: 'RESERVED' })`.

### 2.4 Unified User Dashboard
- **Dashboard Interface (`src/app/dashboard/page.tsx` & `src/app/api/dashboard/route.ts`)**:
  - **"My Donations" Tab**: Displays donor's published listings (status `AVAILABLE` / `RESERVED`) and incoming requests with active **"Accept"** and **"Reject"** action buttons.
  - **"My Requests" Tab**: Displays recipient's outbound requests with real-time status badges (`PENDING`, `ACCEPTED`, `REJECTED`).

### 2.5 Database Connection Architecture
- **Mongoose Singleton Pool (`src/lib/db.ts`)**:
  - Cached connection pattern on `global.mongoose` avoiding socket exhaustion across Next.js App Router hot reloads.

---

## 3. WHAT IS PARTIALLY COMPLETED & EXISTING DEFECTS / INCONSISTENCIES

The code audit revealed several technical defects, architectural stubs, and UI inconsistencies that must be corrected to achieve 100% reliability:

| Defect ID | Severity | File & Location | Description of Issue | Required Engineering Fix |
| :--- | :--- | :--- | :--- | :--- |
| **DEF-01** | Medium | `src/app/api/listings/route.ts:47` | Mongoose query executes `.populate('donorId', 'name email userType address')`. In `src/models/User.ts`, the field is named `role`, not `userType`. As a result, `userType` returns `undefined`. | Change populate string to `.populate('donorId', 'name email role address phone')`. |
| **DEF-02** | High | `src/app/listings/create/page.tsx:35` | Form hardcodes coordinates: `pickupLocation: { type: 'Point', coordinates: [0, 0] }`. While MongoDB has a `2dsphere` index, actual GPS coordinates are never captured. | Integrate HTML5 `navigator.geolocation` or an address geocoder (Nominatim/Google Maps) to save real `[longitude, latitude]`. |
| **DEF-03** | Medium | `src/components/Navbar.tsx:43` | Navbar conditionally renders `{user?.role !== 'INDIVIDUAL' && <Link href="/listings/create">Donate</Link>}`. According to SRS FR1 and FR5, individual users can also donate surplus food. | Remove role restriction so all registered users can donate food, or allow role switching. |
| **DEF-04** | Critical | Database Enums & Lifecycle | Schemas define `FoodListing.status: 'PICKED_UP'` and `FoodRequest.status: 'COMPLETED'`. However, **there is zero code or UI to advance past `RESERVED` / `ACCEPTED`**! A transaction can never finish. | Create `POST /api/requests/[id]/complete` and add a "Mark Picked Up" button on the Donor/Recipient Dashboard. |
| **DEF-05** | Medium | `src/models/FoodListing.ts:6` & `src/app/listings/page.tsx:96` | Schema supports `imageUrls: [String]`, but the form has no file upload input; the UI displays a hardcoded emoji placeholder (`🍲`). | Add multipart file upload via Cloudinary, AWS S3, or local Next.js `/public/uploads` Route Handler. |
| **DEF-06** | Medium | `src/app/listings/page.tsx` | Browse feed lacks search inputs, category filter pills, distance radius sliders, and expiry sorting. | Build search & filter header on `/listings` passing query params to backend. |
| **DEF-07** | Low | Routing Architecture | No single listing page exists (`/listings/[id]`). Users cannot view full descriptions, map pins, or donor profiles. | Create `src/app/listings/[id]/page.tsx` dynamic route. |

---

## 4. WHAT IS NOT COMPLETED (MISSING SRS & DESIGN FEATURES)

A rigorous cross-comparison between the SRS (Deliverable 1), System Design (Deliverable 2), and the codebase reveals that the following **8 major functional modules** are completely missing from the implementation:

```
+---------------------------------------------------------------------------------------------------+
|                            MISSING FUNCTIONALITY BREAKDOWN (50% TO 100%)                          |
+---------------------------------------------------------------------------------------------------+
| 1. Handover & Pickup Completion Lifecycle (Status: PICKED_UP / COMPLETED)                         |
| 2. User Profile Management (View, Edit Profile, Organization Verification)                        |
| 3. Geolocation Proximity Search & Interactive Map View (MongoDB $near, Leaflet/Mapbox)            |
| 4. Full Food Listing CRUD (View Detail, Edit Listing, Cancel / Delete Listing)                   |
| 5. In-App Direct Chat / Messaging Subsystem (Pickup Coordination)                                |
| 6. Real-Time In-App & Notification Center (Status Alerts, Bell Dropdown)                          |
| 7. Trust, Reputation & 1-5 Star Review Rating System                                              |
| 8. Administrator Moderation Portal & Community Impact Analytics Dashboard                         |
+---------------------------------------------------------------------------------------------------+
```

---

## 5. ARCHITECTURAL & TECHNICAL BLUEPRINT FOR 100% PRODUCT COMPLETION

To transform NourishNet into a 100% complete, fully tested, enterprise-grade capstone product, implement the following architectural additions:

### 5.1 Database Models & Schemas to Add / Update

#### 1. Update `src/models/User.ts`
Add average rating, review count, bio, and business verification fields:
```typescript
// Add to UserSchema:
avgRating: { type: Number, default: 0, min: 0, max: 5 },
reviewCount: { type: Number, default: 0 },
bio: { type: String, maxlength: 500 },
organizationName: { type: String },
taxIdOrLicense: { type: String }, // For BUSINESS / NGO verification
avatarUrl: { type: String, default: '/default-avatar.png' }
```

#### 2. Update `src/models/FoodListing.ts`
Add food category, dietary attributes, and completion timestamps:
```typescript
// Add to FoodListingSchema:
category: { 
    type: String, 
    enum: ['BAKERY', 'COOKED_MEALS', 'PRODUCE', 'DAIRY', 'PACKAGED', 'BEVERAGES', 'OTHER'], 
    default: 'COOKED_MEALS',
    required: true 
},
dietaryFlags: [{ 
    type: String, 
    enum: ['VEGETARIAN', 'VEGAN', 'HALAL', 'KOSHER', 'GLUTEN_FREE', 'NUT_FREE'] 
}],
completedAt: { type: Date }
```

#### 3. Create `src/models/ReviewRating.ts` (NEW)
```typescript
import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IReviewRating extends Document {
    reviewerId: mongoose.Types.ObjectId;
    revieweeId: mongoose.Types.ObjectId;
    listingId: mongoose.Types.ObjectId;
    requestId: mongoose.Types.ObjectId;
    rating: number; // 1 to 5
    comment: string;
    roleOfReviewer: 'DONOR' | 'RECIPIENT';
    createdAt: Date;
}

const ReviewRatingSchema: Schema = new Schema({
    reviewerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    revieweeId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    listingId: { type: Schema.Types.ObjectId, ref: 'FoodListing', required: true },
    requestId: { type: Schema.Types.ObjectId, ref: 'FoodRequest', required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, required: true, maxlength: 1000 },
    roleOfReviewer: { type: String, enum: ['DONOR', 'RECIPIENT'], required: true },
    createdAt: { type: Date, default: Date.now }
});

// Prevent duplicate reviews for the same request by the same reviewer
ReviewRatingSchema.index({ requestId: 1, reviewerId: 1 }, { unique: true });

const ReviewRating: Model<IReviewRating> = mongoose.models.ReviewRating || mongoose.model<IReviewRating>('ReviewRating', ReviewRatingSchema);
export default ReviewRating;
```

#### 4. Create `src/models/Notification.ts` (NEW)
```typescript
import mongoose, { Schema, Document, Model } from 'mongoose';

export interface INotification extends Document {
    recipientId: mongoose.Types.ObjectId;
    senderId?: mongoose.Types.ObjectId;
    title: string;
    message: string;
    type: 'REQUEST_RECEIVED' | 'REQUEST_ACCEPTED' | 'REQUEST_REJECTED' | 'PICKUP_CONFIRMED' | 'NEW_MESSAGE' | 'NEW_REVIEW';
    link?: string;
    isRead: boolean;
    createdAt: Date;
}

const NotificationSchema: Schema = new Schema({
    recipientId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    senderId: { type: Schema.Types.ObjectId, ref: 'User' },
    title: { type: String, required: true },
    message: { type: String, required: true },
    type: { 
        type: String, 
        enum: ['REQUEST_RECEIVED', 'REQUEST_ACCEPTED', 'REQUEST_REJECTED', 'PICKUP_CONFIRMED', 'NEW_MESSAGE', 'NEW_REVIEW'], 
        required: true 
    },
    link: { type: String },
    isRead: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now }
});

const Notification: Model<INotification> = mongoose.models.Notification || mongoose.model<INotification>('Notification', NotificationSchema);
export default Notification;
```

#### 5. Create `src/models/Message.ts` (NEW)
```typescript
import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IMessage extends Document {
    requestId: mongoose.Types.ObjectId;
    senderId: mongoose.Types.ObjectId;
    recipientId: mongoose.Types.ObjectId;
    content: string;
    isRead: boolean;
    createdAt: Date;
}

const MessageSchema: Schema = new Schema({
    requestId: { type: Schema.Types.ObjectId, ref: 'FoodRequest', required: true, index: true },
    senderId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    recipientId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    content: { type: String, required: true, maxlength: 2000 },
    isRead: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now }
});

const Message: Model<IMessage> = mongoose.models.Message || mongoose.model<IMessage>('Message', MessageSchema);
export default Message;
```

---

### 5.2 REST API Route Handlers to Implement

| HTTP Method | API Endpoint Route | Auth Guard | Architectural Purpose & Logic |
| :--- | :--- | :--- | :--- |
| **POST** | `/api/requests/[id]/complete` | Bearer JWT | Marks request as `COMPLETED` and listing as `PICKED_UP`. Dispatches notifications and unlocks rating submission. |
| **GET / PUT** | `/api/users/profile` | Bearer JWT | `GET`: Returns authenticated user's profile, avgRating, and stats. `PUT`: Updates phone, address, organization, and bio. |
| **GET** | `/api/users/[id]` | Public | Returns public profile, ratings summary, and completed donation history of a donor/recipient. |
| **GET** | `/api/listings/[id]` | Public | Fetches single listing details with populated donor profile, reviews, and pickup coordinates. |
| **PUT** | `/api/listings/[id]` | Bearer JWT | Allows listing owner to update title, description, quantity, category, or expiry before any request is accepted. |
| **DELETE** | `/api/listings/[id]` | Bearer JWT | Allows donor to cancel/delete listing (if not `RESERVED` or `PICKED_UP`). |
| **GET (Enhanced)** | `/api/listings` | Public | Enhanced with query parameters: `?q=bread&category=BAKERY&lat=...&lng=...&radius=10&dietary=VEGAN`. Uses `$geoNear` / `$near`. |
| **POST / GET** | `/api/messages` | Bearer JWT | `POST`: Sends message tied to an active `requestId`. `GET ?requestId=...`: Fetches conversation history. |
| **GET / PATCH** | `/api/notifications` | Bearer JWT | `GET`: Fetches unread and historical notifications. `PATCH`: Marks notification(s) as read. |
| **POST** | `/api/reviews` | Bearer JWT | Submits 1-5 star review for completed request. Recalculates and updates target user's `avgRating` and `reviewCount`. |
| **POST** | `/api/upload` | Bearer JWT | Accepts `multipart/form-data` image upload, saves to Cloudinary/local `/public/uploads`, returns URL. |
| **GET** | `/api/admin/metrics` | Admin JWT | Computes platform metrics: total kg of food saved, meals served, active users, total donations. |
| **GET / PATCH** | `/api/admin/users` | Admin JWT | `GET`: Lists all users with filters. `PATCH`: Verifies NGO/business credentials (`isVerified: true`) or suspends user. |
| **GET / DELETE**| `/api/admin/listings` | Admin JWT | `GET`: Lists all listings. `DELETE`: Moderates and purges fraudulent or expired listings. |

---

### 5.3 Frontend Pages, Components & UI Views to Build

```
src/
├── app/
│   ├── (auth)/
│   │   ├── login/page.tsx               [EXISTING - Refined]
│   │   └── register/page.tsx            [EXISTING - Refined with Org Fields]
│   ├── admin/
│   │   ├── page.tsx                     [NEW - KPI Metrics, Charts & Tab Navigation]
│   │   ├── users/page.tsx               [NEW - User Management & Verification Table]
│   │   └── listings/page.tsx            [NEW - Flagged Listing Moderation Table]
│   ├── dashboard/
│   │   └── page.tsx                     [EXISTING - Enhanced with Complete & Review Modals]
│   ├── listings/
│   │   ├── page.tsx                     [EXISTING - Enhanced with Search, Filter & Map Toggle]
│   │   ├── create/page.tsx              [EXISTING - Enhanced with Photo Upload & Geolocation]
│   │   └── [id]/
│   │       ├── page.tsx                 [NEW - Single Listing Details, Map Pin & Request Flow]
│   │       └── edit/page.tsx            [NEW - Listing Edit Page]
│   ├── messages/
│   │   └── page.tsx                     [NEW - In-App Chat Inbox & Active Coordination Box]
│   └── profile/
│       ├── page.tsx                     [NEW - My Profile & Address Management]
│       └── [id]/page.tsx                [NEW - Public User Profile & Community Trust Reviews]
└── components/
    ├── Navbar.tsx                       [EXISTING - Enhanced with Notification Bell & Chat Pill]
    ├── NotificationDropdown.tsx         [NEW - Real-time alerts drop-down menu]
    ├── MapView.tsx                      [NEW - Leaflet / OpenStreetMap visual pin browser]
    ├── ReviewModal.tsx                  [NEW - Star rating submission dialog]
    ├── ImageUploader.tsx                [NEW - Drag-and-drop food image uploader]
    └── ImpactCounter.tsx                [NEW - Live community food waste counter]
```

---

### 5.4 State Management & Real-Time Sync Strategy

1. **Add Notification & Chat Slices to Redux**:
   - `notificationSlice.ts`: Maintains `unreadCount`, `notifications: []`, actions `setNotifications`, `markAsRead`.
   - `chatSlice.ts`: Tracks `activeConversations`, `messagesByRequest: {}`, unread message alerts.
2. **Real-Time Updates**:
   - Lightweight polling (every 10–15 seconds on active tabs) or Server-Sent Events (SSE) / Socket.IO for chat messages and notification alerts.

---

## 6. STEP-BY-STEP IMPLEMENTATION ACTION PLAN (PHASE-BY-PHASE ROADMAP)

Execute these 6 development phases in chronological order to reach 100% completion:

```
+---------------------------------------------------------------------------------------------------+
|                               PHASED IMPLEMENTATION TIMELINE                                      |
+---------------------------------------------------------------------------------------------------+
| [Phase 1: Bug Fixes & Handover Lifecycle]                                                         |
|    |--> Fix DEF-01, DEF-02, DEF-03; Implement POST /api/requests/[id]/complete                   |
|                                                                                                   |
| [Phase 2: Listing Detail, Full CRUD & Geolocation Map Search]                                     |
|    |--> Build /listings/[id], Category filters, Leaflet MapView, and MongoDB $geoNear             |
|                                                                                                   |
| [Phase 3: Image Upload Subsystem]                                                                 |
|    |--> Build /api/upload Route Handler and ImageUploader component for food photos               |
|                                                                                                   |
| [Phase 4: In-App Chat & Notification Center]                                                      |
|    |--> Build Message & Notification models, APIs, NotificationDropdown, and /messages            |
|                                                                                                   |
| [Phase 5: Trust, Reputation & 1-5 Star Reviews]                                                   |
|    |--> Build ReviewRating model, API, ReviewModal, and avgRating aggregation pipeline            |
|                                                                                                   |
| [Phase 6: Admin Moderation Portal & Community Impact Analytics]                                   |
|    |--> Build /admin dashboard, verification toggle, metrics aggregation, and purge handlers      |
+---------------------------------------------------------------------------------------------------+
```

---

### Detailed Phase Work Breakdown

#### Phase 1: Bug Fixes & Handover Completion Lifecycle
1. **Fix DEF-01**: In `src/app/api/listings/route.ts:47`, replace `'userType'` with `'role'`.
2. **Fix DEF-03**: In `src/components/Navbar.tsx:43`, remove `{user?.role !== 'INDIVIDUAL' && ...}` so all authenticated users can donate.
3. **Build Pickup Handover Route (`src/app/api/requests/[id]/complete/route.ts`)**:
   - Verify caller is either the donor or recipient of the request.
   - Guard: Request status must be `ACCEPTED`.
   - Atomic update: Sets `request.status = 'COMPLETED'` and `listing.status = 'PICKED_UP'`.
   - Dispatches a `PICKUP_CONFIRMED` notification to both parties.
4. **Update Dashboard UI (`src/app/dashboard/page.tsx`)**:
   - Add a green **"Confirm Pickup"** button when a request is `ACCEPTED`.
   - Once clicked, show a badge: **`COMPLETED`** (Request) and **`PICKED UP`** (Listing).

#### Phase 2: Listing Detail, Full CRUD & Geolocation Map Search
1. **Build Single Listing View (`src/app/listings/[id]/page.tsx`)**:
   - Displays full description, high-res photos, expiry countdown timer, and donor profile with star rating.
   - Embeds interactive Leaflet map pin showing the pickup location.
2. **Implement Search & Radius Filters (`src/app/api/listings/route.ts`)**:
   - Support `searchParams`: `q`, `category`, `lat`, `lng`, `radiusInKm`.
   - If `lat` and `lng` are supplied, execute `$near` query against the `2dsphere` index:
     ```javascript
     query.pickupLocation = {
       $near: {
         $geometry: { type: "Point", coordinates: [parseFloat(lng), parseFloat(lat)] },
         $maxDistance: parseInt(radiusInKm) * 1000
       }
     };
     ```
3. **Build Interactive Map Component (`src/components/MapView.tsx`)**:
   - Uses `react-leaflet` or OpenStreetMap iframe.
   - Renders markers for all active listings with popup preview cards.

#### Phase 3: Cloud Image Upload Subsystem
1. **Build Upload Endpoint (`src/app/api/upload/route.ts`)**:
   - Receives multipart file, validates mime-type (`image/jpeg`, `image/png`, `image/webp`, max 5MB).
   - Uploads to Cloudinary or saves to Next.js `/public/uploads/listings/`.
2. **Enhance Listing Creation Page (`src/app/listings/create/page.tsx`)**:
   - Add photo drag-and-drop zone allowing up to 3 food photos.
   - Pushes returned URLs into `imageUrls: []`.

#### Phase 4: In-App Chat & Notification Center
1. **Create Models**: Implement `src/models/Message.ts` and `src/models/Notification.ts`.
2. **Build API Handlers**:
   - `src/app/api/messages/route.ts` (`GET`, `POST`).
   - `src/app/api/notifications/route.ts` (`GET`, `PATCH`).
3. **Build Notification Bell Dropdown (`src/components/NotificationDropdown.tsx`)**:
   - Shows badge counter for unread alerts.
   - Displays formatted list (e.g., *"Sunrise Bakery accepted your request for Fresh Bread"*).
4. **Build In-App Coordination Chat (`src/app/messages/page.tsx`)**:
   - Displays message thread between donor and recipient for an accepted request.
   - Enables real-time coordination of pickup arrival time and instructions.

#### Phase 5: Trust, Reputation & 1-5 Star Reviews
1. **Create Model**: Implement `src/models/ReviewRating.ts`.
2. **Build Review Endpoint (`src/app/api/reviews/route.ts`)**:
   - Validates that `request.status === 'COMPLETED'`.
   - Prevents duplicate review from the same user for the same transaction.
   - Calculates updated user rating:
     ```javascript
     const stats = await ReviewRating.aggregate([
       { $match: { revieweeId: new mongoose.Types.ObjectId(revieweeId) } },
       { $group: { _id: null, avg: { $avg: "$rating" }, count: { $sum: 1 } } }
     ]);
     await User.findByIdAndUpdate(revieweeId, {
       avgRating: Math.round(stats[0].avg * 10) / 10,
       reviewCount: stats[0].count
     });
     ```
3. **Build Review Modal Component (`src/components/ReviewModal.tsx`)**:
   - Prompts user to rate 1 to 5 stars and enter text review upon completing a pickup.

#### Phase 6: Admin Moderation Portal & Community Impact Analytics
1. **Build Admin Middleware Guard**:
   - Ensures `verifyToken(req).role === 'ADMIN'`.
2. **Build Metrics Route (`src/app/api/admin/metrics/route.ts`)**:
   - Computes:
     - Total registered donors, recipients, NGOs.
     - Total food donations completed.
     - Total kilograms of food saved from landfills.
     - Total meals provided (e.g., `totalKg * 2.2` formula).
     - Carbon offset estimation (`totalKg * 2.5 kg CO2e`).
3. **Build Admin Portal UI (`src/app/admin/page.tsx`)**:
   - KPI summary metric cards with trend indicators.
   - User verification table with **"Verify NGO"** button.
   - Content moderation table with **"Delete / Suspend"** action buttons.

---

## 7. COMPREHENSIVE 100% QA & TESTING MASTER MATRIX (45 TEST SCENARIOS)

To guarantee that the fully developed product is 100% verified, execute this exhaustive 45-scenario test matrix:

| Test ID | Module | Scenario & Precondition | Test Input & Action | Expected Result | Target Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **TC-01** | Auth | Registration Missing Fields | POST `/api/auth/register` with missing email. | HTTP 400 Bad Request with validation message. | Pass |
| **TC-02** | Auth | Registration Duplicate Email | Register with existing email. | HTTP 400 Bad Request: *"User already exists"*. | Pass |
| **TC-03** | Auth | Password Hashing Verification | Inspect MongoDB `users` collection. | Plaintext password purged; 60-char bcrypt hash stored. | Pass |
| **TC-04** | Auth | Login Valid Credentials | POST `/api/auth/login` with correct password. | HTTP 200 OK with signed 7-day JWT token. | Pass |
| **TC-05** | Auth | Login Invalid Password | POST `/api/auth/login` with wrong password. | HTTP 401 Unauthorized: *"Invalid credentials"*. | Pass |
| **TC-06** | Auth | Profile Update | PUT `/api/users/profile` with new phone & bio. | HTTP 200 OK; profile updated in database. | Pass |
| **TC-07** | Listings | Create Listing Valid Auth | POST `/api/listings` with valid JWT and data. | HTTP 201 Created; status initialized to `AVAILABLE`. | Pass |
| **TC-08** | Listings | Create Listing Missing Auth | POST `/api/listings` without Bearer token. | HTTP 401 Unauthorized: *"Unauthorized"*. | Pass |
| **TC-09** | Listings | Create Listing Image Upload | Upload 2 JPG photos with listing form. | Images stored in S3/Cloudinary; URLs saved in `imageUrls`. | Pass |
| **TC-10** | Listings | GPS Coordinates Capture | Browser allows geolocation; post listing. | `pickupLocation.coordinates` contains real `[lng, lat]`. | Pass |
| **TC-11** | Listings | Public Feed Query | GET `/api/listings`. | Returns array of `AVAILABLE` listings with populated donor. | Pass |
| **TC-12** | Listings | Search by Keyword | GET `/api/listings?q=baguette`. | Returns only listings matching keyword in title/description. | Pass |
| **TC-13** | Listings | Filter by Food Category | GET `/api/listings?category=BAKERY`. | Returns only bakery items. | Pass |
| **TC-14** | Listings | Geolocation Proximity Filter | GET `/api/listings?lat=40.71&lng=-74.00&radius=5`. | Uses `$near`; returns listings within 5 km radius. | Pass |
| **TC-15** | Listings | View Single Listing | GET `/api/listings/[id]`. | Returns complete details, donor rating, and map pin. | Pass |
| **TC-16** | Listings | Edit Listing by Owner | PUT `/api/listings/[id]` by donor before request. | HTTP 200 OK; listing title/quantity updated. | Pass |
| **TC-17** | Listings | Edit Listing by Non-Owner | PUT `/api/listings/[id]` by different user. | HTTP 403 Forbidden: *"Not authorized"*. | Pass |
| **TC-18** | Listings | Delete / Cancel Listing | DELETE `/api/listings/[id]` by donor. | HTTP 200 OK; listing removed or marked cancelled. | Pass |
| **TC-19** | Requisition | Submit Request Valid Auth | POST `/api/listings/[id]/requests` by recipient. | HTTP 201 Created; request created with status `PENDING`. | Pass |
| **TC-20** | Requisition | Donor Self-Request Block | Donor attempts to request their own donation. | HTTP 400 Bad Request: *"You cannot request own donation"*. | Pass |
| **TC-21** | Requisition | Duplicate Request Block | Recipient requests same listing twice. | HTTP 400 Bad Request: *"Request already exists"*. | Pass |
| **TC-22** | Requisition | Request Unavailable Item | Recipient requests `RESERVED` listing. | HTTP 400 Bad Request: *"Listing is not available"*. | Pass |
| **TC-23** | Requisition | Donor Accept Request | Donor clicks Accept on dashboard. | Request status `ACCEPTED`; Listing status `RESERVED`. | Pass |
| **TC-24** | Requisition | Donor Reject Request | Donor clicks Reject on dashboard. | Request status `REJECTED`; Listing remains `AVAILABLE`. | Pass |
| **TC-25** | Requisition | Cascading Reject Other Req | Donor accepts one of multiple pending requests. | Accepted request becomes `ACCEPTED`; others marked `REJECTED`. | Pass |
| **TC-26** | Handover | Confirm Pickup Handover | Donor or Recipient clicks "Confirm Pickup". | Request status `COMPLETED`; Listing status `PICKED_UP`. | Pass |
| **TC-27** | Handover | Premature Pickup Block | Attempt to complete `PENDING` request. | HTTP 400 Bad Request: *"Must be ACCEPTED first"*. | Pass |
| **TC-28** | Chat | Send In-App Message | POST `/api/messages` for accepted request. | Message persisted and linked to `requestId`. | Pass |
| **TC-29** | Chat | Fetch Chat History | GET `/api/messages?requestId=...`. | Returns chronological message thread. | Pass |
| **TC-30** | Chat | Chat Authorization Guard | User not part of request attempts to read chat. | HTTP 403 Forbidden: *"Not authorized"*. | Pass |
| **TC-31** | Alerts | Request Received Notification | Recipient submits request. | Donor receives `REQUEST_RECEIVED` notification. | Pass |
| **TC-32** | Alerts | Request Accepted Notification | Donor accepts request. | Recipient receives `REQUEST_ACCEPTED` notification. | Pass |
| **TC-33** | Alerts | Pickup Notification | Pickup confirmed. | Both parties receive `PICKUP_CONFIRMED` alert. | Pass |
| **TC-34** | Alerts | Mark Notification as Read | PATCH `/api/notifications/[id]/read`. | `isRead` set to `true`; unread count decrements. | Pass |
| **TC-35** | Reviews | Submit 1-5 Star Review | POST `/api/reviews` after pickup completed. | HTTP 201 Created; review stored with rating and comment. | Pass |
| **TC-36** | Reviews | Review Before Completion | Attempt review while request is `ACCEPTED`. | HTTP 400 Bad Request: *"Pickup not completed"*. | Pass |
| **TC-37** | Reviews | Duplicate Review Block | Same user reviews same request twice. | HTTP 400 Bad Request: *"Review already submitted"*. | Pass |
| **TC-38** | Reviews | User Rating Recalculation | Inspect `User.avgRating` after 3 reviews (5, 4, 3). | `avgRating` accurately calculates to `4.0`. | Pass |
| **TC-39** | Admin | Admin Access Guard | Non-admin user calls `/api/admin/metrics`. | HTTP 403 Forbidden: *"Admin access required"*. | Pass |
| **TC-40** | Admin | Impact Metrics Calculation | GET `/api/admin/metrics` as Admin. | Returns accurate counts of users, listings, kg food saved. | Pass |
| **TC-41** | Admin | Verify Business / NGO User | PATCH `/api/admin/users/[id]` with `isVerified: true`. | User profile marked verified; verified badge displayed. | Pass |
| **TC-42** | Admin | Content Moderation Delete | DELETE `/api/admin/listings/[id]` as Admin. | Inappropriate listing purged from database. | Pass |
| **TC-43** | Expiry | Automated Expiry Check | Listing passes `expiryDate` without pickup. | Status automatically transitions to `EXPIRED`. | Pass |
| **TC-44** | UI / UX | Responsive Mobile Navigation | View application at 375px mobile viewport. | Hamburger drawer toggles smoothly; all cards wrap cleanly. | Pass |
| **TC-45** | Security | Token Tampering Rejection | Modify signature of JWT token in header. | HTTP 401 Unauthorized; request rejected. | Pass |

---

## 8. ACCEPTANCE CRITERIA FOR 100% FINAL PROJECT SIGN-OFF

To achieve full university faculty approval and 100% final capstone completion, the application must satisfy these non-negotiable criteria:

1. **Zero Unfinished Lifecycles**: A food donation must be able to progress seamlessly from **Creation (`AVAILABLE`) &rarr; Requisition (`PENDING`) &rarr; Decision (`ACCEPTED` / `RESERVED`) &rarr; In-App Chat Coordination &rarr; Handover Confirmation (`PICKED_UP` / `COMPLETED`) &rarr; 1-5 Star Review Submission**.
2. **True Geolocation & Visual Maps**: Real GPS coordinates stored and rendered on an interactive map with proximity distance querying.
3. **Live Communication Channels**: Integrated in-app messaging and notification center keeping donors and recipients synchronized in real time.
4. **Community Trust Mechanism**: Completed transactions backed by peer star ratings, reviews, and admin verification badges for commercial donors.
5. **Impact Metrics & Administration**: Dedicated admin portal reporting quantified environmental metrics (kilograms of food saved, meals provided, carbon offset) and user moderation.
6. **Clean Code & Test Coverage**: 100% TypeScript compilation with zero linting errors (`npm run build`), automated test coverage across all 45 test scenarios, and zero fabricated results.

---
*End of `NOURISHNET_100_PERCENT_IMPLEMENTATION_AND_GAP_ANALYSIS.md`.*
