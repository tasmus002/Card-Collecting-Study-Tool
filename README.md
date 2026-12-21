# Celestudy

Celestudy is a study-motivation prototype that pairs focus sessions with a
collectible celebrity-card collection.

## Project status

- **Frontend:** Interactive static HTML, CSS, and JavaScript prototype in
  `frontend/`. It has a focus timer (1–180 minutes), optional five-minute
  breaks, a card drop for every 25 focused minutes (with progress carried
  between sessions), selectable card sets (including a pool of all sets),
  duplicate cards that can be kept or exchanged for 10 tokens, token boosts,
  classes, a calendar and task list, achievements, and an eight-slot binder.
- **Saved data:** The frontend stores progress, profile name, and an optional
  profile picture in this browser by default. Optional Firebase email/password
  accounts can sync profiles, card collections, duplicates, tokens, badges, and
  focus progress across devices.
- **Backend:** A minimal Node.js HTTP service in `backend/` with a `GET
  /health` endpoint. It has no database and is not currently connected to the
  frontend.
- **Deployment:** Cloud Build configurations are provided for both services.
  GitHub Actions tests and builds the frontend on pushes and pull requests,
  then deploys it to Cloud Run after successful tests on `main`.
- **Not implemented yet:** An in-app suggestion review workflow and an AI
  feature inside the running app.

## Technology

