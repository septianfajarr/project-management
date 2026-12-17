<?php

use App\Models\User;
use Illuminate\Support\Facades\Broadcast;

Broadcast::channel('App.Models.User.{id}', function (User $user, string $id) {
    return (string) $user->id === (string) $id;
});

// Sinyal perubahan tiket untuk dashboard; isinya hanya pemicu reload,
// data tetap diambil ulang lewat request yang dibatasi hak akses user.
Broadcast::channel('tickets', fn (User $user) => true);
