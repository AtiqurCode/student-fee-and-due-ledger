using Microsoft.EntityFrameworkCore;
using StudentFeeDueLedger.Contracts;
using StudentFeeDueLedger.Data;
using StudentFeeDueLedger.Domain;

namespace StudentFeeDueLedger.Services;

public class CollectionService(AppDbContext db)
{
    public Task<CollectionReportDto> GetDailyAsync(Guid branchId, DateOnly date, CancellationToken ct) =>
        GetRangeAsync(branchId, date, date, "day", date.ToString("yyyy-MM-dd"), ct);

    public Task<CollectionReportDto> GetMonthAsync(Guid branchId, int year, int month, CancellationToken ct)
    {
        if (month is < 1 or > 12)
        {
            throw AppException.BadRequest("month must be 1–12.");
        }

        var (from, to) = DhakaTime.MonthBounds(year, month);
        return GetRangeAsync(branchId, from, to, "month", $"{year:D4}-{month:D2}", ct);
    }

    public Task<CollectionReportDto> GetYearAsync(Guid branchId, int year, CancellationToken ct)
    {
        var (from, to) = DhakaTime.YearBounds(year);
        return GetRangeAsync(branchId, from, to, "year", year.ToString("D4"), ct);
    }

    public Task<CollectionReportDto> GetRangeAsync(
        Guid branchId,
        DateOnly fromInclusive,
        DateOnly toInclusive,
        CancellationToken ct)
    {
        var label = fromInclusive == toInclusive
            ? fromInclusive.ToString("yyyy-MM-dd")
            : $"{fromInclusive:yyyy-MM-dd} → {toInclusive:yyyy-MM-dd}";
        return GetRangeAsync(branchId, fromInclusive, toInclusive, "range", label, ct);
    }

    private async Task<CollectionReportDto> GetRangeAsync(
        Guid branchId,
        DateOnly fromInclusive,
        DateOnly toInclusive,
        string mode,
        string label,
        CancellationToken ct)
    {
        var branch = await db.Branches.AsNoTracking().FirstOrDefaultAsync(b => b.Id == branchId, ct)
            ?? throw AppException.NotFound("Branch not found.");

        if (toInclusive < fromInclusive)
        {
            (fromInclusive, toInclusive) = (toInclusive, fromInclusive);
        }

        var (startUtc, endUtc) = DhakaTime.GetDhakaInclusiveRangeUtc(fromInclusive, toInclusive);

        var payments = await db.Payments
            .AsNoTracking()
            .Include(p => p.Student)
            .Include(p => p.Branch)
            .Where(p => p.BranchId == branchId && p.ReceivedAt >= startUtc && p.ReceivedAt < endUtc)
            .OrderBy(p => p.ReceivedAt)
            .ToListAsync(ct);

        var reversals = await db.PaymentReversals
            .AsNoTracking()
            .Include(r => r.Payment)
                .ThenInclude(p => p.Student)
            .Include(r => r.Payment)
                .ThenInclude(p => p.Branch)
            .Where(r =>
                r.Payment.BranchId == branchId &&
                r.ReversedAt >= startUtc &&
                r.ReversedAt < endUtc)
            .OrderBy(r => r.ReversedAt)
            .ToListAsync(ct);

        // Same-period reverses stay on the Reversals list only (not under Payments).
        var reversedInPeriod = reversals.Select(r => r.PaymentId).ToHashSet();

        var paymentLines = payments
            .Where(p => !reversedInPeriod.Contains(p.Id))
            .Select(p => new CollectionPaymentLineDto(
                p.Id,
                p.ReceiptNumber,
                p.StudentId,
                p.Student.Name,
                p.BranchId,
                p.Branch.Name,
                p.Amount,
                p.ReceivedAt))
            .ToList();

        var reversalLines = reversals.Select(r => new CollectionReversalLineDto(
            r.PaymentId,
            r.Payment.ReceiptNumber,
            r.Payment.StudentId,
            r.Payment.Student.Name,
            r.Payment.BranchId,
            r.Payment.Branch.Name,
            r.Payment.Amount,
            r.ReversedAt,
            r.Reason
        )).ToList();

        var paymentsTotal = paymentLines.Sum(p => p.Amount);
        var reversalsTotal = reversalLines.Sum(r => r.Amount);
        // Net uses full period cash-in minus cash-out (includes same-period reverses once).
        var net = payments.Sum(p => p.Amount) - reversalsTotal;

        return new CollectionReportDto(
            branch.Id,
            branch.Name,
            label,
            mode,
            fromInclusive.ToString("yyyy-MM-dd"),
            toInclusive.ToString("yyyy-MM-dd"),
            paymentsTotal,
            reversalsTotal,
            net,
            paymentLines,
            reversalLines
        );
    }

    public async Task<BranchDuesReportDto> GetDuesAsync(Guid branchId, CancellationToken ct)
    {
        var branch = await db.Branches.AsNoTracking().FirstOrDefaultAsync(b => b.Id == branchId, ct)
            ?? throw AppException.NotFound("Branch not found.");

        // Project per-student due in SQL; group in memory (EF can't translate nested payment sums inside GroupBy).
        var studentDues = await db.Students
            .AsNoTracking()
            .Where(s => s.BranchId == branchId)
            .Select(s => new
            {
                s.ProgramId,
                ProgramName = s.Program.Name,
                Due = s.TotalPayable - s.Payments.Where(p => !p.IsReversed).Sum(p => p.Amount)
            })
            .ToListAsync(ct);

        var byProgram = studentDues
            .GroupBy(s => new { s.ProgramId, s.ProgramName })
            .Select(g => new ProgramDueDto(
                g.Key.ProgramId,
                g.Key.ProgramName,
                g.Count(),
                g.Sum(x => x.Due)))
            .OrderBy(x => x.ProgramName)
            .ToList();

        return new BranchDuesReportDto(
            branch.Id,
            branch.Name,
            byProgram.Sum(x => x.TotalDue),
            byProgram
        );
    }
}
