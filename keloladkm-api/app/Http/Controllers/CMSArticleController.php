<?php

namespace App\Http\Controllers;

use App\Models\CMSArticle;

class CMSArticleController extends BaseApiController
{
    protected $model = CMSArticle::class;

    protected $searchable = ['title', 'author', 'category'];

    protected $rules = [
        'title' => 'required|string',
        'category' => 'required|string',
        'author' => 'required|string',
        'date' => 'required|date',
        'summary' => 'nullable|string',
        'content' => 'required|string',
        'image_url' => 'nullable|url',
        'views' => 'integer',
        'is_published' => 'boolean',
    ];

    /**
     * The public listing must never expose drafts. Editors create an article as
     * a draft first, so an unfiltered feed published work-in-progress copy.
     */
    public function index(\Illuminate\Http\Request $request)
    {
        $query = CMSArticle::query()->where('is_published', true);

        if ($request->filled('search') && $this->searchable) {
            $search = str_replace(['%', '_', chr(92)], '', (string) $request->input('search'));
            if ($search === '') {
                $query->whereRaw('1 = 0');
            } else {
                $query->where(function ($q) use ($search) {
                    foreach ($this->searchable as $col) {
                        $q->orWhere($col, 'like', "%{$search}%");
                    }
                });
            }
        }

        $perPage = (int) $request->input('per_page', 50);

        return $this->ok($query->latest()->paginate(min($perPage, 200)));
    }

    public function show($id)
    {
        return $this->ok(CMSArticle::where('is_published', true)->findOrFail($id));
    }
}
