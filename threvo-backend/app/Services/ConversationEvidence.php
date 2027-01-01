<?php

namespace App\Services;

use App\Enums\DocumentStatus;
use App\Models\Conversation;
use App\Models\ConversationMessage;
use Illuminate\Support\Collection;

final class ConversationEvidence
{
    public const UNAVAILABLE = 'This answer is unavailable because its sources can no longer be verified.';

    /** Apply the same policy to history reads and model context. Never mutate stored messages. */
    public function visibleHistory(Conversation $thread, Collection $messages): Collection
    {
        $ids = $messages->flatMap(fn ($m) => array_column($m->sources ?? [], 'document_id'))->unique();
        $allowed = $thread->workspace->documents()->visibleTo($thread->user, $thread->workspace)
            ->where('status', DocumentStatus::Ready)->whereKey($ids->all())->pluck('id')->flip();

        return $messages->map(function (ConversationMessage $message) use ($allowed) {
            if ($message->role !== ConversationMessage::ROLE_ASSISTANT) {
                return $message;
            }
            if ($message->content === RagService::DONT_KNOW && ! $message->sources) {
                return $message;
            }
            $sources = $message->sources ?? [];
            if ($sources && collect($sources)->every(fn ($source) => isset($allowed[$source['document_id'] ?? 0]))) {
                return $message;
            }

            $hidden = clone $message;
            $hidden->forceFill(['content' => self::UNAVAILABLE, 'search_query' => null,
                'sources' => [], 'cited' => [], 'answered' => null]);

            return $hidden;
        });
    }
}
