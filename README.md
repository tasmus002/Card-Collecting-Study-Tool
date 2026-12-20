# Celestudy

Celestudy is a study-motivation prototype that pairs focus sessions with a
collectible celebrity-card collection.

## Project status

- **Frontend:** Interactive static HTML, CSS, and JavaScript prototype in
  `frontend/`. It has a focus timer (1–180 minutes), optional five-minute
  breaks, a card drop for every 25 focused minutes (with progress carried
  between sessions), card sets, token boosts, classes, a calendar and task
  list, achievements, and an eight-slot binder.
- **Saved data:** The frontend stores progress in the browser's local storage.
  Data is local to that browser and is not synchronized to a server.
- **Backend:** A minimal Node.js HTTP service in `backend/` with a `GET
  /health` endpoint. It has no database and is not currently connected to the
  frontend.
- **Deployment:** Separate Cloud Build configurations are provided for the
  frontend and backend Cloud Run services. The frontend is configured for
  public access; the API is private by default. A recent frontend build created
  its Docker image, but its push failed because the `celestudy` Artifact
  Registry repository did not exist in the selected Google Cloud project.
- **Not implemented yet:** Server-side accounts or persistence, frontend/API
  integration, a database, and an AI feature inside the running app.

## Technology

- Frontend: HTML, CSS, and vanilla JavaScript; no build step or npm packages
- Backend: Node.js (the Docker image uses Node 22)
- Local containers: Docker and Docker Compose
- Cloud deployment: Google Cloud Build, Artifact Registry, and Cloud Run
- Development assistance: GitHub Copilot (see [AI tool usage](#ai-tool-usage))

## Run locally

### Static frontend

Open `frontend/index.html` directly, or serve the folder with Python:

```sh
python -m http.server 8000 --directory frontend
```

Then open <http://localhost:8000>.

### Frontend with Docker Compose

From the repository root, build and start the static site:

```sh
docker compose up --build
```

Open <http://localhost:8080>. Stop it with `Ctrl+C`, or run:

```sh
docker compose down
```

### Backend health API

Install Node.js 22 or later, then run the backend from its directory:

```sh
cd backend
npm start
```

The service listens on port 8080 by default. Check it at
<http://localhost:8080/health>; a healthy response is `{"status":"ok"}`.
Set the `PORT` environment variable to use a different valid port.

## Deploy to Google Cloud Run

The Cloud Build files build, push, and deploy each service independently.
Run the commands below from the repository root.

### One-time Google Cloud setup

Install and authenticate the [Google Cloud CLI](https://cloud.google.com/sdk/docs/install),
then select the project you intend to deploy to:

```sh
gcloud auth login
gcloud config set project YOUR_PROJECT_ID
gcloud services enable cloudbuild.googleapis.com run.googleapis.com artifactregistry.googleapis.com
```

Create the Docker Artifact Registry repository in `us-central1`. The repository
must exist before a Cloud Build can push an image; a missing repository causes
the push step to fail with `Repository "celestudy" not found`.

```sh
gcloud artifacts repositories create celestudy \
  --repository-format=docker \
  --location=us-central1 \
  --project=YOUR_PROJECT_ID
```

If it may already exist, check first:

```sh
gcloud artifacts repositories describe celestudy \
  --location=us-central1 \
  --project=YOUR_PROJECT_ID
```

Grant the Cloud Build service account permission to push images and deploy
Cloud Run services. It needs `roles/artifactregistry.writer`,
`roles/run.admin`, and `roles/iam.serviceAccountUser` for the runtime service
account used by Cloud Run.

### Build and deploy

```sh
gcloud builds submit --config=frontend/cloudbuild-frontend.yaml .
gcloud builds submit --config=backend/cloudbuild-backend.yaml .
```

Both configs default to region `us-central1` and Artifact Registry repository
`celestudy`. They use the project selected in `gcloud config`. The frontend
config builds from the repository root with the root `Dockerfile`; the backend
config uses `backend` as its build context and `backend/Dockerfile` as its
Dockerfile. The frontend is deployed with public access, while the backend
deployment disables unauthenticated access.

For GitHub-triggered builds, configure each Cloud Build trigger to read its
config file (`frontend/cloudbuild-frontend.yaml` or
`backend/cloudbuild-backend.yaml`) instead of using an inline build config.
Push the config files before pointing the triggers to those paths.

To override the defaults, pass Cloud Build substitutions, for example:

```sh
gcloud builds submit --config=frontend/cloudbuild-frontend.yaml . \
  --substitutions=_REGION=us-central1,_AR_REPOSITORY=celestudy
```

## AI tool usage

GitHub Copilot was used as a development assistant for code exploration,
implementation support, documentation, and debugging, including Cloud Build
deployment troubleshooting. Suggestions were reviewed in the context of the
project before being applied. This describes AI assistance during development;
the running Celestudy app does not currently call an AI model or provide an
AI-powered feature.

## Links
Jira: https://tasmus002.atlassian.net/jira/software/projects/CCST/summary 
Confluence: https://tasmus002.atlassian.net/wiki/x/FYAF 
Google Cloud (frontend): https://celestudy-frontend-561689038170.us-central1.run.app 