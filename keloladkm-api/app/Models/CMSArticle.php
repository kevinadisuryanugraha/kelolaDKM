<?php

namespace App\Models;

use App\Traits\BelongsToMasjid;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['title', 'category', 'author', 'date', 'summary', 'content', 'image_url', 'views', 'is_published'])]
class CMSArticle extends Model
{
    use BelongsToMasjid;

    protected $table = 'cms_articles';
}
