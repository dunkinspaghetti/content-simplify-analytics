<?php
// Feedback form handler (D-56). Receives message, rating, reply and a hidden trap field from the
// feedback page and mails them to the address in feedback-config.php. That file sits two folders
// above the web root (one folder is also read) and is not in the repo.
// It returns an array with one key, 'to'.

// Needs PHP 8.0 or later with mbstring.
declare(strict_types=1);

header('Content-Type: application/json');

function done(int $status, string $message): void {
    http_response_code($status);
    echo json_encode(['ok' => $status < 400, 'message' => $message]);
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    done(405, 'POST only');
}

// A bot fills the hidden field. Answer as if it worked.
if (trim((string)($_POST['website'] ?? '')) !== '') {
    done(200, 'ok');
}

$message = trim(str_replace("\r\n", "\n", (string)($_POST['message'] ?? '')));
$reply = trim((string)($_POST['reply'] ?? ''));
$rating = (string)($_POST['rating'] ?? '');

if ($message === '' || mb_strlen($message) > 2000) {
    done(400, 'message missing or too long');
}
if ($reply !== '' && (mb_strlen($reply) > 200 || filter_var($reply, FILTER_VALIDATE_EMAIL) === false)) {
    done(400, 'reply address not valid');
}
if (!in_array($rating, ['', '1', '2', '3', '4', '5'], true)) {
    done(400, 'rating not valid');
}

// Two folders above the web root is outside every web root on the account; one folder above is the older spot.
$config = null;
foreach ([dirname(__DIR__, 2), dirname(__DIR__)] as $dir) {
    if (is_file($dir . '/feedback-config.php')) {
        $config = require $dir . '/feedback-config.php';
        break;
    }
}
$to = is_array($config) ? (string)($config['to'] ?? '') : '';
if ($to === '' || filter_var($to, FILTER_VALIDATE_EMAIL) === false) {
    done(503, 'not set up');
}

// One note per visitor address and minute. The reply address is never the key, so changing it
// does not get round the limit and nobody can block someone else's address.
$lock = sys_get_temp_dir() . '/afs-feedback-' . hash('sha256', (string)($_SERVER['REMOTE_ADDR'] ?? 'unknown'));
if (is_file($lock) && time() - (int)filemtime($lock) < 60) {
    done(429, 'too many');
}
touch($lock);

$body = "Rating: " . ($rating === '' ? 'none' : $rating) . "\nReply: " . ($reply === '' ? 'none' : $reply) . "\n\n" . $message;
// Header injection guard: the reply address is validated above and goes in no header.
// From the site's own host, base64 body so long lines and non-English text pass the mail server.
$host = preg_replace('/[^a-z0-9.-]/', '', strtolower((string)($_SERVER['SERVER_NAME'] ?? '')));
$from = $host !== '' ? 'noreply@' . $host : $to;
$headers = "From: Content Simplify Analytics <$from>\r\n"
    . "MIME-Version: 1.0\r\n"
    . "Content-Type: text/plain; charset=UTF-8\r\n"
    . "Content-Transfer-Encoding: base64";
$sent = mail($to, 'Content Simplify Analytics feedback', chunk_split(base64_encode($body)), $headers);
done($sent ? 200 : 500, $sent ? 'ok' : 'mail failed');
