<?php

namespace App\Services;

use Illuminate\Support\Collection;

/**
 * A narrow, extractive path for regular yearly allowances. A partial match,
 * different eligibility or conflicting values must go through normal review.
 */
final class LeaveSubtotal
{
    private const TYPES = ['annual', 'casual', 'sick'];

    public function draft(string $question, Collection $chunks): ?string
    {
        if (! preg_match('/\b(?:total|combined|altogether|in all|sum)\b/i', $question)
            || ! preg_match('/\bleaves?\b/i', $question)
            || preg_match('/\b(?:excluding|except|including|include|remaining|unused|balance|carry|paid|unpaid|part[- ]time|contract|probation|parental|holidays?|monthly|month|week|taken|used|available|vacation|annual|casual|sick|after|before|joining|interns?|prorated|accrued)\b|\d/i', $question)) {
            return null;
        }

        $values = [];
        $refs = [];
        $fullTime = false;
        foreach ($chunks as $i => $chunk) {
            $text = preg_replace('/\s+/', ' ', trim($chunk->content));
            preg_match_all('/(?:^|[.!?] |leave )((?:Full[- ]time )?employees) (?:receive|get|are entitled to) (\d{1,3}) days of (?:paid )?(annual|casual|sick) leave per (?:calendar )?year(?=[.]| for |$)/i', $text, $matches, PREG_SET_ORDER);
            foreach ($matches as [, $who, $amount, $category]) {
                $category = strtolower($category);
                $fullTime = $fullTime || str_starts_with(strtolower($who), 'full');
                if (isset($values[$category]) && $values[$category] !== (int) $amount) {
                    return null;
                }
                $values[$category] = (int) $amount;
                $refs[$category] = $i + 1;
            }
        }

        if (array_diff(self::TYPES, array_keys($values))) {
            return null;
        }
        $amounts = array_map(fn ($type) => $values[$type], self::TYPES);
        $markers = implode('', array_map(fn ($n) => "[{$n}]", array_unique($refs)));
        $who = $fullTime ? 'full-time employees' : 'employees';
        $sum = implode('+', $amounts);

        return "For {$who}, the three yearly allowances add up to SUM({$sum}) days {$markers}. "
            ."That includes {$values['annual']} annual [{$refs['annual']}], {$values['casual']} casual [{$refs['casual']}] and {$values['sick']} sick days [{$refs['sick']}]. "
            ."This is a subtotal across separate categories {$markers}.";
    }
}
