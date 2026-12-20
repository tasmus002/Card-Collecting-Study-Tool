# Celestudy

Celestudy helps motivate students to study by making it rewarding, combining focused study sessions with celebrity card collecting.

## Technology Stack
- Frontend prototype: HTML, CSS, and JavaScript (no build step)
- Planned frontend: React.js
- Backend: Node.js health API (starter)
- Database: PostgreSQL (planned; not connected)
- AI Integration: GitHub Copilot
- Deployment: Docker, Google Cloud (Cloud Run and Cloud Build)
- Version Control: Git, GitHub
- CI/CD: GitHub Actions

## Getting Started
The current frontend is a static prototype; it does not need a backend or npm dependencies.

1. Open `frontend/index.html` in a browser, or serve the frontend locally:
   `python -m http.server 8000 --directory frontend`
2. If using the local server, visit `http://localhost:8000`.

### Run with Docker

Build and start the static site with Docker Compose:

```sh
docker compose up --build
```

Open `http://localhost:8080`. To stop the container, press `Ctrl+C` or run
`docker compose down`.

The prototype includes an adjustable 1–180-minute focus timer with optional
5-minute breaks, card drops every 25 focused minutes (with progress carried
between sessions), celebrity card sets, token boosts, classes, a calendar and
to-do list, profile achievements, and an 8-slot collection binder. Progress is
saved in the browser's local storage.

The current card catalog is defined in `frontend/app.js`. Each card uses its
image filename as its ID and is grouped under its category; K-pop cards also
include the artist's group. Card drops show the matching image, category, and
celebrity name. The catalog is part of this static prototype rather than a
server-backed database.

### Deploy to Google Cloud Run

The Cloud Build configs build and deploy the frontend and backend independently.
The frontend is public; the API is private by default and currently only exposes
a `/health` endpoint. The static frontend does not call the API yet.

Before the first build, select your project, enable the required APIs, and create
the Artifact Registry repository:

```sh
gcloud config set project YOUR_PROJECT_ID
gcloud services enable cloudbuild.googleapis.com run.googleapis.com artifactregistry.googleapis.com
gcloud artifacts repositories create celestudy --repository-format=docker --location=us-central1
```

Grant the Cloud Build service account permission to push images and deploy Cloud
Run services (`roles/artifactregistry.writer`, `roles/run.admin`, and
`roles/iam.serviceAccountUser`). Then run these commands from the repository root:

```sh
gcloud builds submit --config=frontend/cloudbuild.yaml .
gcloud builds submit --config=backend/cloudbuild.yaml .
```

Both configs default to `us-central1` and the `celestudy` Artifact Registry
repository. Override `_REGION` or `_AR_REPOSITORY` with Cloud Build substitutions
if needed. The frontend build config reuses the repository-root `Dockerfile`;
the backend has its own Dockerfile and requires no npm dependencies.
