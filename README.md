# Fullstack Assignment - Mini E-commerce Dashboard + Checkout System

This project implements a complete full-stack assignment with:
- React + TypeScript frontend
- Node.js + Express backend
- MongoDB database (via Mongoose)
- JWT authentication
- Mock payment integration
- Deployment-ready Docker setup

## Features Implemented

### Frontend (React + TypeScript)
- Product listing from API
- Search by name/description
- Category filter
- Pagination controls
- Cart management (add/remove/update quantity)
- Checkout form with validation
- Login/Register UI with JWT token handling
- Mock payment method selector
- Lazy loading with `React.lazy` + `Suspense`
- Memoization with `useMemo` and `React.memo`

### Backend (Node.js / Express)
- `GET /products` (search + category + pagination)
- `POST /cart` (add/update/remove cart items)
- `POST /auth/register` (JWT signup)
- `POST /auth/login` (JWT signin)
- `POST /payment/mock` (protected mock payment endpoint)
- `POST /checkout` (JWT-protected checkout + mock payment)

### Database
- MongoDB with Mongoose models:
  - `Product`
  - `Cart`
  - `Order`
  - `User`

## Project Structure

```txt
ecom-dashboard/
  frontend/   # React + TypeScript app
  backend/    # Express + TypeScript API
```

## Setup Instructions

### Prerequisites
- Node.js (18+ recommended)
- npm
- MongoDB running locally (or cloud MongoDB URI)

### 1) Backend Setup

```bash
cd backend
# Windows PowerShell:
copy .env.example .env
# macOS/Linux:
# cp .env.example .env
npm install
npm run dev
```

Backend runs on: `http://localhost:4000`

### 2) Frontend Setup

```bash
cd frontend
copy .env.example .env
npm install
npm run dev
```

Frontend runs on: `http://localhost:5173`

## Docker Deployment (Ready-to-Run)

From project root:

```bash
docker compose up --build
```

Services:
- Frontend: `http://localhost:8080`
- Backend: `http://localhost:4000`
- MongoDB: `localhost:27017`

## API Endpoints

### `GET /products`
Query params:
- `page` (number)
- `limit` (number)
- `search` (string)
- `category` (string)

### `POST /cart`
Request body:
```json
{
  "sessionId": "guest-session",
  "productId": "PRODUCT_ID",
  "quantity": 2,
  "action": "add"
}
```
`action` supports: `add`, `update`, `remove`

### `POST /checkout`
Requires header:
`Authorization: Bearer <JWT_TOKEN>`

Request body:
```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "address": "221B Baker Street, London",
  "paymentMethod": "mock_card",
  "items": [
    { "productId": "PRODUCT_ID", "quantity": 2 }
  ]
}
```

### `POST /auth/register`
```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "secret123"
}
```

### `POST /auth/login`
```json
{
  "email": "john@example.com",
  "password": "secret123"
}
```

### `POST /payment/mock`
Requires header:
`Authorization: Bearer <JWT_TOKEN>`

```json
{
  "amount": 199.99,
  "paymentMethod": "mock_card"
}
```

## Deployment Notes

- Dockerized services are ready for cloud deployment (AWS ECS/EC2, Render, Railway, etc.)

## Build Verification

Both apps compile successfully:
- `backend`: `npm run build`
- `frontend`: `npm run build`
