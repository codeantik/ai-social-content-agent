# AI Social Content Agent

A chat-first agent that turns a short brief or a voice note into a finished social post: a caption and an image for LinkedIn, Facebook or Instagram. It is built for nonprofits, associations and companies running social-good campaigns.

![The chat screen, with image, voice, Facebook and LinkedIn panels on the left](docs/screenshot.jpg)

## What it does

- **Asks before it writes.** If the brief is missing something important, such as the platform, it asks one short question first.
- **Listens.** Record a voice note and it is transcribed straight into the chat.
- **Looks things up.** Every post is written with fresh web results. Give it the organisation's website and it also learns from those pages.
- **Handles the image.** Upload your own or have one generated. An uploaded picture always wins, and either is resized for social media.
- **Takes edits.** Change the draft by hand, or ask for changes in chat.
- **Publishes.** Post to a connected Facebook Page or LinkedIn organisation page.

## How it works

```mermaid
flowchart TD
    A[Brief or voice note] --> B{Clear enough?}
    B -- no --> Q[Ask one question] --> A
    B -- yes --> C[Load the conversation]
    C --> D[Index the organisation's website in the background]
    D --> E[Search the web and store the results]
    E --> F[Retrieve relevant knowledge]
    F --> G[Write the caption]
    G --> H{Image?}
    H -- uploaded --> K[Resize]
    H -- generate --> I[Write an image prompt] --> J[Generate] --> K
    H -- none --> L[Finished post]
    K --> L
```

The steps after the brief are a LangGraph workflow ([`backend/agent/graph.py`](backend/agent/graph.py)). FastAPI streams each step to the browser as it runs, using server-sent events.

Retrieval covers four kinds of knowledge: the organisation's website, web results, earlier conversations and earlier posts. Website indexing never holds up a post. It reads up to 20 pages in the background, and the first request falls back to a quick read of the main page.

## Tech stack

| Part | Built with |
|---|---|
| Web app | Next.js 16, React 19, TypeScript, Tailwind CSS, TanStack Query, Three.js |
| API | FastAPI, server-sent events |
| Agent | LangGraph, LangChain |
| Writing | `gpt-5.4` |
| Questions, edits and image prompts | `gpt-5.4-mini` |
| Images | `gpt-image-2` |
| Voice | `whisper-1` |
| Search | Tavily |
| Knowledge | `text-embedding-3-small` with FAISS, or PostgreSQL with pgvector |
| Tracing | LangSmith (optional) |

## Run it locally

You need Python 3.11+, Node.js 20.9+, an [OpenAI](https://platform.openai.com/api-keys) key and a [Tavily](https://app.tavily.com) key.

```bash
git clone https://github.com/codeantik/ai-social-content-agent.git
cd ai-social-content-agent
```

**API**, at http://localhost:8000:

```bash
cd backend
python -m venv .venv
source .venv/bin/activate    # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env         # then edit it, see below
uvicorn api.main:app --reload
```

In `.env`, fill in `OPENAI_API_KEY` and `TAVILY_API_KEY`. **Remove or comment out the `SQL_DB_*` lines** unless you have your own PostgreSQL database: when they are set, the agent uses that database instead of local FAISS. Set `LANGCHAIN_TRACING_V2=false` if you don't use LangSmith.

**Web app**, at http://localhost:3000, in a second terminal:

```bash
cd frontend
npm install
cp .env.local.example .env.local
npm run dev
```

### Settings

| Variable | Where | Purpose |
|---|---|---|
| `OPENAI_API_KEY`, `TAVILY_API_KEY` | `backend/.env` | Required |
| `WEB_BASE_URL` | `backend/.env` | Address of the web app, for CORS and sign-in redirects |
| `RATE_LIMIT_ENABLED` | `backend/.env` | `true` turns on the daily limit per IP address. Off by default |
| `DAILY_GENERATION_LIMIT` | `backend/.env` | Posts per day when the limit is on. Default 3 |
| `FACEBOOK_*`, `LINKEDIN_*` | `backend/.env` | Publishing. The comments in `.env.example` explain the setup |
| `SQL_DB_*` | `backend/.env` | PostgreSQL instead of FAISS |
| `NEXT_PUBLIC_API_BASE_URL` | `frontend/.env.local` | Address of the API |
| `NEXT_PUBLIC_FACEBOOK_ENABLED`, `NEXT_PUBLIC_LINKEDIN_ENABLED` | `frontend/.env.local` | `true` shows the publishing panels |

## Project layout

```
backend/
  agent/          LangGraph workflow, chat, Facebook and LinkedIn clients
  api/            FastAPI routes
  rag/            chunking, embeddings, FAISS and pgvector stores
  scraper/        website reader
  db/             conversation history and organisation profiles
  app.py          the original Streamlit interface
  chainlit_app/   debug interface for working on the agent
frontend/         Next.js web app
```

Two other interfaces run the same agent, from `backend/`: `streamlit run app.py` and `chainlit run chainlit_app/main.py`.

## Current limits

- The web app has no field for an organisation's website yet, so website knowledge and document uploads are only available through the API and the Streamlit interface.
- Instagram posts are written but not published. Publishing covers Facebook and LinkedIn.
- There are no user accounts and no automated tests.
