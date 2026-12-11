<?php
// Copy to config.php on the server (never commit config.php).
return [
    'mail_to'        => 'stomat.dr.voloshchak@gmail.com',
    'mail_from'      => 'no-reply@dr-voloshchak.com', // must be a mailbox on the site's domain for good deliverability
    'telegram_token' => '',  // optional: bot token from @BotFather
    'telegram_chat'  => '',  // optional: chat id that receives leads
];
