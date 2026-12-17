<?php

return [
    'weights' => [
        'project' => 0.5,
        'ticket' => 0.5,
    ],

    'project' => [
        'on_time' => 0.6,
        'completion' => 0.25,
        'rework' => 0.15,
    ],

    'ticket' => [
        'resolution' => 0.6,
        'throughput' => 0.25,
        'rework' => 0.15,
    ],

    'targets' => [
        'ticket_resolution_hours' => 48,
        'ticket_throughput' => 10,
    ],

    // Minimum completed tasks plus done tickets before a score is shown.
    'minimum_sample' => 3,
];
