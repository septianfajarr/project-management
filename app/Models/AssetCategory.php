<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class AssetCategory extends Model
{
    /** @var list<string> */
    protected $fillable = ['name'];

    public function subCategories(): HasMany
    {
        return $this->hasMany(AssetSubCategory::class);
    }
}
