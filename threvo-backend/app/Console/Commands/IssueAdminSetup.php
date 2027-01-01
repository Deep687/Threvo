<?php

namespace App\Console\Commands;

use App\Services\AdminSetup;
use Illuminate\Console\Command;
use Illuminate\Support\Str;

class IssueAdminSetup extends Command
{
    protected $signature = 'admin:setup-link {--email= : Operator address verified by the installer}';

    protected $description = 'Issue a private link for first-time browser enrollment and invalidate earlier links';

    public function handle(AdminSetup $setup): int
    {
        $origin = rtrim(config('app.frontend_url'), '/');
        $email = Str::lower(trim((string) $this->option('email')));
        $local = app()->environment('local', 'testing')
            && in_array(parse_url($origin, PHP_URL_HOST), ['localhost', '127.0.0.1', '[::1]'], true);

        if (! preg_match('~^https?://[a-z0-9.\\[\\]:-]+$~iD', $origin)
            || (! $local && (! str_starts_with($origin, 'https://') || ! $email))
            || ($email && ! filter_var($email, FILTER_VALIDATE_EMAIL))) {
            $this->error('Use a valid frontend origin. Outside local development, HTTPS and a verified --email are required.');

            return self::FAILURE;
        }

        $token = $setup->issue($email ?: null);
        if (! $token) {
            $this->error('First administrator setup is closed.');

            return self::FAILURE;
        }

        $this->line($origin.'/admin/setup#'.$token);

        return self::SUCCESS;
    }
}
