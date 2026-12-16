<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['slug', 'name', 'legal_name', 'address', 'kelurahan', 'kecamatan', 'kabupaten', 'provinsi', 'kode_pos', 'lat', 'lng', 'timezone', 'capacity', 'status', 'parent_id'])]
class Masjid extends Model
{
    protected $table = 'masjids';

    protected function casts(): array
    {
        return [
            'lat' => 'decimal:6',
            'lng' => 'decimal:6',
            'capacity' => 'integer',
        ];
    }

    public function parent(): BelongsTo
    {
        return $this->belongsTo(self::class, 'parent_id');
    }

    public function children(): HasMany
    {
        return $this->hasMany(self::class, 'parent_id');
    }

    public function funds(): HasMany
    {
        return $this->hasMany(Fund::class);
    }

    public function users(): HasMany
    {
        return $this->hasMany(User::class);
    }
}
