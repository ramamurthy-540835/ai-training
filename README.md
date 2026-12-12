# ai-training — NELTURE Academy site

Standalone deployment of the NELTURE Academy AI-training site (school, college,
professional and executive levels) served by nginx on Cloud Run.

## Pages

| Page | Content |
|---|---|
| `public/index.html` | Academy landing: 4 levels, India/USA/international fees, GCP lab suite, tax benefits, delivery modes, registration form |
| `public/course-school.html` | 12-week / 24-session Young AI Innovators syllabus (Grades 6–12) |
| `public/course-college.html` | 16-week AI Career Launchpad syllabus (4 phases, GCP sandbox, capstone + careers) |
| `public/course-professional.html` | 10-week Senior Engineer → AI Engineer syllabus (LLM engineering, ADK agents, enterprise RAG, governance) |
| `public/course-executive.html` | 6-week AI for Senior Leadership masterclass syllabus (board-ready artefacts, 90-day roadmap) |

The registration form posts to `/api/enquiry`, which nginx proxies to the
production pipeline on nelture.ai (Cloudflare Worker: validation, rate limit,
KV storage, email notification). If the backend is unreachable, the form falls
back to WhatsApp / email composer client-side.

## Local preview

```
docker build -t ai-training . && docker run -p 8080:8080 ai-training
```

## Deploy (Cloud Build → Cloud Run)

Project `ctoteam`, region `asia-south1`:

```
gcloud builds submit --config cloudbuild.yaml
```

This builds the image, pushes it to Artifact Registry
(`asia-south1-docker.pkg.dev/ctoteam/cloud-run-repo/ai-training`) and deploys
the `ai-training` Cloud Run service with unauthenticated access.

## Branches

- `main` — deployable
- `develop` — work in progress
