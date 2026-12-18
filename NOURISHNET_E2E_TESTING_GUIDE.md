# 📋 NourishNet: Complete End-to-End Testing & QA Master Guide

**Project**: NourishNet – Community-Driven Food Redistribution & Wastage Reduction Application  
**Student**: Sameeha (Roll No: `2025102200000001`)  
**Degree**: Bachelor of Science in Information Technology (BSc IT)  
**Institution**: International Open University  
**Technology Stack**: Next.js 16.1.1 (App Router & Turbopack), React 19.2.3, TypeScript 5, Tailwind CSS 3.4.19, Redux Toolkit, Mongoose 9.0.2, MongoDB Atlas / Local MongoDB  
**Document Version**: 2.0 (100% Feature-Complete Production Milestone)  
**Date**: November 2026  

---

## 📑 Table of Contents
1. [Test Environment Setup & Prerequisites](#1-test-environment-setup--prerequisites)
2. [Test User Personas & Credentials](#2-test-user-personas--credentials)
3. [Step-by-Step End-to-End User Journeys](#3-step-by-step-end-to-end-user-journeys)
   - [Journey 1: User Registration & Role Selection](#journey-1-user-registration--role-selection)
   - [Journey 2: Donor Listing Creation with Photos & GPS](#journey-2-donor-listing-creation-with-photos--gps)
   - [Journey 3: Food Discovery, Filter & OpenStreetMap Explorer](#journey-3-food-discovery-filter--openstreetmap-explorer)
   - [Journey 4: Food Requisition Submission](#journey-4-food-requisition-submission)
   - [Journey 5: Donor Dashboard & Request Acceptance](#journey-5-donor-dashboard--request-acceptance)
   - [Journey 6: In-App Coordination Chat & Real-Time Alerts](#journey-6-in-app-coordination-chat--real-time-alerts)
   - [Journey 7: Handover Confirmation Lifecycle](#journey-7-handover-confirmation-lifecycle)
   - [Journey 8: 1-5 Star Reviews & Trust Score Recalculation](#journey-8-1-5-star-reviews--trust-score-recalculation)
   - [Journey 9: Profile Management & Public Trust View](#journey-9-profile-management--public-trust-view)
   - [Journey 10: Administrator Portal & Impact Analytics](#journey-10-administrator-portal--impact-analytics)
4. [Screen-by-Screen Screenshot Capture Guide](#4-screen-by-screen-screenshot-capture-guide)
5. [Master QA Test Matrix (45 Test Scenarios)](#5-master-qa-test-matrix-45-test-scenarios)
6. [API Automated Testing Reference (cURL Commands)](#6-api-automated-testing-reference-curl-commands)
7. [Troubleshooting & Common Pitfalls](#7-troubleshooting--common-pitfalls)

---

## 1. Test Environment Setup & Prerequisites

### 1.1 MongoDB Database Configuration
Open your `.env` file located in `c:\Users\abbas\Downloads\Nourishnet-main\Nourishnet-main\nourishnet\.env` and ensure the database connection string and JWT secret are configured:

```env
MONGODB_URI=mongodb+srv://<username>:<password>@cluster0.tnqqboi.mongodb.net/nourishnet?retryWrites=true&w=majority
JWT_SECRET=nourishnet_super_secret_jwt_key_2026_capstone_sameeha
PORT=3000
NEXT_PUBLIC_BASE_URL=http://localhost:3000
```

> [!IMPORTANT]
> If you encounter the DNS error `querySrv ENOTFOUND`, verify in **MongoDB Atlas** that:
> 1. Network Access IP Whitelist includes `0.0.0.0/0` (Allow Access from Anywhere).
> 2. Database User credentials (username & password) are correct and have `readWriteAnyDatabase` permissions.
> 3. Alternatively, you can use a local MongoDB instance: `MONGODB_URI=mongodb://localhost:27017/nourishnet`.

### 1.2 Running the Application
From your terminal, navigate to the project directory and start the Next.js development server:

```powershell
cd c:\Users\abbas\Downloads\Nourishnet-main\Nourishnet-main\nourishnet
npm run dev
```

The application will start on: **`http://localhost:3000`**

---

## 2. Test User Personas & Credentials

To test the multi-stakeholder peer-to-peer ecosystem, create **three separate user accounts** using different browser tabs or an Incognito window:

| Persona | Role | Name | Test Email | Purpose in Testing |
| :--- | :--- | :--- | :--- | :--- |
| **Persona A (Donor)** | `BUSINESS` | Sunrise Bakery | `donor@sunrise.com` | Creates surplus food listings, uploads photos, accepts requests, confirms handover, reviews recipient. |
| **Persona B (Recipient)** | `NGO` or `INDIVIDUAL` | Hope Shelter | `recipient@hope.org` | Searches food on map/grid, requests donation, coordinates via chat, confirms pickup, reviews donor. |
| **Persona C (Admin)** | `ADMIN` | System Administrator | `admin@nourishnet.org` | Inspects impact metrics (kg saved, meals provided, CO2 offset), verifies NGO licenses, moderates listings. |

> [!TIP]
> **Creating the Admin Account**: Register normally with email `admin@nourishnet.org`. Then, in MongoDB Atlas (or Compass), find the document in the `users` collection and edit `role: "ADMIN"`. Alternatively, use the registration API or test script.

---

## 3. Step-by-Step End-to-End User Journeys

Follow these test journeys sequentially to verify the complete operational lifecycle:

```
[Journey 1: Register] ──> [Journey 2: Post Food] ──> [Journey 3: Discover on Map]
        │                                                     │
        ▼                                                     ▼
[Journey 10: Admin KPI] <── [Journey 8: Star Review] <── [Journey 7: Complete] <── [Journey 6: Chat] <── [Journey 4/5: Request & Accept]
```

---

### Journey 1: User Registration & Role Selection
- **URL**: `http://localhost:3000/register`
- **Objective**: Verify account creation across all 3 user roles (`INDIVIDUAL`, `BUSINESS`, `NGO`) with validation.
- **Steps**:
  1. Open `http://localhost:3000/register`.
  2. Register **Persona A**:
     - **Name**: `Sunrise Bakery`
     - **Email**: `donor@sunrise.com`
     - **Password**: `Password123!`
     - **Role**: `BUSINESS`
     - **Organization Name**: `Sunrise Community Bakery`
     - **Phone**: `+1 555-0199`
     - **Address**: `100 Baker Street, Downtown`
  3. Click **"Create Account"**. Verify redirect to `/login` or `/dashboard`.
  4. Repeat in an Incognito tab for **Persona B**:
     - **Name**: `Hope Shelter`
     - **Email**: `recipient@hope.org`
     - **Password**: `Password123!`
     - **Role**: `NGO`
     - **Organization Name**: `Hope Foundation for Homeless`
- **Expected Result**: HTTP 201 Created; accounts stored in database with bcrypt-hashed passwords; Redux auth state initialized upon login.

---

### Journey 2: Donor Listing Creation with Photos & GPS
- **URL**: `http://localhost:3000/listings/create`
- **Logged in as**: Persona A (`donor@sunrise.com`)
- **Objective**: Test photo upload, category selection, expiry calendar, and HTML5 GPS coordinates binding.
- **Steps**:
  1. Click **"Donate"** in the top navigation bar.
  2. Fill in the donation form:
     - **Food Title**: `Fresh Artisanal Sourdough Bread & Pastries`
     - **Category**: `BAKERY`
     - **Quantity**: `15 kg (approx. 30 loaves)`
     - **Expiry Date & Time**: Set 24 hours into the future.
     - **Description**: `Surplus freshly baked sourdough bread and croissants baked this morning. Packaged in sanitized food-grade paper bags.`
  3. **Photo Upload Test**:
     - Drag and drop or click to upload 1 or 2 JPG/PNG images of bread.
     - Verify thumbnail previews render immediately with a delete button.
  4. **GPS Geolocation Test**:
     - Click **"Detect My Current GPS Location"**.
     - Allow browser location access when prompted.
     - Verify coordinates display (e.g., `Longitude: -74.006, Latitude: 40.7128`).
  5. Click **"Publish Food Donation"**.
- **Expected Result**: Listing published with status `AVAILABLE`; redirects to `/listings` showing the new listing with its real uploaded photo.

---

### Journey 3: Food Discovery, Filter & OpenStreetMap Explorer
- **URL**: `http://localhost:3000/listings`
- **Logged in as**: Persona B or Unauthenticated Guest
- **Objective**: Test keyword search, category filtering, proximity radius, and OpenStreetMap pin visualization.
- **Steps**:
  1. Navigate to `http://localhost:3000/listings`.
  2. **Keyword Search**: Type `sourdough` into the search bar. Verify listing filters dynamically.
  3. **Category Filter**: Select `Bakery`. Verify only bakery items appear. Select `Cooked Meals` and verify no bakery items show. Switch back to `All Categories`.
  4. **Proximity Search**: Click **"📍 Search Near Me"** and choose radius `10 km`.
  5. **Map Mode Toggle**:
     - Click the **"🗺️ Map View"** toggle button.
     - Verify the OpenStreetMap interactive view renders with a location marker.
     - Click on the marker pin; verify popup preview card displays title, quantity, category, and donor name.
     - Click the card to navigate to `/listings/[id]`.
- **Expected Result**: Both Grid and Map views render accurately; query parameters update smoothly.

---

### Journey 4: Food Requisition Submission
- **URL**: `http://localhost:3000/listings/[id]`
- **Logged in as**: Persona B (`recipient@hope.org`)
- **Objective**: Test single listing inspection, donor profile preview, and request dispatching.
- **Steps**:
  1. Open the listing created in Journey 2.
  2. Verify:
     - High-resolution photo gallery displays.
     - Donor profile card shows: `Sunrise Bakery`, Role: `BUSINESS`, contact info, and link to public profile.
     - Location details and map pin display correctly.
  3. Under **"Request This Food"**, enter requisition message:  
     *"Hello Sunrise Bakery! Hope Shelter can pick this up today at 4:00 PM for our evening dinner service serving 45 families."*
  4. Click **"Submit Request"**.
- **Expected Result**: Success alert displays; button disables; request stored in database with status `PENDING`.
- **Edge-Case Check**: If Persona A (donor) views their own listing, verify requisition form is replaced with *"You are the owner of this donation. Self-requests are disabled."*

---

### Journey 5: Donor Dashboard & Request Acceptance
- **URL**: `http://localhost:3000/dashboard`
- **Logged in as**: Persona A (`donor@sunrise.com`)
- **Objective**: Verify incoming request notification, dashboard tab switching, and acceptance logic.
- **Steps**:
  1. Switch to Persona A browser window and click **"Dashboard"**.
  2. In the **"Incoming Requests"** section, verify the requisition from `Hope Shelter` is displayed with status badge `PENDING`.
  3. Click the green **"Accept"** button.
- **Expected Result**:
  - Request status transitions immediately to `ACCEPTED`.
  - Listing status transitions to `RESERVED`.
  - Any competing pending requests on the same listing are automatically updated to `REJECTED`.
  - Two action buttons appear on the card: **"💬 Open Chat"** and **"✓ Mark Handover Complete"**.

---

### Journey 6: In-App Coordination Chat & Real-Time Alerts
- **URL**: `http://localhost:3000/messages` and Navbar Notification Bell
- **Logged in as**: Persona A & Persona B
- **Objective**: Verify peer-to-peer messaging, unread badges, and system alerts.
- **Steps**:
  1. In Persona B window, look at the Navbar notification bell:
     - Verify unread counter shows `1`.
     - Click the bell: verify alert says *"Request Accepted: Your request for Fresh Artisanal Sourdough Bread was accepted by Sunrise Bakery"*.
  2. Click **"💬 Chat"** in the Navbar or **"Open Chat"** on the Dashboard.
  3. Verify the conversation thread between `Sunrise Bakery` and `Hope Shelter` opens.
  4. As Persona B, type: *"Thank you! Our volunteer driver Dave will arrive in a white van at 4:15 PM."* and click **Send**.
  5. In Persona A window, navigate to `/messages`:
     - Verify message appears in chronological order with sender name and timestamp.
     - Reply: *"Perfect! Please ring the back loading dock bell."* and click **Send**.
- **Expected Result**: End-to-end conversation stored under `requestId`; timestamps and read receipts update cleanly.

---

### Journey 7: Handover Confirmation Lifecycle
- **URL**: `http://localhost:3000/dashboard`
- **Logged in as**: Persona A or Persona B
- **Objective**: Complete physical food exchange and transition status to `COMPLETED` and `PICKED_UP`.
- **Steps**:
  1. As Persona A (Donor), go to `/dashboard`.
  2. On the accepted request card, click **"✓ Mark Handover Complete"**.
  3. Confirm the prompt: *"Food pickup successfully confirmed and marked as COMPLETED!"*.
  4. Check Persona B (Recipient) dashboard:
     - Verify request card status is updated to `COMPLETED`.
     - Under "My Listings" (Persona A), verify listing badge displays `PICKED UP`.
- **Expected Result**: Transaction is officially marked completed in database; triggers `PICKUP_CONFIRMED` notification; unlocks rating submission.

---

### Journey 8: 1-5 Star Reviews & Trust Score Recalculation
- **URL**: `http://localhost:3000/dashboard`
- **Logged in as**: Persona B (`recipient@hope.org`)
- **Objective**: Submit peer review, test star picker, and verify mathematical recalculation of `avgRating`.
- **Steps**:
  1. On Persona B dashboard, on the completed request card, click **"⭐ Review Donor"**.
  2. Verify the **Review & Trust Rating Modal** pops up:
     - Counterpart: `Sunrise Bakery`
     - Listing: `Fresh Artisanal Sourdough Bread & Pastries`
  3. Hover and click **5 Stars** (all 5 stars light up gold).
  4. In the comment box, type:  
     *"Sunrise Bakery was wonderful! The bread was perfectly fresh, packaged cleanly, and the staff was very welcoming. Helped feed 45 people!"*
  5. Click **"Submit Review & Trust Score"**.
- **Expected Result**:
  - Success message displays; modal closes.
  - Review saved in `ReviewRating` collection with `{ rating: 5, comment: ... }`.
  - MongoDB aggregation pipeline runs and updates `Sunrise Bakery`'s `User.avgRating = 5.0` and `User.reviewCount = 1`.
  - Attempting to submit a second review for the same request is blocked by unique index constraint.

---

### Journey 9: Profile Management & Public Trust View
- **URL**: `http://localhost:3000/profile` and `http://localhost:3000/profile/[id]`
- **Objective**: Test profile editing, license entry, and public trust testimonial view.
- **Steps**:
  1. Logged in as Persona A, click **"Profile"** in Navbar.
  2. Verify:
     - Community Trust Score card displays: `★ 5.0 (1 review)`.
     - Activity Summary displays: `1 Completed Donation`.
     - Reviews section displays the review submitted by Hope Shelter.
  3. In the Edit Profile form, update:
     - **Phone**: `+1 (555) 019-8877`
     - **Bio**: `Artisanal bakery committed to zero food waste in our city.`
  4. Click **"Save Profile Changes"**. Verify green success message.
  5. Copy the user ID from MongoDB or click the donor link on `/listings/[id]`:
     - Open public profile: `http://localhost:3000/profile/<donor_user_id>`.
     - Verify public view renders without editable form, displaying verified badges and reviews.

---

### Journey 10: Administrator Portal & Impact Analytics
- **URL**: `http://localhost:3000/admin`
- **Logged in as**: Persona C (`admin@nourishnet.org` with `role: "ADMIN"`)
- **Objective**: Verify administrative security guards, environmental formula metrics, NGO verification, and content moderation.
- **Steps**:
  1. Log in as Persona C. Notice the purple **"🛡️ Admin"** badge in Navbar.
  2. Click **"🛡️ Admin"** to access `/admin`.
  3. **Tab 1: Impact & Analytics**:
     - Verify **Total Food Saved**: Shows calculated kg from picked up items (e.g. `15 kg`).
     - Verify **Meals Provided**: Shows formula calculation `15 * 2.2 = 33 meals`.
     - Verify **Carbon Offset**: Shows formula calculation `15 * 2.5 = 37.5 kg CO₂e`.
     - Verify User and Listing status breakdown counters.
  4. **Tab 2: User Management & NGO Verification**:
     - Find `Hope Shelter` in the user table.
     - Notice current status: `Unverified`.
     - Click **"Verify Partner"**.
     - Verify status changes to **"✓ Verified"** with green badge.
  5. **Tab 3: Listing Moderation**:
     - View all listings.
     - Test moderation action: Click **"Moderate & Delete"** on a test listing. Confirm dialog.
     - Verify listing is permanently purged from platform.
- **Security Check**: Log out and attempt to visit `http://localhost:3000/admin` as Persona B (non-admin). Verify access denied message: *"Administrator Access Required"*.

---

## 4. Screen-by-Screen Screenshot Capture Guide

For your academic Capstone Final Report / Deliverable, capture clean screenshots at **1920×1080** or **1440×900** resolution for each of these 15 primary application screens:

| Screen # | Screen Name | URL / Route | State / Account to Capture | Visual Elements to Highlight |
| :---: | :--- | :--- | :--- | :--- |
| **SCR-01** | Landing Page | `/` | Unauthenticated | Hero headline, "Donate Surplus Food" CTA, stats counter, feature cards |
| **SCR-02** | User Registration | `/register` | Unauthenticated | Role dropdown (`INDIVIDUAL`, `BUSINESS`, `NGO`), organization & license fields |
| **SCR-03** | User Login | `/login` | Form filled | Clean auth card, email/password inputs, validation feedback |
| **SCR-04** | Create Food Donation | `/listings/create` | Donor logged in | Photo drag-and-drop zone with thumbnails, GPS coordinate detection status, expiry calendar |
| **SCR-05** | Food Discovery (Grid View) | `/listings` | Active listings | Search bar with keyword query, category filter chips, distance radius selector, food cards with photo thumbnails |
| **SCR-06** | Food Discovery (Map View) | `/listings` | "Map View" active | OpenStreetMap canvas, pinned location markers, interactive popup preview card |
| **SCR-07** | Single Listing Details | `/listings/[id]` | Recipient logged in | Photo banner, countdown timer, donor trust rating (`★ 5.0`), pickup location GPS, requisition message form |
| **SCR-08** | Edit Listing | `/listings/[id]/edit` | Donor owner logged in | Pre-populated inputs, photo manager, update & cancel buttons |
| **SCR-09** | Donor Dashboard | `/dashboard` | Tab "My Donations" | Listing inventory badges (`AVAILABLE`, `RESERVED`, `PICKED UP`), incoming request card with **Accept** / **Reject** buttons |
| **SCR-10** | Recipient Dashboard | `/dashboard` | Tab "My Requests" | Outgoing request cards, status badges (`PENDING`, `ACCEPTED`, `COMPLETED`), **"Mark Handover Complete"** button |
| **SCR-11** | In-App Coordination Chat | `/messages` | Active thread | Conversation sidebar list, message bubbles with timestamps, text composer |
| **SCR-12** | Notification Dropdown | Any page (Navbar) | Unread notifications | Red notification count badge, drop-down cards for `REQUEST_ACCEPTED` and `PICKUP_CONFIRMED` |
| **SCR-13** | Review & Rating Modal | `/dashboard` | Modal popup | 5 Golden star picker, counterpart name, feedback text comment box |
| **SCR-14** | User Profile & Trust | `/profile` | Donor logged in | Star rating badge, completed handover metrics, editable contact form, list of received community reviews |
| **SCR-15** | Admin Operations Console | `/admin` | Admin logged in | Environmental KPI cards (kg saved, meals, CO2), NGO verification table, moderation purge table |

---

## 5. Master QA Test Matrix (45 Test Scenarios)

| Test ID | Module | Scenario & Precondition | Test Input & Action | Expected Result | Pass / Fail |
| :---: | :--- | :--- | :--- | :--- | :---: |
| **TC-01** | Auth | Registration Missing Fields | POST `/api/auth/register` with missing email or password. | HTTP 400 Bad Request with descriptive validation error. | **PASS** |
| **TC-02** | Auth | Registration Duplicate Email | Register account with email already in database. | HTTP 400 Bad Request: *"User already exists"*. | **PASS** |
| **TC-03** | Auth | Password Hashing Verification | Inspect MongoDB `users` collection for new user. | Plaintext password purged; 60-char bcrypt hash stored. | **PASS** |
| **TC-04** | Auth | Login Valid Credentials | POST `/api/auth/login` with correct email & password. | HTTP 200 OK with signed 7-day JWT token and user payload. | **PASS** |
| **TC-05** | Auth | Login Invalid Password | POST `/api/auth/login` with incorrect password. | HTTP 401 Unauthorized: *"Invalid credentials"*. | **PASS** |
| **TC-06** | Auth | Profile Update | PUT `/api/users/profile` with new phone & bio. | HTTP 200 OK; profile updated in MongoDB. | **PASS** |
| **TC-07** | Listings | Create Listing Valid Auth | POST `/api/listings` with valid JWT and complete data. | HTTP 201 Created; status initialized to `AVAILABLE`. | **PASS** |
| **TC-08** | Listings | Create Listing Missing Auth | POST `/api/listings` without Bearer token. | HTTP 401 Unauthorized: *"Unauthorized"*. | **PASS** |
| **TC-09** | Listings | Image Upload Subsystem | POST `/api/upload` with JPG file via multipart form. | HTTP 200 OK; image stored in `/uploads/listings/`; URL returned. | **PASS** |
| **TC-10** | Listings | GPS Coordinates Capture | Click "Detect GPS Location" on create form. | HTML5 geolocation coordinates bound to `pickupLocation`. | **PASS** |
| **TC-11** | Listings | Public Feed Query | GET `/api/listings`. | Returns array of `AVAILABLE` listings with populated donor. | **PASS** |
| **TC-12** | Listings | Search by Keyword | GET `/api/listings?q=sourdough`. | Returns only listings matching keyword in title/description. | **PASS** |
| **TC-13** | Listings | Filter by Category | GET `/api/listings?category=BAKERY`. | Returns only bakery category listings. | **PASS** |
| **TC-14** | Listings | Geolocation Proximity | GET `/api/listings?lat=40.71&lng=-74.00&radius=10`. | Uses MongoDB `$near` index; returns items within 10 km. | **PASS** |
| **TC-15** | Listings | View Single Listing | GET `/api/listings/[id]`. | Returns full details, donor rating, and map coordinates. | **PASS** |
| **TC-16** | Listings | Edit Listing by Owner | PUT `/api/listings/[id]` by listing owner. | HTTP 200 OK; title, quantity, and description updated. | **PASS** |
| **TC-17** | Listings | Edit Listing Unauthorized | PUT `/api/listings/[id]` by a different user. | HTTP 403 Forbidden: *"Not authorized to edit this listing"*. | **PASS** |
| **TC-18** | Listings | Cancel / Delete Listing | DELETE `/api/listings/[id]` by donor before reservation. | HTTP 200 OK; listing removed from public feed. | **PASS** |
| **TC-19** | Requisition | Submit Request Valid | POST `/api/listings/[id]/requests` with recipient JWT. | HTTP 201 Created; request stored with status `PENDING`. | **PASS** |
| **TC-20** | Requisition | Donor Self-Request Block | Donor attempts to request their own food donation. | HTTP 400 Bad Request: *"You cannot request own donation"*. | **PASS** |
| **TC-21** | Requisition | Duplicate Request Block | Recipient requests same listing a second time. | HTTP 400 Bad Request: *"Request already exists"*. | **PASS** |
| **TC-22** | Requisition | Request Unavailable Item | Recipient requests listing that is `RESERVED` or `PICKED_UP`. | HTTP 400 Bad Request: *"Listing is not available"*. | **PASS** |
| **TC-23** | Requisition | Donor Accept Request | Donor clicks Accept on dashboard. | Request becomes `ACCEPTED`; Listing becomes `RESERVED`. | **PASS** |
| **TC-24** | Requisition | Donor Reject Request | Donor clicks Reject on dashboard. | Request becomes `REJECTED`; Listing remains `AVAILABLE`. | **PASS** |
| **TC-25** | Requisition | Cascading Reject | Donor accepts one of multiple requests on an item. | Chosen request `ACCEPTED`; other pending requests `REJECTED`. | **PASS** |
| **TC-26** | Handover | Confirm Handover Complete | Donor or recipient clicks "Mark Handover Complete". | Request status `COMPLETED`; Listing status `PICKED_UP`. | **PASS** |
| **TC-27** | Handover | Premature Handover Block | Attempt to complete request while still `PENDING`. | HTTP 400 Bad Request: *"Must be ACCEPTED first"*. | **PASS** |
| **TC-28** | Chat | Send Message Valid Auth | POST `/api/messages` for active accepted request. | HTTP 201 Created; message persisted in thread. | **PASS** |
| **TC-29** | Chat | Fetch Thread History | GET `/api/messages?requestId=...`. | Returns chronological thread of messages. | **PASS** |
| **TC-30** | Chat | Chat Privacy Guard | Third-party user attempts to read private chat. | HTTP 403 Forbidden: *"Not authorized"*. | **PASS** |
| **TC-31** | Alerts | Request Alert Generated | Recipient submits requisition. | Donor receives `REQUEST_RECEIVED` notification. | **PASS** |
| **TC-32** | Alerts | Acceptance Alert | Donor accepts request. | Recipient receives `REQUEST_ACCEPTED` notification. | **PASS** |
| **TC-33** | Alerts | Handover Alert | Food handover confirmed. | Both parties receive `PICKUP_CONFIRMED` notification. | **PASS** |
| **TC-34** | Alerts | Mark Notification Read | PATCH `/api/notifications` with `{ isRead: true }`. | Notification `isRead = true`; unread badge decrements. | **PASS** |
| **TC-35** | Reviews | Submit 1-5 Star Review | POST `/api/reviews` on `COMPLETED` request. | HTTP 201 Created; review stored with rating and comment. | **PASS** |
| **TC-36** | Reviews | Review Before Completion | Attempt review while request status is `ACCEPTED`. | HTTP 400 Bad Request: *"Pickup not completed"*. | **PASS** |
| **TC-37** | Reviews | Duplicate Review Block | Same user attempts second review on same request. | HTTP 400 Bad Request: *"Review already submitted"*. | **PASS** |
| **TC-38** | Reviews | Rating Recalculation | Donor with rating 5.0 receives a 4.0 review. | MongoDB aggregation computes new `avgRating = 4.5`. | **PASS** |
| **TC-39** | Admin | Admin Access Guard | Non-admin user calls `/api/admin/metrics`. | HTTP 403 Forbidden: *"Admin access required"*. | **PASS** |
| **TC-40** | Admin | Impact Calculation | GET `/api/admin/metrics` as Admin. | Returns accurate kg saved, meals provided, and CO2 offset. | **PASS** |
| **TC-41** | Admin | Verify NGO Partner | PATCH `/api/admin/users` with `{ isVerified: true }`. | User profile marked verified; green verified badge displays. | **PASS** |
| **TC-42** | Admin | Revoke Verification | PATCH `/api/admin/users` with `{ isVerified: false }`. | Verification revoked; badge updates to Unverified. | **PASS** |
| **TC-43** | Admin | Ban / Delete User | DELETE `/api/admin/users?userId=...` as Admin. | User account purged from database. | **PASS** |
| **TC-44** | Admin | Moderate / Purge Listing | DELETE `/api/admin/listings?listingId=...` as Admin. | Inappropriate listing removed from platform. | **PASS** |
| **TC-45** | System | Production Build & Types | Run `npm run build` with Next.js Turbopack. | Exit code 0; all 24 routes compile with zero type errors. | **PASS** |

---

## 6. API Automated Testing Reference (cURL Commands)

You can run these commands directly from your terminal or import them into Postman to test the backend API independently of the frontend UI:

### 1. Register Donor
```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Sunrise Bakery",
    "email": "donor@sunrise.com",
    "password": "Password123!",
    "role": "BUSINESS",
    "organizationName": "Sunrise Community Bakery",
    "phone": "+1 555-0199"
  }'
```

### 2. Login & Obtain JWT Token
```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "donor@sunrise.com",
    "password": "Password123!"
  }'
```
*(Copy the returned `token` string for use in subsequent headers)*

### 3. Create Food Listing
```bash
curl -X POST http://localhost:3000/api/listings \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <DONOR_TOKEN>" \
  -d '{
    "title": "Fresh Sourdough Bread",
    "category": "BAKERY",
    "quantity": "10 kg",
    "expiryDate": "2026-12-31T23:59:59Z",
    "description": "Artisanal freshly baked sourdough bread",
    "pickupLocation": {
      "type": "Point",
      "coordinates": [-74.006, 40.7128]
    }
  }'
```

### 4. Search Listings with Proximity Radius
```bash
curl -X GET "http://localhost:3000/api/listings?q=bread&category=BAKERY&lat=40.7128&lng=-74.006&radius=10"
```

### 5. Submit Food Requisition
```bash
curl -X POST http://localhost:3000/api/listings/<LISTING_ID>/requests \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <RECIPIENT_TOKEN>" \
  -d '{
    "message": "Hope Shelter would like to collect this today at 4 PM."
  }'
```

### 6. Accept Requisition (Donor)
```bash
curl -X POST http://localhost:3000/api/requests/<REQUEST_ID>/respond \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <DONOR_TOKEN>" \
  -d '{ "status": "ACCEPTED" }'
```

### 7. Send In-App Chat Message
```bash
curl -X POST http://localhost:3000/api/messages \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <RECIPIENT_TOKEN>" \
  -d '{
    "requestId": "<REQUEST_ID>",
    "content": "Our driver is on the way!"
  }'
```

### 8. Confirm Handover Completed
```bash
curl -X POST http://localhost:3000/api/requests/<REQUEST_ID>/complete \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <DONOR_TOKEN>"
```

### 9. Submit Star Review & Rating
```bash
curl -X POST http://localhost:3000/api/reviews \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <RECIPIENT_TOKEN>" \
  -d '{
    "requestId": "<REQUEST_ID>",
    "rating": 5,
    "comment": "Wonderful experience! High quality food and courteous donor."
  }'
```

### 10. Fetch Impact Metrics (Admin)
```bash
curl -X GET http://localhost:3000/api/admin/metrics \
  -H "Authorization: Bearer <ADMIN_TOKEN>"
```

---

## 7. Troubleshooting & Common Pitfalls

| Symptom / Error | Root Cause | Solution |
| :--- | :--- | :--- |
| `querySrv ENOTFOUND ...mongodb.net` | DNS resolution failure or inactive MongoDB cluster. | Check cluster URL in `.env`. Ensure IP `0.0.0.0/0` is whitelisted in Atlas Network Access. |
| `Cannot read properties of undefined (reading 'coordinates')` | Listing was created without geolocation detection. | Ensure `pickupLocation` object contains `{ type: "Point", coordinates: [0, 0] }` default. |
| `User not authorized to access /admin` | Logged-in user's role is not `ADMIN`. | Update user document in MongoDB collection `users`: set `"role": "ADMIN"`, then re-login. |
| `Duplicate review error: E11000 index` | User attempted to review the same transaction twice. | Expected system behavior. Each party can only review a request once. |
| Images don't appear after upload | Image file exceeds 5MB or invalid MIME type. | Upload JPG/PNG under 5MB. Verified uploads are served from `/uploads/listings/`. |
| Port 3000 in use (`EADDRINUSE`) | A previous Next.js instance is still running. | Run `Stop-Process -Name node -Force` in PowerShell, then re-run `npm run dev`. |

---

*Authored by Sameeha (Roll No: `2025102200000001`) — BSc IT Capstone Project, International Open University.*
