<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
ini_set('display_errors', '0');

function failRequest(int $status): void {
    http_response_code($status);
    echo '{"error":true}';
    exit;
}

$method = $_SERVER['REQUEST_METHOD'];
if ($method !== 'GET' && $method !== 'POST') {
    header('Allow: GET, POST');
    failRequest(405);
}

try {
    $saved = false;
    if ($method === 'POST') {
        if (strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0])) !== 'application/json') {
            failRequest(415);
        }
        $body = file_get_contents('php://input', false, null, 0, 1025);
        if (strlen($body) > 1024) failRequest(413);
        $entry = json_decode($body, true);
        $name = $entry['name'] ?? null;
        $ms = $entry['ms'] ?? null;
        if (!is_string($name) || !is_int($ms) || $ms < 5281 * 1000 * .91 / (318 / 3.6) || $ms > 9007199254740991) {
            failRequest(422);
        }
        $name = preg_replace('/ +/', ' ', trim($name));
        if (class_exists('Normalizer')) $name = Normalizer::normalize($name);
        if (!preg_match('/^[\p{L}\p{N}][\p{L}\p{M}\p{N} ._-]{0,11}$/uD', $name)) failRequest(422);
    }

    $dir = __DIR__ . '/data';
    $file = $dir . '/yas5281.json';
    if ($method === 'POST') {
        if (!is_dir($dir) && !mkdir($dir, 0755) && !is_dir($dir)) failRequest(503);
        // Serialize the full read/modify/write cycle. Readers see a complete snapshot.
        $lock = fopen($dir . '/board.lock', 'c');
        if (!$lock || !flock($lock, LOCK_EX)) failRequest(503);
        clearstatcache();
    }
    // Preserve scores from an existing deployment until the first new top-ten write.
    $legacy = dirname(__DIR__, 2) . '/leaderboard/data/yas5281.json';
    if (!is_file($legacy)) $legacy = dirname(__DIR__, 2) . '/gp-data/yas5281.json';
    $source = is_file($file) ? $file : (is_file($legacy) ? $legacy : __DIR__ . '/seed.json');
    $rows = json_decode(file_get_contents($source), true, 32, JSON_THROW_ON_ERROR);
    if (!is_array($rows)) failRequest(503);
    if ($method === 'POST') {
        $best = [];
        foreach ($rows as $row) $best[mb_strtolower($row['name'], 'UTF-8')] = $row;
        $key = mb_strtolower($name, 'UTF-8');
        if (!isset($best[$key]) || $ms < $best[$key]['ms']) {
            unset($best[$key]);
            $best[$key] = ['name' => $name, 'ms' => $ms];
            uasort($best, fn($a, $b) => $a['ms'] <=> $b['ms']);
            $best = array_slice($best, 0, 10, true);
            $rows = array_values($best);
            $saved = isset($best[$key]);
            if ($saved) {
                $json = json_encode($rows, JSON_THROW_ON_ERROR);
                $tmp = $file . '.tmp';
                if (file_put_contents($tmp, $json) !== strlen($json) || !rename($tmp, $file)) failRequest(503);
            }
        }
        fclose($lock);
    }
    echo json_encode(['rows' => $rows, 'saved' => $saved], JSON_THROW_ON_ERROR);
} catch (Throwable $error) {
    error_log('Triplet GP: ' . $error->getMessage());
    failRequest(503);
}
