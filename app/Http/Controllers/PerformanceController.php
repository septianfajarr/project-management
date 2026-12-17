<?php

namespace App\Http\Controllers;

use App\Services\PerformanceService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class PerformanceController extends Controller
{
    public function index(Request $request, PerformanceService $performance): Response
    {
        $period = $request->string('period', 'monthly')->toString();

        if (! in_array($period, ['monthly', 'yearly'], true)) {
            $period = 'monthly';
        }

        return Inertia::render('Performance/Index', [
            'period' => $period,
            'summary' => $performance->summaryFor($request->user(), $period),
        ]);
    }
}