- Frontend: HTML, CSS, and vanilla JavaScript; no build step or npm packages
- Tests: Node.js built-in test runner; no third-party test dependencies
- Backend: Node.js (the Docker image uses Node 22)
- Local containers: Docker and Docker Compose
- Cloud deployment: Google Cloud Build, Artifact Registry, and Cloud Run
- Development assistance: GitHub Copilot (see [AI tool usage](#ai-tool-usage))

## Optional Firebase accounts and suggestions

The app works without Firebase: progress is saved in this browser, with no
account or cloud service required. To enable optional accounts, cloud sync,
profiles, and shared card suggestions, configure Firebase Authentication,
Cloud Firestore, and Cloud Storage:

1. Create a Firebase project and register a web app. In Firebase Authentication,
   enable the **Email/Password** provider. Create a Firestore database and enable
   Firebase Storage. Add the app's local and deployed domains to Authentication's
   **Authorized domains** list.
2. Copy the web app's `apiKey`, `authDomain`, `projectId`, and `storageBucket`
   into `frontend/firebase-config.js`. These are public client configuration
   values; access is controlled by the security rules, not by hiding the API key.
3. From the repository root, deploy the included Firestore and Storage rules
   with the Firebase CLI:

   ```sh
   firebase deploy --only firestore:rules,storage
   ```

The rules restrict profiles, usernames, and progress documents to their owning
account. They require verified email accounts for card suggestions and restrict
uploaded images to JPEG, PNG, or WebP files up to 5 MB. The username is unique
and fixed after sign-up; the name and profile picture can be changed later.
Without Firebase, edit the profile from the **My profile** page; it is saved
only in that browser and does not sync to other devices. New Firebase accounts
import the current browser's guest progress; signing in to an existing account
loads its cloud progress instead of merging unrelated guest progress. Firebase
may have usage limits or charges; skip this setup to keep the app local-only.
The Firebase project owner can review suggestions in the Firebase console.

## Run locally

### Static frontend

Open `frontend/index.html` directly, or serve the folder with Python. No
Firebase setup is needed for local-only use:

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

## GitHub Actions CI/CD

The workflow in `.github/workflows/ci-cd.yml` runs `npm test`, checks the
frontend JavaScript syntax, and builds the Docker image on every push and pull
request. A push to `main` deploys only after those checks pass. The deployment
pushes an image tagged with the commit SHA, creates a Cloud Run revision with
no production traffic, checks its URL, and promotes it if healthy. If the
post-promotion check fails, the workflow restores the previous revision's
traffic. On a first deployment there is no previous revision to restore.

### Configure Google Cloud and GitHub

1. Enable the required APIs and create the Artifact Registry repository if it
   does not already exist. Choose a region and repository name; the example
   below uses `us-central1` and `celestudy`.

   ```sh
   gcloud services enable run.googleapis.com artifactregistry.googleapis.com iam.googleapis.com iamcredentials.googleapis.com sts.googleapis.com
   gcloud artifacts repositories create celestudy \
     --repository-format=docker \
     --location=us-central1
   ```

2. Create separate service accounts for deployment and for running the
   frontend. The runtime account does not need access to other Google Cloud
   services.

   ```sh
   PROJECT_ID="YOUR_PROJECT_ID"
   PROJECT_NUMBER="$(gcloud projects describe "$PROJECT_ID" --format='value(projectNumber)')"
   DEPLOYER="github-actions-deployer"
   DEPLOYER_EMAIL="${DEPLOYER}@${PROJECT_ID}.iam.gserviceaccount.com"
   RUNTIME="celestudy-runtime"
   RUNTIME_EMAIL="${RUNTIME}@${PROJECT_ID}.iam.gserviceaccount.com"
   GITHUB_REPOSITORY="tasmus002/Card-Collecting-Study-Tool"

   gcloud iam service-accounts create "$DEPLOYER" --project="$PROJECT_ID"
   gcloud iam service-accounts create "$RUNTIME" --project="$PROJECT_ID"
   gcloud projects add-iam-policy-binding "$PROJECT_ID" \
     --member="serviceAccount:${DEPLOYER_EMAIL}" \
     --role="roles/run.admin"
   gcloud projects add-iam-policy-binding "$PROJECT_ID" \
     --member="serviceAccount:${DEPLOYER_EMAIL}" \
     --role="roles/artifactregistry.writer"
   gcloud iam service-accounts add-iam-policy-binding "$RUNTIME_EMAIL" \
     --project="$PROJECT_ID" \
     --member="serviceAccount:${DEPLOYER_EMAIL}" \
     --role="roles/iam.serviceAccountUser"
   ```

3. Configure Workload Identity Federation so GitHub can deploy without a
   long-lived service-account key. The provider condition limits identity
   exchange to this repository's `main` branch.

   ```sh
   POOL="github-actions"
   PROVIDER="celestudy"

   gcloud iam workload-identity-pools create "$POOL" \
     --project="$PROJECT_ID" \
     --location=global \
     --display-name="GitHub Actions"
   gcloud iam workload-identity-pools providers create-oidc "$PROVIDER" \
     --project="$PROJECT_ID" \
     --location=global \
     --workload-identity-pool="$POOL" \
     --display-name="Celestudy GitHub Actions" \
     --issuer-uri="https://token.actions.githubusercontent.com" \
     --attribute-mapping="google.subject=assertion.sub,attribute.repository=assertion.repository" \
     --attribute-condition="assertion.repository == '${GITHUB_REPOSITORY}' && assertion.ref == 'refs/heads/main'"
   gcloud iam service-accounts add-iam-policy-binding "$DEPLOYER_EMAIL" \
     --project="$PROJECT_ID" \
     --role="roles/iam.workloadIdentityUser" \
     --member="principalSet://iam.googleapis.com/projects/${PROJECT_NUMBER}/locations/global/workloadIdentityPools/${POOL}/attribute.repository/${GITHUB_REPOSITORY}"
   ```

4. In the repository's **Settings → Secrets and variables → Actions → Variables**,
   add these repository variables:

   | Variable | Example value |
   | --- | --- |
   | `GCP_PROJECT_ID` | Your Google Cloud project ID |
   | `GCP_REGION` | `us-central1` |
   | `GCP_ARTIFACT_REPOSITORY` | `celestudy` |
   | `GCP_CLOUD_RUN_SERVICE` | `celestudy-frontend` |
   | `GCP_WORKLOAD_IDENTITY_PROVIDER` | `projects/PROJECT_NUMBER/locations/global/workloadIdentityPools/github-actions/providers/celestudy` |
   | `GCP_SERVICE_ACCOUNT` | `github-actions-deployer@PROJECT_ID.iam.gserviceaccount.com` |
   | `GCP_RUNTIME_SERVICE_ACCOUNT` | `celestudy-runtime@PROJECT_ID.iam.gserviceaccount.com` |

   Replace the example project number, project ID, and service-account emails
   with values from your project. Do not create or store a service-account JSON
   key in GitHub.

Once configured, open the repository's **Actions** tab to monitor checks and
deployments. The deployed frontend is public; progress remains in each
visitor's browser unless the optional Firebase features are configured.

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
- Jira: https://tasmus002.atlassian.net/jira/software/projects/CCST/summary
- Confluence: https://tasmus002.atlassian.net/wiki/x/FYAF
- Google Cloud (frontend): https://celestudy-frontend-561689038170.us-central1.run.app