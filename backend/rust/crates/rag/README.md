# mn-rag

The knowledge base behind the bots and agents: news texts from Postgres and
documents handed in over HTTP are chunked with overlap, embedded with the local
Ollama and stored in a Qdrant collection. Search embeds the query and returns the
nearest chunks with their source metadata.

## Configuration

| Variable            | Default               | Meaning                                                            |
| ------------------- | --------------------- | ------------------------------------------------------------------ |
| `RAG_BIND`          | `0.0.0.0:8088`        | Listen address.                                                    |
| `DATABASE_URL`      | -                     | Postgres with `mn_post_text`. Without it, news ingest answers 503. |
| `QDRANT_URL`        | `http://qdrant:6334`  | Qdrant gRPC endpoint.                                              |
| `QDRANT_COLLECTION` | `knowledge`           | Collection to read and write.                                      |
| `OLLAMA_URL`        | `http://ollama:11434` | Ollama serving the embedding model.                                |
| `EMBEDDING_MODEL`   | `nomic-embed-text`    | Model name; it must be an embedding model.                         |
| `RAG_API_TOKEN`     | -                     | When set, every request needs `Authorization: Bearer <token>`.     |
| `RAG_CHUNK_SIZE`    | `1200`                | Characters per chunk.                                              |
| `RAG_CHUNK_OVERLAP` | `200`                 | Characters repeated between neighbouring chunks.                   |

The embedding model has to be pulled once on the Ollama host, for example
`ollama pull nomic-embed-text`. The collection is created on the first ingest
with the model's dimension.

## API

`GET /health` - whether Qdrant answers, the collection and its point count.

`POST /ingest` - documents, recent news, or both:

```json
{
	"documents": [{ "title": "Field manual", "text": "...", "url": "https://..." }],
	"news": { "channelId": -1001234567890, "since": 1790000000, "limit": 500 }
}
```

`news` reads `mn_post_text` (default: the last 7 days, 500 posts). Answers with
the number of documents, posts, chunks and written points.

`POST /search` - the nearest chunks:

```json
{
	"query": "anti-drone tactics",
	"k": 8,
	"filters": { "source": "news", "channelId": -1001234567890, "language": "de" }
}
```

Answers `{"results": [...]}` where each result carries the payload (`text`,
`source`, `channel_id`/`message_id`/`posted_at` or `title`/`url`, `language`,
`content_hash`) plus its `score`.

## Idempotency

Point ids are derived from the source location and chunk index
(`origin:chunk`), so re-ingesting unchanged content overwrites the same points
instead of duplicating them, and a chunk that changed at the same position is
replaced. A text that got shorter can leave its old trailing chunks behind.

## Deployment

`backend/rust/quadlets/mn-rag.container` (source build) and
`quadlets/images/mn-rag.container` (CI image) run it on the `pgnet` network;
`quadlets/mn-mcp.container` points the MCP knowledge tools at it with
`RAG_URL=http://mn-rag:8088`. The backend Dockerfile builds it with
`BIN=mn-rag`.
