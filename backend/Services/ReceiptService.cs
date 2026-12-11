using Microsoft.EntityFrameworkCore;
using StudentFeeDueLedger.Data;

namespace StudentFeeDueLedger.Services;

public class ReceiptService(AppDbContext db)
{
    public async Task<string> AllocateAsync(Guid branchId, int receiptPrefix, CancellationToken ct)
    {
        // Gapless allocator: bump sequence in the same transaction as payment insert.
        var updated = await db.Database.ExecuteSqlInterpolatedAsync(
            $"""
             UPDATE "ReceiptSequences"
             SET "NextValue" = "NextValue" + 1
             WHERE "BranchId" = {branchId}
             """, ct);

        if (updated != 1)
        {
            throw AppException.Conflict("Receipt sequence is not initialized for this branch.");
        }

        var next = await db.ReceiptSequences
            .AsNoTracking()
            .Where(x => x.BranchId == branchId)
            .Select(x => x.NextValue)
            .SingleAsync(ct);

        var seq = next - 1;
        if (seq is < 1 or > 999_999)
        {
            throw AppException.Conflict("Receipt sequence exhausted for this branch.");
        }

        return $"{receiptPrefix:D4}{seq:D6}";
    }
}
