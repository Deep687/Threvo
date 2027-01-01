<?php

namespace Tests\Feature\Storage;

use App\Actions\User\UpdateProfileAction;
use App\Actions\Workspace\CreateWorkspaceAction;
use App\Actions\Workspace\DeleteWorkspaceAction;
use App\Actions\Workspace\UpdateWorkspaceAction;
use App\Models\Document;
use App\Models\User;
use App\Models\Workspace;
use App\Services\DocumentProcessingException;
use App\Services\DocumentTextExtractor;
use Illuminate\Filesystem\FilesystemAdapter;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Mockery;
use RuntimeException;
use Tests\TestCase;

class StorageDiskTest extends TestCase
{
    use RefreshDatabase;

    private User $owner;

    private Workspace $workspace;

    protected function setUp(): void
    {
        parent::setUp();

        config(['filesystems.documents' => 's3', 'filesystems.avatars' => 's3-avatars']);

        foreach (['s3', 's3-avatars', 'local', 'public'] as $disk) {
            Storage::fake($disk);
        }

        Queue::fake();

        $this->owner = User::factory()->create();
        $this->workspace = Workspace::factory()->ownedBy($this->owner)->create();
    }

    public function test_a_document_lives_only_on_the_private_documents_disk(): void
    {
        $this->upload()->assertCreated();

        $document = Document::sole();
        Storage::disk('s3')->assertExists($document->path);

        foreach (['s3-avatars', 'local', 'public'] as $disk) {
            $this->assertSame([], Storage::disk($disk)->allFiles());
        }

        $this->assertSame('Plain text policy.', app(DocumentTextExtractor::class)->extract($document)[0]['text']);

        $this->deleteJson(route('workspaces.documents.destroy', [$this->workspace, $document]))->assertSuccessful();
        Storage::disk('s3')->assertMissing($document->path);
    }

    public function test_deleting_a_workspace_clears_its_files_from_the_documents_disk(): void
    {
        $this->upload()->assertCreated();

        app(DeleteWorkspaceAction::class)->handle($this->workspace);

        $this->assertSame([], Storage::disk('s3')->allFiles());
    }

    public function test_avatars_use_the_avatars_disk_and_replace_the_old_file(): void
    {
        $workspace = app(CreateWorkspaceAction::class)->handle(['name' => 'Initech'], $this->owner->id, $this->image());
        app(UpdateWorkspaceAction::class)->handle($workspace, [], $this->image());

        app(UpdateProfileAction::class)->handle($this->owner, [], $this->image());
        app(UpdateProfileAction::class)->handle($this->owner, [], $this->image());

        $this->assertEqualsCanonicalizing(
            [$workspace->avatar, $this->owner->avatar],
            Storage::disk('s3-avatars')->allFiles(),
        );
        $this->assertSame([], Storage::disk('s3')->allFiles());
    }

    public function test_a_failed_upload_saves_no_document(): void
    {
        $this->breakDocumentsDisk('putFileAs');

        $this->upload()->assertServerError();

        $this->assertSame(0, Document::count());
    }

    public function test_a_failed_file_delete_does_not_fail_the_request(): void
    {
        $document = Document::factory()->for($this->workspace)->create();
        $this->breakDocumentsDisk('delete');
        Sanctum::actingAs($this->owner);

        $this->deleteJson(route('workspaces.documents.destroy', [$this->workspace, $document]))->assertSuccessful();

        $this->assertModelMissing($document);
    }

    public function test_a_storage_outage_is_not_reported_as_a_missing_file(): void
    {
        $document = Document::factory()->for($this->workspace)->create();

        try {
            app(DocumentTextExtractor::class)->extract($document);
            $this->fail('A missing file should not be extracted.');
        } catch (DocumentProcessingException $e) {
            $this->assertStringContainsString('missing', $e->getMessage());
        }

        $this->breakDocumentsDisk('exists');
        $this->expectExceptionObject(new RuntimeException('Storage is down.'));

        app(DocumentTextExtractor::class)->extract($document);
    }

    public function test_both_s3_disks_raise_failures(): void
    {
        $config = require config_path('filesystems.php');

        $this->assertTrue($config['disks']['s3']['throw']);
        $this->assertTrue($config['disks']['s3-avatars']['throw']);
    }

    private function upload()
    {
        Sanctum::actingAs($this->owner);

        return $this->post(route('workspaces.documents.store', $this->workspace), [
            'file' => UploadedFile::fake()->createWithContent('notes.txt', 'Plain text policy.'),
        ], ['Accept' => 'application/json']);
    }

    private function image(): UploadedFile
    {
        return UploadedFile::fake()->create('avatar.png', 10, 'image/png');
    }

    private function breakDocumentsDisk(string $method): void
    {
        $disk = Mockery::mock(FilesystemAdapter::class);
        $disk->shouldReceive($method)->andThrow(new RuntimeException('Storage is down.'));

        Storage::set('s3', $disk);
    }
}
