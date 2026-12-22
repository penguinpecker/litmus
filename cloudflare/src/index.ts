import { runEdgeInvestigation, SAMPLE_CASES, type ProviderHeaders } from "./forensics";
import { buildSampleTamperSvgBytes, extractPdfPlainText } from "./media";

export interface Env {
  DB: D1Database;
  AI?: Ai;
  ASSETS?: Fetcher;
  ALLOWED_ORIGIN?: string;
}

function corsHeaders(env: Env): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": env.ALLOWED_ORIGIN || "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-LLM-Provider, X-LLM-Api-Key, X-LLM-Model, X-CF-Account-Id",
  };
}

function jsonResp(data: unknown, env: Env, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders(env) },
  });
}

function parseProviderHeaders(req: Request): ProviderHeaders {
  return {
    provider: (req.headers.get("X-LLM-Provider") || "auto").toLowerCase().trim(),
    apiKey: req.headers.get("X-LLM-Api-Key")?.trim() || undefined,
    model: req.headers.get("X-LLM-Model")?.trim() || undefined,
  };
}

async function saveToD1(db: D1Database, result: Awaited<ReturnType<typeof runEdgeInvestigation>>) {
  await db
    .prepare(
      `INSERT OR REPLACE INTO investigations
       (id, created_at, input_type, input_preview, source_url, overall_verdict, confidence, summary, skeptic_note, dossier_sha256, provider_used, payload_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      result.id,
      result.created_at,
      result.input_type,
      result.input_preview,
      result.source_url,
      result.overall_verdict,
      result.confidence,
      result.summary,
      result.skeptic_note,
      result.dossier_sha256,
      result.provider_used,
      JSON.stringify(result)
    )
    .run();

  await db.prepare("DELETE FROM claims WHERE investigation_id = ?").bind(result.id).run();
  for (const c of result.claims) {
    await db
      .prepare(
        `INSERT INTO claims (id, investigation_id, claim_text, verdict, confidence, numeric_check_status, evidence_count)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        `${result.id}:${c.id}`,
        result.id,
        c.claim_text,
        c.verdict,
        c.confidence,
        c.numeric_check.status,
        c.sources.length
      )
      .run();
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(env) });
    }

    const url = new URL(request.url);
    const path = url.pathname;

    // 1. Health & Models Status
    if (path === "/api/health" || path === "/api/models/status") {
      return jsonResp(
        {
          status: "ok",
          service: "Litmus Forensics API (Cloudflare Workers + D1 + Workers AI)",
          runtime: "cloudflare-workers",
          d1_connected: Boolean(env.DB),
          workers_ai_connected: Boolean(env.AI),
          opensource_models: [
            "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
            "@cf/baai/bge-base-en-v1.5",
            "@cf/meta/llama-4-scout-17b-16e-instruct",
            "@cf/google/gemma-3-12b-it",
          ],
          engines: [
            "text-integrity-and-doi-audit",
            "domain-rdap-doh-wayback",
            "image-c2pa-exif-heatmap-llava",
            "audio-wav-spectrogram",
            "openalex-pubmed-crossref-wikipedia",
            "bge-semantic-scoring",
            "llama-3.3-70b-adversarial-skeptic",
          ],
        },
        env
      );
    }

    // 2. Sample Cases
    if (path === "/api/samples" && request.method === "GET") {
      return jsonResp({ samples: SAMPLE_CASES }, env);
    }

    // 3. Synchronous Text / URL Analysis
    if (path === "/api/analyze/text" && request.method === "POST") {
      const body = (await request.json().catch(() => ({}))) as { text?: string; url?: string; sample_id?: string };
      let text = body.text;
      let targetUrl = body.url;
      if (body.sample_id) {
        const s = SAMPLE_CASES.find((x) => x.id === body.sample_id);
        if (!s) return jsonResp({ detail: "Sample case not found" }, env, 404);
        text = s.text;
        targetUrl = s.url;
      }
      if (!text?.trim() && !targetUrl?.trim()) {
        return jsonResp({ detail: "Provide text, a news URL, or a sample_id." }, env, 400);
      }
      const result = await runEdgeInvestigation({
        text,
        url: targetUrl,
        inputType: targetUrl && !text?.trim() ? "url" : "text",
        ai: env.AI,
        providerHeaders: parseProviderHeaders(request),
      });
      await saveToD1(env.DB, result);
      return jsonResp(result, env);
    }

    // 4. Streaming SSE Multi-Agent Analysis
    if (path === "/api/analyze/stream" && request.method === "POST") {
      const body = (await request.json().catch(() => ({}))) as { text?: string; url?: string; sample_id?: string };
      let text = body.text;
      let targetUrl = body.url;
      if (body.sample_id) {
        const s = SAMPLE_CASES.find((x) => x.id === body.sample_id);
        if (!s) return jsonResp({ detail: "Sample case not found" }, env, 404);
        text = s.text;
        targetUrl = s.url;
      }
      if (!text?.trim() && !targetUrl?.trim()) {
        return jsonResp({ detail: "Provide text, a news URL, or a sample_id." }, env, 400);
      }

      const providerHeaders = parseProviderHeaders(request);
      const { readable, writable } = new TransformStream();
      const writer = writable.getWriter();
      const encoder = new TextEncoder();

      const writeEvent = async (ev: Record<string, unknown>) => {
        await writer.write(encoder.encode(`data: ${JSON.stringify(ev)}\n\n`));
      };

      (async () => {
        try {
          const result = await runEdgeInvestigation({
            text,
            url: targetUrl,
            inputType: targetUrl && !text?.trim() ? "url" : "text",
            ai: env.AI,
            providerHeaders,
            onEvent: writeEvent,
          });
          await saveToD1(env.DB, result);
          await writeEvent({ type: "complete", result });
        } catch (err) {
          await writeEvent({ type: "error", detail: err instanceof Error ? err.message : String(err) });
        } finally {
          await writer.close();
        }
      })();

      return new Response(readable, {
        status: 200,
        headers: {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache",
          ...corsHeaders(env),
        },
      });
    }

    // 5. Media Upload (Image / Audio / PDF)
    if (path === "/api/analyze/media" && request.method === "POST") {
      const form = await request.formData();
      const file = form.get("file");
      if (!(file instanceof File)) {
        return jsonResp({ detail: "Missing uploaded file." }, env, 400);
      }
      if (file.size > 15 * 1024 * 1024) {
        return jsonResp({ detail: "File exceeds 15 MB limit." }, env, 413);
      }
      const bytes = new Uint8Array(await file.arrayBuffer());
      const fname = file.name || "upload";
      const mime = (file.type || "").toLowerCase();
      const caption = String(form.get("caption") || "").trim();
      const sourceUrl = String(form.get("source_url") || "").trim() || undefined;
      const providerHeaders = parseProviderHeaders(request);

      let result;
      if (mime === "application/pdf" || fname.toLowerCase().endsWith(".pdf")) {
        const extracted = extractPdfPlainText(bytes);
        const combined = [caption, extracted].filter(Boolean).join("\n\n");
        result = await runEdgeInvestigation({
          text: combined || `Uploaded PDF document: ${fname}`,
          url: sourceUrl,
          filename: fname,
          inputType: "pdf",
          ai: env.AI,
          providerHeaders,
        });
      } else if (mime.startsWith("image/") || /\.(png|jpe?g|webp|svg)$/i.test(fname)) {
        result = await runEdgeInvestigation({
          text: caption || undefined,
          url: sourceUrl,
          imageBytes: bytes,
          filename: fname,
          mime,
          inputType: "image",
          ai: env.AI,
          providerHeaders,
        });
      } else if (mime.startsWith("audio/") || /\.(wav|mp3|m4a|ogg)$/i.test(fname)) {
        result = await runEdgeInvestigation({
          text: caption || undefined,
          url: sourceUrl,
          audioBytes: bytes,
          filename: fname,
          mime,
          inputType: "audio",
          ai: env.AI,
          providerHeaders,
        });
      } else {
        return jsonResp({ detail: "Unsupported file type. Upload PNG/JPG/WEBP/SVG image, WAV/MP3 audio, or PDF." }, env, 400);
      }

      await saveToD1(env.DB, result);
      return jsonResp(result, env);
    }

    // 6. 1-Click Live Sample Tamper Image Test
    if (path === "/api/analyze/sample-image" && request.method === "POST") {
      const sample = buildSampleTamperSvgBytes();
      const result = await runEdgeInvestigation({
        text: "Viral screenshot claims breaking emergency alert — verifying image splicing and synthetic metadata provenance.",
        imageBytes: sample.bytes,
        filename: sample.filename,
        mime: sample.mime,
        inputType: "image",
        ai: env.AI,
        providerHeaders: parseProviderHeaders(request),
      });
      await saveToD1(env.DB, result);
      return jsonResp(result, env);
    }

    // 7. Public Cloudflare D1 Ledger List & Stats
    if (path === "/api/ledger" && request.method === "GET") {
      const verdict = url.searchParams.get("verdict");
      const q = url.searchParams.get("q");
      const limit = Math.min(Number(url.searchParams.get("limit") || 30), 100);

      let sql =
        "SELECT id, created_at, input_type, input_preview, source_url, overall_verdict, confidence, summary, dossier_sha256, provider_used FROM investigations";
      const clauses: string[] = [];
      const binds: unknown[] = [];

      if (verdict && verdict.toUpperCase() !== "ALL") {
        clauses.push("overall_verdict = ?");
        binds.push(verdict.toUpperCase());
      }
      if (q && q.trim()) {
        const like = `%${q.trim()}%`;
        clauses.push("(input_preview LIKE ? OR summary LIKE ? OR dossier_sha256 LIKE ?)");
        binds.push(like, like, like);
      }
      if (clauses.length) sql += " WHERE " + clauses.join(" AND ");
      sql += " ORDER BY created_at DESC LIMIT ?";
      binds.push(limit);

      const [{ results: items }, { results: statRows }] = await Promise.all([
        env.DB.prepare(sql).bind(...binds).all(),
        env.DB.prepare("SELECT overall_verdict, COUNT(*) AS cnt FROM investigations GROUP BY overall_verdict").all(),
      ]);

      const stats: Record<string, number> = { total: 0 };
      for (const row of (statRows || []) as Array<{ overall_verdict: string; cnt: number }>) {
        stats[row.overall_verdict] = Number(row.cnt || 0);
        stats.total += Number(row.cnt || 0);
      }
      return jsonResp({ items: items || [], stats }, env);
    }

    // 8. Fetch Full Dossier by ID or SHA-256 Receipt
    if (path.startsWith("/api/ledger/") && request.method === "GET") {
      const key = decodeURIComponent(path.replace("/api/ledger/", ""));
      const row = await env.DB.prepare(
        "SELECT payload_json FROM investigations WHERE id = ? OR dossier_sha256 = ? LIMIT 1"
      )
        .bind(key, key)
        .first<{ payload_json: string }>();

      if (!row) {
        return jsonResp({ detail: "Investigation dossier not found in Cloudflare D1 ledger." }, env, 404);
      }
      return new Response(row.payload_json, {
        status: 200,
        headers: { "Content-Type": "application/json", ...corsHeaders(env) },
      });
    }

    // 9. Serve Static Next.js Frontend Assets at the exact same short Cloudflare URL
    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return jsonResp({ service: "CounterProof Edge API", health: "/api/health" }, env);
  },
};
