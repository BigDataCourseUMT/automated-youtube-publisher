# Backend – Automated Product Video Scheduling and YouTube Publishing Platform

## Overview

The backend is built with **FastAPI** and provides REST APIs for managing projects, products, images, uploaded videos, YouTube accounts, and scheduled video publishing.

It also uses Celery and Redis to process scheduled publishing tasks automatically. Uploaded videos and product images are stored using Cloudflare R2.

## Technologies Used

- **Python** – Backend programming language
- **FastAPI** – REST API framework
- **SQLAlchemy** – Database ORM
- **PostgreSQL** – Database
- **Celery** – Background task processing
- **Redis** – Celery message broker and result backend
- **Cloudflare R2** – Cloud storage
- **Google OAuth 2.0** – YouTube account authorization
- **YouTube Data API v3** – Video publishing and channel integration

## Project Structure

```text
backend/
├── app/
│   ├── routers/
│   │   ├── auth.py
│   │   ├── images.py
│   │   ├── products.py
│   │   ├── projects.py
│   │   ├── scheduled_videos.py
│   │   ├── videos.py
│   │   └── youtube_auth.py
│   ├── celery_app.py
│   ├── database.py
│   ├── main.py
│   ├── models.py
│   ├── schemas.py
│   ├── security.py
│   ├── storage.py
│   ├── tasks.py
│   └── youtube_service.py
├── requirements.txt
└── README.md
```

## Requirements

Install the following before running the backend:

- Python 3.12
- PostgreSQL
- Redis
- Cloudflare R2 account
- Google Cloud project with YouTube Data API v3 enabled

## Installation

### 1. Navigate to the backend folder

```bash
cd backend
```

### 2. Create a virtual environment

```bash
python -m venv venv
```

### 3. Activate the virtual environment

Windows PowerShell:

```powershell
.\venv\Scripts\Activate.ps1
```

Linux / WSL:

```bash
source venv/bin/activate
```

### 4. Install dependencies

```bash
pip install -r requirements.txt
```

## Environment Configuration

Create a `.env` file inside the backend folder.

Configure the following environment variables with your own credentials:

```env
# PostgreSQL
DB_USER=your_database_user
DB_PASSWORD=your_database_password
DB_HOST=localhost
DB_PORT=5432
DB_NAME=your_database_name

# Cloudflare R2
R2_ACCESS_KEY_ID=your_r2_access_key
R2_SECRET_ACCESS_KEY=your_r2_secret_key
R2_ENDPOINT_URL=your_r2_endpoint
R2_BUCKET_NAME=your_bucket_name

# Google OAuth 2.0
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
GOOGLE_REDIRECT_URI=http://localhost:8000/auth/youtube/callback

# Security
OAUTH_STATE_SECRET=your_oauth_state_secret
TOKEN_ENCRYPTION_KEY=your_token_encryption_key
AUTH_SECRET_KEY=your_auth_secret_key
```

**Important:** Replace the example values with your actual configuration. Never commit `.env` or expose API keys, passwords, or OAuth credentials.

## Running the Backend

Make sure PostgreSQL and Redis are running.

### 1. Start the FastAPI server

From the `backend` directory:

```bash
uvicorn app.main:app --reload
```

The backend API will be available at:

```text
http://localhost:8000
```

### 2. Open API documentation

FastAPI automatically provides interactive API documentation:

```text
http://localhost:8000/docs
```

### 3. Start the Celery worker

Open another terminal in the backend directory, activate the virtual environment, and run:

```bash
celery -A app.celery_app.celery_app worker --loglevel=info --pool=solo
```

### 4. Start Celery Beat

Open another terminal and run:

```bash
celery -A app.celery_app.celery_app beat --loglevel=info
```

Celery Beat checks for scheduled videos every 30 seconds and queues publishing tasks when they become due.

## Main Backend Features

- User registration and login APIs
- Project management
- Product information management
- Multiple product image uploads
- Video upload and management
- Cloudflare R2 video storage
- YouTube account connection through Google OAuth 2.0
- Secure storage of YouTube authentication tokens
- Video scheduling and schedule management
- Automatic YouTube video publishing
- Custom thumbnail upload
- Publishing status and YouTube video link tracking

## API Health Check

To check whether the backend is running, visit:

```text
http://localhost:8000/health
```

## Important Notes

- Video generation is outside the scope of this project. Videos are generated externally and uploaded to the application.
- PostgreSQL and Redis must be available for the backend and scheduling system.
- Google OAuth credentials and Cloudflare R2 credentials must be configured before using their integrations.
- Keep all sensitive configuration in the local `.env` file.