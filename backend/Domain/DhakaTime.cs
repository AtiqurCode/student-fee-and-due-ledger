namespace StudentFeeDueLedger.Domain;

public static class DhakaTime
{
    public static readonly TimeZoneInfo Zone =
        TimeZoneInfo.FindSystemTimeZoneById(
            OperatingSystem.IsWindows() ? "Bangladesh Standard Time" : "Asia/Dhaka");

    public static DateTimeOffset Now => TimeZoneInfo.ConvertTime(DateTimeOffset.UtcNow, Zone);

    public static DateTimeOffset ToDhaka(DateTimeOffset utcOrAny) =>
        TimeZoneInfo.ConvertTime(utcOrAny, Zone);

    public static DateOnly ToDhakaDate(DateTimeOffset utcOrAny) =>
        DateOnly.FromDateTime(ToDhaka(utcOrAny).DateTime);

    public static (DateTimeOffset startUtc, DateTimeOffset endUtc) GetDhakaDayUtcRange(DateOnly dhakaDate) =>
        GetDhakaInclusiveRangeUtc(dhakaDate, dhakaDate);

    /// <summary>Inclusive Dhaka calendar dates → half-open UTC [start, end).</summary>
    public static (DateTimeOffset startUtc, DateTimeOffset endUtc) GetDhakaInclusiveRangeUtc(
        DateOnly fromInclusive,
        DateOnly toInclusive)
    {
        if (toInclusive < fromInclusive)
        {
            (fromInclusive, toInclusive) = (toInclusive, fromInclusive);
        }

        var startLocal = new DateTime(
            fromInclusive.Year, fromInclusive.Month, fromInclusive.Day, 0, 0, 0, DateTimeKind.Unspecified);
        var endLocal = new DateTime(
            toInclusive.Year, toInclusive.Month, toInclusive.Day, 0, 0, 0, DateTimeKind.Unspecified).AddDays(1);
        var startUtc = TimeZoneInfo.ConvertTimeToUtc(startLocal, Zone);
        var endUtc = TimeZoneInfo.ConvertTimeToUtc(endLocal, Zone);
        return (new DateTimeOffset(startUtc), new DateTimeOffset(endUtc));
    }

    public static (DateOnly from, DateOnly to) MonthBounds(int year, int month)
    {
        var from = new DateOnly(year, month, 1);
        var to = from.AddMonths(1).AddDays(-1);
        return (from, to);
    }

    public static (DateOnly from, DateOnly to) YearBounds(int year) =>
        (new DateOnly(year, 1, 1), new DateOnly(year, 12, 31));

    public static bool IsFutureInDhaka(DateTimeOffset instant)
    {
        return ToDhaka(instant) > Now;
    }
}
