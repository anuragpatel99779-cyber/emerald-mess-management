# Emerald Mess — Hostel Mess Management System

A full-stack Hostel & College Mess Management System built with **React 18 + Vite + Tailwind CSS** on the frontend and **Node.js + Express + MongoDB (Mongoose)** on the backend, with **Razorpay (Test Mode)** online billing.

## Key Features

- **2-Meal Daily Schedule**:
  - **Lunch**: `12:30 PM – 2:30 PM`
  - **Dinner**: `7:45 PM – 9:45 PM`
  - Meal plans: `Full Mess (Lunch + Dinner)` (`₹3,600/mo`, `₹110/day` rebate) and `Veg Standard (Lunch + Dinner)` (`₹3,000/mo`, `₹95/day` rebate).
- **Student Portal**:
  - **Action-First Dashboard**: Today's Lunch & Dinner cards with one-tap **"Today Off"** (with confirmation modal, **2-hour advance cutoff** — Lunch by `10:30 AM`, Dinner by `5:45 PM` — instant **50% single-meal rebate**, and **Undo** before cutoff), plus Tomorrow's Menu preview.
  - **Multi-Day Holiday / Leave**: Apply for 2+ consecutive days off with configurable cutoff, overlap detection, live rebate preview, and cancellation.
  - **Weekly Menu & Meal Ratings**: 7-day Lunch/Dinner menu and 1–5 star student feedback.
  - **Monthly Bills & Razorpay Payments**: Live bill estimate, Razorpay Test Mode **"Pay Now"** checkout with HMAC signature verification & raw-body webhook support, payment history, and downloadable HTML/printable receipts.
- **Mess Manager Portal**:
  - Daily headcount overview, holiday request approvals, weekly menu editor, and meal feedback summary.
- **Admin Portal**:
  - **Today's / Tomorrow's Food Count** (`Asia/Kolkata` timezone): Separate Lunch & Dinner preparation counts (`Active − Off`, deduplicated across `Today Off` and approved holidays), clickable off-students list, and 60-second auto-refresh.
  - **Billing & Cash Tracking**: Monthly bill generation, Razorpay & manual Cash payment tracking, mess rule settings, and student directory management.

## Getting Started

### Prerequisites
- Node.js 18+
- MongoDB running locally (default: `mongodb://127.0.0.1:27017/emerald_mess`)

### 1. Configure Environment & Start Backend
```bash
cd mess-management/server
cp .env.example .env   # Add your Razorpay Test Mode keys if testing live checkout
npm install
npm run dev
```
The API runs on `http://localhost:5001`.

### 2. Start Frontend
```bash
cd mess-management/client
npm install
npm run dev
```
The React app runs on `http://localhost:5174` (proxying `/api` to `http://localhost:5001`).

### 3. Run Backend Tests
```bash
npm --prefix mess-management/server test
```

## Demo Accounts (Password: `password123`)

| Role | Email | Password |
| :--- | :--- | :--- |
| **Student** | `student@mess.edu` | `password123` |
| **Mess Manager** | `manager@mess.edu` | `password123` |
| **Admin** | `admin@mess.edu` | `password123` |
