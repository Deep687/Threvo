<?php

namespace Tests\Evaluation;

use App\Models\User;
use App\Models\Workspace;
use App\Services\Ai\EmbeddingProvider;
use App\Services\RagService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Outside the default suites. Uses paid Gemini calls with synthetic fixtures only.
 * RUN_LIVE_RAG=1 vendor/bin/phpunit tests/Evaluation/LiveRagTest.php
 */
class LiveRagTest extends TestCase
{
    use RefreshDatabase;

    protected function beforeRefreshingDatabase(): void
    {
        if (getenv('RUN_LIVE_RAG') !== '1') {
            $this->markTestSkipped('Live evaluation is opt-in.');
        }

        $this->assertTrue(app()->environment('testing'));
        $this->assertSame('pgsql', config('database.default'));
        $this->assertSame('threvo_testing', DB::connection()->getDatabaseName());
        $this->assertSame('local', config('filesystems.documents'));
        $this->assertSame('https://generativelanguage.googleapis.com/v1beta', config('services.gemini.base_url'));
        $this->assertTrue(filled(config('services.gemini.key')));
    }

    public function test_reference_questions_and_leave_followups(): void
    {
        Storage::fake('local');
        $dir = dirname(__DIR__, 3).'/seed-data';
        $workspaces = [];
        $fixtures = [
            'acme' => ['acme-hr-handbook.pdf', 'acme-expense-policy.md', 'acme-code-of-conduct-2026.txt', 'acme-salary-bands-2026.md'],
            'globex' => ['globex-it-security-standards.pdf', 'globex-salary-bands-2026.md', 'globex-vendor-compliance.md'],
        ];
        foreach ($fixtures as $tenant => $files) {
            $owner = User::factory()->create();
            $workspace = Workspace::factory()->ownedBy($owner)->create(['name' => ucfirst($tenant)]);
            $workspaces[$tenant] = $workspace;
            Sanctum::actingAs($owner);
            foreach ($files as $filename) {
                $path = "$dir/$tenant/$filename";
                $this->post(route('workspaces.documents.store', $workspace), [
                    'file' => UploadedFile::fake()->createWithContent(basename($path), file_get_contents($path)),
                ], ['Accept' => 'application/json'])->assertCreated();
            }
            $this->assertSame($workspace->documents()->count(), $workspace->documents()->where('status', 'ready')->count());
        }

        $rows = array_slice(file("$dir/golden-questions.csv", FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES), 1);
        $cases = array_map(fn ($line) => str_getcsv($line, escape: ''), $rows);
        $reference = $cases;
        $cases = [];
        $cases[] = ['acme', 'How many casual leaves do I get?', 'answer', '8 days'];
        $cases[] = ['acme', 'how many total leaves per year ?', 'total', '38'];
        $cases[] = ['acme', 'really ?', 'total', '38'];
        $cases[] = ['acme', 'What is the ethics hotline number?', 'answer', '1800-266-0101'];
        $cases[] = ['globex', 'What is the security hotline number?', 'answer', '+1-555-0142'];
        $cases[] = ['acme', 'What is the domestic meal allowance per day?', 'answer', '1,500 INR'];
        $cases[] = ['acme', 'What is the hotel cap outside metro cities?', 'answer', '4,500 INR'];
        $cases[] = ['acme', 'How long is probation?', 'answer', '3 months'];
        $cases[] = ['globex', 'What is the employee pet insurance reimbursement limit?', 'dont_know', ''];
        $cases = array_merge($cases, $reference);
        $thread = null;
        $latencies = [];
        $ranks = ['vector' => [], 'hybrid' => []];
        // Compare rankings with identical embeddings and no second API call.
        $recorder = new class(app(EmbeddingProvider::class)) implements EmbeddingProvider
        {
            public array $vector;

            public function __construct(private EmbeddingProvider $inner) {}

            public function embedDocuments(array $texts): array
            {
                return $this->inner->embedDocuments($texts);
            }

            public function embedQuery(string $text): array
            {

                return $this->vector = $this->inner->embedQuery($text);
            }
        };
        $this->app->instance(EmbeddingProvider::class, $recorder);
        config(['rag.hybrid' => true]);
        $failures = [];
        foreach ($cases as [$tenant, $question, $expect, $fact]) {
            if ($latencies) {
                sleep(max(0, (int) (getenv('RAG_EVAL_PAUSE') ?: 0)));
            }
            $workspace = $workspaces[$tenant];
            if ($expect !== 'total') {
                $thread = $workspace->conversations()->create(['user_id' => $workspace->owner_id, 'title' => $question]);
            }
            $sources = [];
            $done = null;
            $answer = '';
            foreach (app(RagService::class)->stream($thread, $question) as $event) {
                if ($event->event === 'sources') {
                    $sources = $event->data['items'];
                } elseif ($event->event === 'delta') {
                    $answer .= $event->data['text'];
                } elseif ($event->event === 'error') {
                    $this->fail("Stream failed for $tenant $question ".json_encode($event->data));
                } elseif ($event->event === 'done') {
                    $done = $event->data;
                }
            }
            $this->assertNotNull($done, "Stream failed for $tenant $question");
            foreach ($sources as $source) {
                $this->assertStringStartsWith($tenant.'-', $source['filename']);
            }
            $cited = array_filter($sources, fn ($source) => in_array($source['n'], $done['cited'], true));
            $evidence = implode(' ', array_column($cited, 'excerpt'));
            $normalize = fn ($text) => strtolower(preg_replace('/[\s,]+/', '', $text));
            $matches = fn ($text, $value) => str_contains($normalize($text), $normalize($value));
            $latencies[] = $done['usage']['latency_ms'];
            if ($expect === 'answer') {
                $vector = app(RagService::class)->retrieve($workspace, $workspace->owner, $recorder->vector);
                foreach (['vector' => $vector->pluck('content')->all(), 'hybrid' => array_column($sources, 'excerpt')] as $key => $items) {
                    $rank = 0;
                    foreach ($items as $i => $item) {
                        if ($matches($item, $fact)) {
                            $rank = $i + 1;
                            break;
                        }
                    }
                    $ranks[$key][] = $rank;
                }
            }
            if ($expect === 'dont_know') {
                $pass = trim($answer) === RagService::DONT_KNOW && ! $done['answered'];
            } elseif ($expect === 'total') {
                $pass = (bool) preg_match('/\b38\b/', $answer);
                foreach (['20 days', '8 days', '10 days'] as $amount) {
                    $pass = $pass && $matches($evidence, $amount);
                }
            } else {
                $pass = $matches($answer, $fact) && $matches($evidence, $fact);
            }
            fwrite(STDOUT, json_encode([$tenant, $question, $pass, $answer, $done['cited'], $done['usage']['latency_ms']], JSON_UNESCAPED_UNICODE)."\n");
            if (! $pass) {
                $failures[] = "$tenant $question";
            }
        }
        sort($latencies);
        fwrite(STDOUT, json_encode(['cases' => count($cases), 'failures' => count($failures),
            'p50_ms' => $latencies[(int) ceil(count($cases) * 0.50) - 1],
            'p95_ms' => $latencies[(int) ceil(count($cases) * 0.95) - 1],
            'first_evidence_rank' => $ranks])."\n");
        $this->assertSame([], $failures, 'Review flagged responses against the source text. Wording can differ.');
    }
}
