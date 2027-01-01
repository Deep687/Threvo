# Evaluating and rolling out policy answers

## Running the checks

Run from `threvo-backend` with a dedicated, disposable PostgreSQL database named `threvo_testing` and pgvector 0.8 or newer. PHPUnit refreshes the test database. Keep production credentials out of the test environment.

```sh
vendor/bin/phpunit --colors=never
RAG_EVAL_PAUSE=6 RUN_LIVE_RAG=1 vendor/bin/phpunit --colors=never tests/Evaluation/LiveRagTest.php
```

The default suite uses simulated model responses. The opt-in evaluation sends the seven named Acme and Globex fixtures and 21 questions to the Gemini API. It uses quota and may incur charges. Keep those files synthetic. The pause is in seconds between questions and is excluded from reported answer latency.

The evaluation checks nine unanswerable questions, ten direct answers and two related subtotal questions. It reports the first matching evidence rank for vector and hybrid searches using the same embedding. Rank zero means no match in the returned set. The answer checks use expected text and citations. Read the printed answers for meaning, omissions and excess claims. A pass on this small set cannot establish accuracy on other policies.

## What users receive

- Full-text and vector candidates share audience, membership, readiness and workspace filters. Reciprocal rank fusion combines both rankings. The English full-text index complements semantic search.
- The response stream reports the conversation and retrieved sources first. The backend buffers generated text before returning it. It checks citation identifiers and numeric claims, performs bounded addition and requests a separate evidence review using the same chat model. A rejected draft can be replaced once. A deliberate abstention ends the request.
- A narrow extractor handles explicit annual, casual and sick allowances expressed in days per year. It labels the subtotal and avoids adding holidays, carryover or parental leave. Other wording goes through normal model generation and verification.
- Old answers with inaccessible sources are hidden on the next history read and excluded from follow-up context. The original database rows remain. This does not retract content already delivered to an open browser or copied elsewhere.
- Provider errors return a reference. Check server logs for the reference and provider status. A 429 indicates quota or rate limiting. Status zero can mean a transport error or rejected response format. Request logs should exclude employee text, retrieved documents and API keys.

## Rollout

1. Run the database migration through the deployment process. The new GIN index on document chunks can block writes while it builds. Schedule an appropriate window for large tables. Existing embeddings need no changes. Refresh Laravel configuration and restart queue workers.
2. Start with an internal workspace. Verify provider data handling, retention, project quotas and spend limits before processing confidential documents. Confirm the target environment supports the configured models.
3. Repeat live evaluation on representative approved policy samples and review failures. Check ambiguous policies, conflicting versions, eligibility, language coverage, revoked access and realistic concurrent use. Monitor latency, refusal rate, provider errors and cost per question. Follow-ups and rejected drafts can trigger additional model calls.
4. If lexical ranking regresses, set `RAG_HYBRID=false` and refresh configuration. This preserves access checks and answer verification. For unsupported answers or access regressions, pause rollout and investigate before enabling more workspaces.
