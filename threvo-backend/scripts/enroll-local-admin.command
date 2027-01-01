#!/bin/zsh
set -eu
cd "${0:A:h}/.."
export PATH="$HOME/Library/Application Support/Herd/bin:$PATH"

# Make sure the operator is using the local application before collecting input.
php -r 'require "vendor/autoload.php";
$app = require "bootstrap/app.php";
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
if (! $app->environment("local")) {
    fwrite(STDERR, "Use this launcher only in the local environment.\n");
    exit(1);
}'
print 'Threvo · Local super admin enrollment'
print 'Use a private terminal. The authenticator setup key will appear here.'
read -r 'email?Unused email address you control: '
[[ -n "$email" ]] || exit 1
php artisan admin:provision -- "$email"
