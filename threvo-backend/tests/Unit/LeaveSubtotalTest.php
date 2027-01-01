<?php

namespace Tests\Unit;

use App\Services\LeaveSubtotal;
use PHPUnit\Framework\TestCase;

class LeaveSubtotalTest extends TestCase
{
    public function test_combines_distinct_yearly_grants_across_pages_and_deduplicates_overlap(): void
    {
        $chunks = collect([
            (object) ['content' => 'Full-time employees receive 15 days of paid annual leave per calendar year.'],
            (object) ['content' => 'Employees receive 7 days of casual leave per year. Employees receive 9 days of sick leave per year.'],
        ]);
        $chunks->push($chunks->last());
        $calculator = new LeaveSubtotal;
        $this->assertStringContainsString('SUM(15+7+9)', $calculator->draft('How many total leaves per year?', $chunks));
        foreach (['Total annual leave?', 'Total paid leave?', 'Total part-time leave?', 'Total remaining leave?', 'Total leave including holidays?'] as $question) {
            $this->assertNull($calculator->draft($question, $chunks));
        }
        $chunks->push((object) ['content' => 'Employees receive 10 days of sick leave per year.']);
        $this->assertNull($calculator->draft('Total leave?', $chunks));
        $this->assertNull($calculator->draft('Total leave?', $chunks->take(1)));
    }
}
