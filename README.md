# CineLog 🎬

**Track what you watch. Rate what you love. Keep your cinema journey organized.**

CineLog is a movie and TV show tracking application inspired by platforms such as Letterboxd and Serializd. It lets users discover movies and television shows, maintain watchlists, record viewing activity, write reviews, rate content, and connect with other movie enthusiasts.

🌐 **Live Application:** https://cinelog-nu-ivory.vercel.app/

🔗 **Backend API:** https://cinelog-api-dxgq.onrender.com

📖 **API Documentation:** https://cinelog-api-dxgq.onrender.com/docs

---

## Features

### 🎥 Movie Tracking
- Search and discover movies using TMDB.
- View movie details.
- Add and remove movies from personal watchlists.
- Record watched movies in a personal diary.
- Rate movies and write reviews.
- Manage favorite movies.

### 📺 TV Show Tracking
- Discover TV shows and view season and episode information.
- Maintain a TV show watchlist.
- Track watched episodes and seasons.
- Record TV viewing activity.
- Rate and review shows, seasons, and episodes.

### ⭐ Reviews and Ratings
- Rate movies and TV content.
- Write and edit reviews.
- Like reviews.
- Comment on reviews.
- Delete your own reviews and comments.

### 📚 Custom Lists
- Create personalized movie lists.
- Add and remove movies.
- Edit list descriptions.
- Organize movies according to personal preferences.

### 👤 User Profiles and Community
- Register and log in securely.
- Manage profile information.
- Upload and remove profile avatars.
- Follow and unfollow other users.
- View follower and following information.
- Explore community activity.

---

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React 19, JavaScript |
| Build Tool | Vite 8 |
| Backend | Python 3.11, FastAPI |
| ORM | SQLAlchemy 2 |
| Database | TiDB Cloud / MySQL-compatible |
| Authentication | JWT |
| Password Hashing | Argon2 |
| Movie and TV Data | TMDB API |
| Image Storage | Cloudinary |
| Backend Testing | Pytest |
| Frontend Linting | ESLint |
| Frontend Hosting | Vercel |
| Backend Hosting | Render |

---

## Architecture

```text
             User
              |
              v
       React Frontend
          (Vercel)
              |
          REST API
              |
              v
       FastAPI Backend
           (Render)
          /    |     \
         /     |      \
        v      v       v
      TiDB    TMDB   Cloudinary
    Database   API   Image Storage
```

---

## Project Structure

```text
CineLog/
│
├── backend/
│   ├── app/
│   │   ├── routers/
│   │   │   ├── activity.py
│   │   │   ├── diary.py
│   │   │   ├── favorites.py
│   │   │   ├── follows.py
│   │   │   ├── interactions.py
│   │   │   ├── lists.py
│   │   │   ├── movies.py
│   │   │   ├── ratings.py
│   │   │   ├── reviews.py
│   │   │   ├── tv_shows.py
│   │   │   ├── users.py
│   │   │   └── watchlist.py
│   │   ├── database.py
│   │   ├── main.py
│   │   ├── security.py
│   │   └── tmdb.py
│   │
│   ├── tests/
│   ├── certs/
│   └── requirements.txt
│
├── database/
│   └── schema.sql
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── services/
│   │   ├── App.jsx
│   │   ├── App.css
│   │   ├── index.css
│   │   └── main.jsx
│   └── package.json
│
├── .gitignore
└── README.md
```

---

## Local Installation and Setup

### Prerequisites

- Python 3.11
- Node.js and npm
- MySQL-compatible database
- TMDB API key
- Cloudinary account for avatar storage

### 1. Clone the repository

```bash
git clone https://github.com/manikandan2505-bit/CineLog.git
cd CineLog
```

### 2. Backend Setup

Navigate to the backend directory:

```bash
cd backend
```

Create a virtual environment:

```bash
python -m venv venv
```

Activate it on Windows PowerShell:

```powershell
.\venv\Scripts\Activate.ps1
```

Install dependencies:

```bash
pip install -r requirements.txt
```

### 3. Configure Environment Variables

Create a `.env` file inside the `backend` directory.

Configure the following variables:

```env
DATABASE_URL=your_database_connection_string

JWT_SECRET_KEY=your_secure_secret
JWT_ALGORITHM=HS256
JWT_ACCESS_TOKEN_EXPIRE_MINUTES=30

TMDB_API_KEY=your_tmdb_api_key

SQLALCHEMY_ECHO=false

CORS_ORIGINS=http://localhost:5173

CLOUDINARY_CLOUD_NAME=your_cloudinary_cloud_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret

TIDB_CA_PATH=certs/isrgrootx1.pem
```

Use your own database credentials and API credentials. Never commit `.env` files or expose production secrets.

Configure your database using the supplied schema at `database/schema.sql`. Ensure the database connection and required SSL settings are configured correctly for your database provider.

### 4. Start the Backend

From the `backend` directory:

```bash
uvicorn app.main:app --reload
```

Backend:

http://127.0.0.1:8000

Interactive API documentation:

http://127.0.0.1:8000/docs

### 5. Frontend Setup

Open another terminal and navigate to the frontend directory:

```bash
cd frontend
```

Install dependencies:

```bash
npm install
```

Create a `.env` file in the frontend directory:

```env
VITE_API_BASE_URL=http://127.0.0.1:8000
```

Start the development server:

```bash
npm run dev
```

Frontend:

http://localhost:5173

---

## Testing

### Backend Tests

From the `backend` directory:

```bash
python -m pytest tests -v
```

### Frontend Linting

From the `frontend` directory:

```bash
npm run lint
```

### Production Build

```bash
npm run build
```

---

## Deployment

CineLog is deployed using:

- **Vercel** – React frontend hosting.
- **Render** – FastAPI backend hosting.
- **TiDB Cloud** – Production database.
- **Cloudinary** – Profile avatar storage.

The production application uses environment-based configuration for database connectivity, authentication, external APIs, image storage, and CORS.

---

## External Services

- [TMDB API](https://developer.themoviedb.org/docs)
- [Cloudinary](https://cloudinary.com/)
- [FastAPI](https://fastapi.tiangolo.com/)
- [React](https://react.dev/)
- [Vercel](https://vercel.com/)
- [Render](https://render.com/)
- [TiDB Cloud](https://www.pingcap.com/tidb/)

Movie and television metadata is provided by TMDB.

---
## Application Screenshots

### Homepage
![CineLog Homepage](docs/screenshots/homepage.png)

### Movie Details
![Movie Details](docs/screenshots/movie-details.png)

### Movie Diary
![Movie Diary](docs/screenshots/movie-diary.png)

### TV Show Details
![TV Show Details](docs/screenshots/tv-show-details.png)

### Custom Lists
![Custom Lists](docs/screenshots/custom-lists.png)

### User Profile
![User Profile](docs/screenshots/profile.png)

## Project Status

CineLog is deployed and has undergone live production feature verification.

The backend automated test suite currently passes **31 tests**.

The frontend ESLint check and Vite production build complete successfully.

---

## Author

**Manikandan**

GitHub: https://github.com/manikandan2505-bit

---

*Built as a personal full-stack development project to explore web application development, REST APIs, database design, authentication, and third-party service integration.*