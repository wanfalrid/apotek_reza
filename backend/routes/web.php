<?php

use Illuminate\Support\Facades\Route;

// The website is the React SPA (frontend/). Laravel only serves /api, /sanctum and /up.
Route::get('/', fn () => response()->json(['name' => config('app.name'), 'api' => url('/api')]));
