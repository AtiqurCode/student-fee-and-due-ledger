using Microsoft.AspNetCore.Mvc;
using StudentFeeDueLedger.Contracts;
using StudentFeeDueLedger.Services;

namespace StudentFeeDueLedger.Controllers;

[ApiController]
[Route("payments")]
public class PaymentsController(PaymentService payments) : ControllerBase
{
    [HttpPost("{paymentId:guid}/reversal")]
    public Task<PaymentDto> Reverse(
        Guid paymentId,
        [FromBody] CreateReversalRequest request,
        [FromHeader(Name = "Idempotency-Key")] string? idempotencyKey,
        CancellationToken ct) =>
        payments.ReverseAsync(paymentId, request, idempotencyKey, ct);
}
