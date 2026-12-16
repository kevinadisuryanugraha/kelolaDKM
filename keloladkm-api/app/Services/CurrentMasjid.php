<?php

namespace App\Services;

use App\Models\Masjid;
use Illuminate\Support\Facades\Cache;

/**
 * Which masjid is the current request writing for / reading from.
 *
 * Resolution order (first hit wins):
 *   1. an explicit call to set() — seeders, commands, tests;
 *   2. the authenticated user's masjid_id;
 *   3. config('dkm.default_masjid_id') / the oldest masjid row.
 *
 * Nothing here trusts a request header: a tenant id supplied by the client is
 * an authorization decision, and those belong to policies, not to this class.
 */
final class CurrentMasjid
{
    /** Explicit override set by seeders, commands and tests. */
    private ?int $explicit = null;

    public function set(?int $id): void
    {
        $this->explicit = $id;
    }

    public function forget(): void
    {
        $this->explicit = null;
    }

    public function id(): int
    {
        if ($this->explicit !== null) {
            return $this->explicit;
        }

        // Never memoise the user-derived value: a long-lived worker or a test
        // that fires several requests as different users would otherwise keep
        // serving the first user's masjid.
        $fromUser = auth()->user()?->masjid_id;
        if ($fromUser !== null) {
            return (int) $fromUser;
        }

        return $this->defaultId();
    }

    public function model(): ?Masjid
    {
        return Masjid::query()->find($this->id());
    }

    private function defaultId(): int
    {
        $configured = config('dkm.default_masjid_id');
        if ($configured !== null && $configured !== '') {
            return (int) $configured;
        }

        // Cached because every scoped query calls this; the first masjid row
        // never changes for the lifetime of a request.
        return (int) Cache::rememberForever('dkm:default_masjid_id', function () {
            return (int) Masjid::query()->orderBy('id')->value('id');
        });
    }
}
