<?php
/**
 * Lead form handler for dr-voloshchak.com.
 *
 * Sends each request to the clinic's email and, if configured, to a Telegram chat.
 * Settings live in config.php next to this file (see config.example.php); it is not committed.
 * Responds with JSON for fetch() requests and redirects to the thank-you page for plain form posts.
 */
declare(strict_types=1);

$config = [
    'mail_to'        => 'stomat.dr.voloshchak@gmail.com',
    'mail_from'      => 'no-reply@dr-voloshchak.com',
    'telegram_token' => '',
    'telegram_chat'  => '',
    'thanks_url'     => '/storinka-podyaky/',
    'rate_limit'     => 5,      // requests per IP...
    'rate_window'    => 600,    // ...per this many seconds
];
if (is_file(__DIR__ . '/config.php')) {
    $local = require __DIR__ . '/config.php';
    if (is_array($local)) {
        $config = array_merge($config, $local);
    }
}

$wantsJson = stripos($_SERVER['HTTP_ACCEPT'] ?? '', 'application/json') !== false;

function respond(bool $ok, string $error = '', int $code = 200): void
{
    global $wantsJson, $config;
    if ($wantsJson) {
        http_response_code($code);
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store');
        echo json_encode(['ok' => $ok, 'error' => $error], JSON_UNESCAPED_UNICODE);
    } elseif ($ok) {
        header('Location: ' . $config['thanks_url'], true, 303);
    } else {
        http_response_code($code);
        header('Content-Type: text/html; charset=utf-8');
        echo '<!doctype html><meta charset="utf-8"><title>Помилка</title><p>' . htmlspecialchars($error) . '</p><p><a href="/">На головну</a></p>';
    }
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    respond(false, 'Method not allowed', 405);
}

$field = static function (string $key, int $max = 200): string {
    $v = isset($_POST[$key]) && is_string($_POST[$key]) ? $_POST[$key] : '';
    $v = trim(preg_replace('/[\x00-\x1F\x7F]+/u', ' ', $v) ?? '');
    return mb_substr($v, 0, $max);
};

// Honeypot: bots fill the hidden "website" field. Pretend success.
if ($field('website') !== '') {
    respond(true);
}

$name    = $field('name', 80);
$phoneIn = $field('phone', 40);
$digits  = preg_replace('/\D+/', '', $phoneIn) ?? '';
while (strpos($digits, '380') === 0 || strpos($digits, '0') === 0) {
    $digits = strpos($digits, '380') === 0 ? substr($digits, 3) : substr($digits, 1);
}
$digits = '0' . $digits;
if (mb_strlen($name) < 2) {
    respond(false, 'Вкажіть, будь ласка, ваше ім’я', 422);
}
if (!preg_match('/^0\d{9}$/', $digits)) {
    respond(false, 'Невірний номер телефону', 422);
}
$phone = '+38' . $digits;

// Simple per-IP rate limit (file based, no database needed).
$ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
$bucket = sys_get_temp_dir() . '/drv_rl_' . md5($ip);
$now = time();
$hits = [];
if (is_file($bucket)) {
    $hits = array_filter(array_map('intval', explode(',', (string) file_get_contents($bucket))), static fn ($t) => $t > $now - $config['rate_window']);
}
if (count($hits) >= $config['rate_limit']) {
    respond(false, 'Забагато заявок. Будь ласка, зателефонуйте нам.', 429);
}
$hits[] = $now;
@file_put_contents($bucket, implode(',', $hits), LOCK_EX);

$service = $field('service', 120) ?: 'Не вказано (консультація)';
$rows = [
    'Ім’я'     => $name,
    'Телефон'  => $phone,
    'Послуга'  => $service,
    'Сторінка' => $field('page', 200),
    'URL'      => $field('page_url', 400),
];
foreach (['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'fbclid', 'landing', 'referrer'] as $k) {
    $v = $field($k, 300);
    if ($v !== '') {
        $rows[$k] = $v;
    }
}
$rows['Час'] = date('d.m.Y H:i');

$text = "Нова заявка з сайту dr-voloshchak.com\n\n";
foreach ($rows as $k => $v) {
    if ($v !== '') {
        $text .= "{$k}: {$v}\n";
    }
}

$sent = false;

// Email
if ($config['mail_to']) {
    $subject = '=?UTF-8?B?' . base64_encode("Заявка: {$service} — {$name}") . '?=';
    $headers = implode("\r\n", [
        'MIME-Version: 1.0',
        'Content-Type: text/plain; charset=UTF-8',
        'Content-Transfer-Encoding: 8bit',
        'From: =?UTF-8?B?' . base64_encode('Сайт Dr. Voloshchak') . '?= <' . $config['mail_from'] . '>',
        'X-Mailer: drv-site',
    ]);
    $sent = @mail($config['mail_to'], $subject, $text, $headers) || $sent;
}

// Telegram (optional)
if ($config['telegram_token'] && $config['telegram_chat'] && function_exists('curl_init')) {
    $ch = curl_init('https://api.telegram.org/bot' . $config['telegram_token'] . '/sendMessage');
    curl_setopt_array($ch, [
        CURLOPT_POST           => true,
        CURLOPT_POSTFIELDS     => http_build_query(['chat_id' => $config['telegram_chat'], 'text' => $text, 'disable_web_page_preview' => 1]),
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT        => 8,
    ]);
    $res = curl_exec($ch);
    $okTg = $res !== false && curl_getinfo($ch, CURLINFO_HTTP_CODE) === 200;
    curl_close($ch);
    $sent = $okTg || $sent;
}

// Keep a local backup log so no lead is lost if delivery fails.
$logDir = __DIR__ . '/../leads';
if (!is_dir($logDir)) {
    @mkdir($logDir, 0750, true);
}
@file_put_contents($logDir . '/leads.log', json_encode($rows, JSON_UNESCAPED_UNICODE) . "\n", FILE_APPEND | LOCK_EX);

if (!$sent) {
    error_log('[drv-site] lead delivery failed: ' . $phone);
    respond(false, 'Не вдалося надіслати заявку', 502);
}
respond(true);
