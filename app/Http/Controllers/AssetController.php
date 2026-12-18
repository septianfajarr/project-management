<?php

namespace App\Http\Controllers;

use App\Http\Requests\AssetRequest;
use App\Models\Asset;
use App\Models\Department;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Inertia\Inertia;
use Inertia\Response;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Style\Alignment;
use PhpOffice\PhpSpreadsheet\Style\Border;
use PhpOffice\PhpSpreadsheet\Style\Color;
use PhpOffice\PhpSpreadsheet\Style\Fill;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AssetController extends Controller
{
    /**
     * Kolom yang bisa dicari, dipakai filter dan form.
     *
     * @var array<string, string>
     */
    private const SEARCH_FIELDS = [
        'all' => 'All fields',
        'asset_id' => 'Asset ID',
        'asset_no' => 'Asset No',
        'pic' => 'PIC',
        'pic_name' => 'PIC name',
        'ip_address' => 'IP address',
        'mac_address' => 'MAC address',
    ];

    public function index(Request $request): Response
    {
        $assets = $this->filtered($request)->get();

        return Inertia::render('Assets/Index', [
            'assets' => $assets->map(fn (Asset $asset) => $this->row($asset))->values(),
            'filters' => $this->filters($request),
            'departments' => Department::query()->orderBy('name')->get(['id', 'name']),
            'categories' => $this->distinct('category'),
            'subCategories' => $this->distinct('sub_category'),
            'statuses' => Asset::STATUSES,
            'searchFields' => collect(self::SEARCH_FIELDS)
                ->map(fn (string $label, string $value) => ['value' => $value, 'label' => $label])
                ->values(),
        ]);
    }

    public function store(AssetRequest $request): RedirectResponse
    {
        $asset = Asset::create($request->validated());

        return back()->with('status', "Asset {$asset->asset_id} created.");
    }

    public function update(AssetRequest $request, Asset $asset): RedirectResponse
    {
        $asset->update($request->validated());

        return back()->with('status', "Asset {$asset->asset_id} updated.");
    }

    public function destroy(Asset $asset): RedirectResponse
    {
        $assetId = $asset->asset_id;
        $asset->delete();

        return back()->with('status', "Asset {$assetId} deleted.");
    }

    public function export(Request $request): StreamedResponse
    {
        $assets = $this->filtered($request)->get();

        $spreadsheet = new Spreadsheet;
        $sheet = $spreadsheet->getActiveSheet();
        $sheet->setTitle('Data Asset');

        // Kolom mengikuti template lama, tanpa tombol Print/Details.
        $headers = [
            'No', 'Category', 'Sub Category', 'Plant', 'Department', 'Asset Id', 'AssetNo',
            'Rev Date', 'Location', 'PIC', 'PIC Name', 'MAC Address', 'IP Address', 'Status',
            'Printed Date',
        ];
        $sheet->fromArray($headers, null, 'A1');

        $row = 2;
        foreach ($assets->values() as $index => $asset) {
            $sheet->fromArray([
                $index + 1,
                $asset->category,
                $asset->sub_category,
                $asset->plant,
                $asset->department?->name,
                $asset->asset_id,
                $asset->asset_no,
                $asset->rev_date,
                $asset->location,
                $asset->pic,
                $asset->pic_name,
                $asset->mac_address,
                $asset->ip_address,
                $asset->status,
                $asset->printed_at?->timezone('Asia/Jakarta'),
            ], null, 'A'.$row);

            if ($asset->rev_date !== null) {
                $sheet->getCell("H{$row}")->getStyle()->getNumberFormat()->setFormatCode('dd mmm yyyy');
            }

            if ($asset->printed_at !== null) {
                $sheet->getCell("O{$row}")->getStyle()->getNumberFormat()->setFormatCode('dd mmm yyyy hh:mm');
            }

            $row++;
        }

        $lastRow = max($row - 1, 1);
        $lastColumn = 'O';

        // Header: putih tebal di atas hijau Excel.
        $headerRange = "A1:{$lastColumn}1";
        $sheet->getStyle($headerRange)->getFont()->setBold(true)->getColor()->setARGB('FFFFFFFF');
        $sheet->getStyle($headerRange)->getFill()
            ->setFillType(Fill::FILL_SOLID)
            ->getStartColor()->setARGB('FF217346');
        $sheet->getStyle($headerRange)->getAlignment()
            ->setHorizontal(Alignment::HORIZONTAL_CENTER)
            ->setVertical(Alignment::VERTICAL_CENTER);
        $sheet->getRowDimension(1)->setRowHeight(22);

        if ($lastRow >= 2) {
            $dataRange = "A2:{$lastColumn}{$lastRow}";
            $sheet->getStyle($dataRange)->getBorders()->getAllBorders()
                ->setBorderStyle(Border::BORDER_THIN)
                ->setColor(new Color('FFC6E0D3'));

            // Zebra baris supaya data panjang tetap mudah dibaca.
            for ($line = 2; $line <= $lastRow; $line++) {
                if ($line % 2 === 0) {
                    $sheet->getStyle("A{$line}:{$lastColumn}{$line}")->getFill()
                        ->setFillType(Fill::FILL_SOLID)
                        ->getStartColor()->setARGB('FFEAF4EE');
                }
            }

            $sheet->getStyle($dataRange)->getAlignment()->setVertical(Alignment::VERTICAL_CENTER);
            $sheet->getStyle("I2:I{$lastRow}")->getAlignment()->setWrapText(true);
        }

        $sheet->freezePane('A2');
        $sheet->setAutoFilter("A1:{$lastColumn}{$lastRow}");

        foreach ([
            'A' => 5, 'B' => 14, 'C' => 14, 'D' => 8, 'E' => 18, 'F' => 20, 'G' => 14,
            'H' => 13, 'I' => 28, 'J' => 14, 'K' => 18, 'L' => 18, 'M' => 15, 'N' => 10, 'O' => 17,
        ] as $column => $width) {
            $sheet->getColumnDimension($column)->setWidth($width);
        }

        $writer = new Xlsx($spreadsheet);

        return response()->streamDownload(function () use ($writer, $spreadsheet): void {
            $writer->save('php://output');
            $spreadsheet->disconnectWorksheets();
        }, 'data-asset-'.now()->format('Ymd-His').'.xlsx', [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        ]);
    }

    /**
     * @return Builder<Asset>
     */
    private function filtered(Request $request): Builder
    {
        $filters = $this->filters($request);

        return Asset::query()
            ->with('department:id,name')
            ->when($filters['department_id'] !== '', fn (Builder $query) => $query->where('department_id', $filters['department_id']))
            ->when($filters['status'] !== '', fn (Builder $query) => $query->where('status', $filters['status']))
            ->when($filters['printed'] === 'printed', fn (Builder $query) => $query->whereNotNull('printed_at'))
            ->when($filters['printed'] === 'unprinted', fn (Builder $query) => $query->whereNull('printed_at'))
            ->when($filters['category'] !== '', fn (Builder $query) => $query->where('category', $filters['category']))
            ->when($filters['sub_category'] !== '', fn (Builder $query) => $query->where('sub_category', $filters['sub_category']))
            ->when($filters['search'] !== '', function (Builder $query) use ($filters): void {
                $term = "%{$filters['search']}%";

                if ($filters['search_by'] === 'all') {
                    $query->where(function (Builder $inner) use ($term): void {
                        foreach ([
                            'asset_id', 'asset_no', 'category', 'sub_category', 'plant',
                            'location', 'pic', 'pic_name', 'mac_address', 'ip_address', 'status',
                        ] as $column) {
                            $inner->orWhereLike($column, $term);
                        }

                        $inner->orWhereHas(
                            'department',
                            fn (Builder $department) => $department->whereLike('name', $term),
                        );
                    });

                    return;
                }

                $query->whereLike($filters['search_by'], $term);
            })
            ->orderBy('asset_id');
    }

    /**
     * @return array<string, string>
     */
    private function filters(Request $request): array
    {
        $filters = [
            'department_id' => (string) $request->query('department_id', ''),
            'status' => (string) $request->query('status', ''),
            'printed' => (string) $request->query('printed', ''),
            'category' => (string) $request->query('category', ''),
            'sub_category' => (string) $request->query('sub_category', ''),
            'search_by' => (string) $request->query('search_by', 'all'),
            'search' => (string) $request->query('search', ''),
        ];

        if (! array_key_exists($filters['search_by'], self::SEARCH_FIELDS)) {
            $filters['search_by'] = 'all';
        }

        return $filters;
    }

    /**
     * @return array<string, mixed>
     */
    private function row(Asset $asset): array
    {
        return [
            'id' => $asset->id,
            'departmentId' => $asset->department_id,
            'department' => $asset->department?->name,
            'category' => $asset->category,
            'subCategory' => $asset->sub_category,
            'plant' => $asset->plant,
            'assetId' => $asset->asset_id,
            'assetNo' => $asset->asset_no,
            'revDate' => $asset->rev_date?->toDateString(),
            'location' => $asset->location,
            'pic' => $asset->pic,
            'picName' => $asset->pic_name,
            'macAddress' => $asset->mac_address,
            'ipAddress' => $asset->ip_address,
            'status' => $asset->status,
            'printedAt' => $asset->printed_at?->toIso8601String(),
            'notes' => $asset->notes,
            'updatedAt' => $asset->updated_at?->toIso8601String(),
        ];
    }

    /**
     * @return Collection<int, string>
     */
    private function distinct(string $column)
    {
        return Asset::query()
            ->whereNotNull($column)
            ->where($column, '!=', '')
            ->distinct()
            ->orderBy($column)
            ->pluck($column);
    }
}
