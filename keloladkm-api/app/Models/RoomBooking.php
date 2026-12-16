<?php

namespace App\Models;

use App\Traits\BelongsToMasjid;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['room_name', 'applicant_name', 'event_name', 'start_date', 'end_date', 'status'])]
class RoomBooking extends Model
{
    use BelongsToMasjid;

    protected $attributes = [
        'status' => 'Menunggu',
    ];
}
