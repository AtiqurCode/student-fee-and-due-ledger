using Microsoft.EntityFrameworkCore;
using StudentFeeDueLedger.Contracts;
using StudentFeeDueLedger.Data;
using StudentFeeDueLedger.Domain;

namespace StudentFeeDueLedger.Services;

public class PaymentService(
    AppDbContext db,
    ReceiptService receipts,
    IdempotencyService idempotency,
    CacheService cacheService)
{
    public async Task<PaymentDto> TakePaymentAsync(
        Guid studentId,
        CreatePaymentRequest request,
        string? idempotencyKey,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(idempotencyKey))
        {
            throw AppException.BadRequest("Idempotency-Key header is required.");
        }

        var (isNew, cached) = await idempotency.TryBeginAsync<PaymentDto>("payment", idempotencyKey);
        if (!isNew && cached is not null)
        {
            return cached;
        }

        try
        {
            if (request.Amount <= 0)
            {
                throw AppException.BadRequest("Invalid payment.", new Dictionary<string, string[]>
                {
                    ["amount"] = ["Amount must be a positive integer (BDT)."]
                });
            }

            if (request.BranchId == Guid.Empty)
            {
                throw AppException.BadRequest("Invalid payment.", new Dictionary<string, string[]>
                {
                    ["branchId"] = ["Branch is required."]
                });
            }

            var receivedAt = request.ReceivedAt ?? DateTimeOffset.UtcNow;
            if (DhakaTime.IsFutureInDhaka(receivedAt))
            {
                throw AppException.BadRequest("receivedAt cannot be in the future (Asia/Dhaka).");
            }

            await using var tx = await db.Database.BeginTransactionAsync(ct);
            await LockStudentAsync(studentId, ct);

            var student = await db.Students
                .Include(s => s.Payments)
                .FirstOrDefaultAsync(s => s.Id == studentId, ct)
                ?? throw AppException.NotFound("Student not found.");

            var branch = await db.Branches.FirstOrDefaultAsync(b => b.Id == request.BranchId, ct)
                ?? throw AppException.NotFound("Branch not found.");

            var paid = student.Payments.Where(p => !p.IsReversed).Sum(p => p.Amount);
            var due = student.TotalPayable - paid;
            if (request.Amount > due)
            {
                throw AppException.Unprocessable(
                    $"Cannot take more than due. Due is {due} BDT, requested {request.Amount} BDT.");
            }

            var receiptNumber = await receipts.AllocateAsync(branch.Id, branch.ReceiptPrefix, ct);

            var payment = new Payment
            {
                Id = Guid.NewGuid(),
                StudentId = student.Id,
                BranchId = branch.Id,
                Amount = request.Amount,
                ReceiptNumber = receiptNumber,
                ReceivedAt = receivedAt.ToUniversalTime(),
                IsReversed = false,
                CreatedAt = DateTimeOffset.UtcNow
            };

            db.Payments.Add(payment);
            await db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
            await cacheService.InvalidateStudentListsAsync();

            var dto = new PaymentDto(
                payment.Id,
                branch.Id,
                branch.Name,
                payment.Amount,
                payment.ReceiptNumber,
                payment.ReceivedAt,
                false,
                null,
                null);

            await idempotency.CompleteAsync("payment", idempotencyKey, dto);
            return dto;
        }
        catch
        {
            await idempotency.AbandonAsync("payment", idempotencyKey);
            throw;
        }
    }

    public async Task<PaymentDto> ReverseAsync(
        Guid paymentId,
        CreateReversalRequest request,
        string? idempotencyKey,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(idempotencyKey))
        {
            throw AppException.BadRequest("Idempotency-Key header is required.");
        }

        var (isNew, cached) = await idempotency.TryBeginAsync<PaymentDto>("reversal", idempotencyKey);
        if (!isNew && cached is not null)
        {
            return cached;
        }

        try
        {
            var reason = request.Reason?.Trim() ?? "";
            if (string.IsNullOrWhiteSpace(reason))
            {
                throw AppException.BadRequest("Invalid reversal.", new Dictionary<string, string[]>
                {
                    ["reason"] = ["Reason is required."]
                });
            }

            await using var tx = await db.Database.BeginTransactionAsync(ct);

            var paymentMeta = await db.Payments.AsNoTracking()
                .FirstOrDefaultAsync(p => p.Id == paymentId, ct)
                ?? throw AppException.NotFound("Payment not found.");

            await LockStudentAsync(paymentMeta.StudentId, ct);

            var payment = await db.Payments
                .Include(p => p.Reversal)
                .Include(p => p.Branch)
                .FirstAsync(p => p.Id == paymentId, ct);

            if (payment.IsReversed || payment.Reversal is not null)
            {
                throw AppException.Conflict("This payment has already been reversed.");
            }

            payment.IsReversed = true;
            var reversal = new PaymentReversal
            {
                Id = Guid.NewGuid(),
                PaymentId = payment.Id,
                Reason = reason,
                ReversedAt = DateTimeOffset.UtcNow
            };
            db.PaymentReversals.Add(reversal);
            await db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
            await cacheService.InvalidateStudentListsAsync();

            var dto = new PaymentDto(
                payment.Id,
                payment.BranchId,
                payment.Branch.Name,
                payment.Amount,
                payment.ReceiptNumber,
                payment.ReceivedAt,
                true,
                reversal.Reason,
                reversal.ReversedAt);

            await idempotency.CompleteAsync("reversal", idempotencyKey, dto);
            return dto;
        }
        catch
        {
            await idempotency.AbandonAsync("reversal", idempotencyKey);
            throw;
        }
    }

    private async Task LockStudentAsync(Guid studentId, CancellationToken ct)
    {
        // Row lock via no-op update (serializes payment/reversal on the same student).
        var locked = await db.Students
            .Where(s => s.Id == studentId)
            .ExecuteUpdateAsync(setters => setters.SetProperty(s => s.Name, s => s.Name), ct);

        if (locked == 0)
        {
            throw AppException.NotFound("Student not found.");
        }
    }
}

