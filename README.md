# Celestudy

Celestudy helps motivate students to study by making it rewarding, combining focused study sessions with celebrity card collecting.

## Technology Stack
- Frontend prototype: HTML, CSS, and JavaScript (no build step)
- Planned frontend: React.js
- Backend: Node.js, Express.js
- Database: PostgreSQL
- AI Integration: GitHub Copilot
- Deployment: Docker, Google Cloud (Cloud Run)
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

The prototype includes a 25-minute study timer, celebrity card sets, token boosts,
classes, a calendar and to-do list, and an 8-slot collection binder. Progress is
saved in the browser's local storage.
