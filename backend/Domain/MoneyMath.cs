namespace StudentFeeDueLedger.Domain;

public static class MoneyMath
{
    /// <summary>
    /// totalDiscount = round half up of (totalFee * discountPercent / 100).
    /// Example: 87.5 -> 88.
    /// </summary>
    public static int RoundHalfUpDiscount(int totalFee, decimal discountPercent)
    {
        if (totalFee < 0)
        {
            throw new ArgumentOutOfRangeException(nameof(totalFee));
        }

        if (discountPercent < 0 || discountPercent > 100)
        {
            throw new ArgumentOutOfRangeException(nameof(discountPercent));
        }

        var raw = totalFee * discountPercent / 100m;
        return (int)decimal.Round(raw, 0, MidpointRounding.AwayFromZero);
    }

    /// <summary>
    /// Per-course discount so UI lines match ledger totals.
    /// Applies % to each fee, then adjusts the last line so the sum equals
    /// RoundHalfUpDiscount(sum(fees), percent).
    /// </summary>
    public static int[] AllocateCourseDiscounts(IReadOnlyList<int> fees, decimal discountPercent)
    {
        if (fees.Count == 0)
        {
            return [];
        }

        var discounts = fees.Select(f => RoundHalfUpDiscount(f, discountPercent)).ToArray();
        var target = RoundHalfUpDiscount(fees.Sum(), discountPercent);
        var diff = target - discounts.Sum();
        if (diff != 0)
        {
            discounts[^1] += diff;
        }

        return discounts;
    }

    public static bool IsValidDiscountPercent(decimal discountPercent)
    {
        if (discountPercent < 0 || discountPercent > 100)
        {
            return false;
        }

        var scaled = discountPercent * 100m;
        return scaled == decimal.Truncate(scaled);
    }
}
