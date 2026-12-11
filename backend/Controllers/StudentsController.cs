using Microsoft.AspNetCore.Mvc;
using StudentFeeDueLedger.Contracts;
using StudentFeeDueLedger.Services;

namespace StudentFeeDueLedger.Controllers;

[ApiController]
[Route("students")]
public class StudentsController(StudentService students, PaymentService payments) : ControllerBase
{
    [HttpPost]
    public async Task<ActionResult<StudentDetailDto>> Enroll([FromBody] CreateStudentRequest request, CancellationToken ct)
    {
        var created = await students.EnrollAsync(request, ct);
        return Created($"/students/{created.Id}", created);
    }

    [HttpGet]
    public Task<PagedResultDto<StudentListItemDto>> List(
        [FromQuery] string? q,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        [FromQuery] string? due = null,
        CancellationToken ct = default) =>
        students.ListAsync(q, page, pageSize, due, ct);

    [HttpGet("by-mobile")]
    public Task<StudentDetailDto> ByMobile([FromQuery] string mobile, CancellationToken ct) =>
        students.GetByMobileAsync(mobile, ct);

    [HttpGet("{studentId:guid}")]
    public Task<StudentDetailDto> Detail(Guid studentId, CancellationToken ct) =>
        students.GetDetailAsync(studentId, ct);

    [HttpPost("{studentId:guid}/courses")]
    public async Task<ActionResult<StudentDetailDto>> AddCourses(
        Guid studentId,
        [FromBody] AddStudentCoursesRequest request,
        CancellationToken ct)
    {
        var updated = await students.AddCoursesAsync(studentId, request, ct);
        return Ok(updated);
    }

    [HttpPost("{studentId:guid}/payments")]
    public async Task<ActionResult<PaymentDto>> TakePayment(
        Guid studentId,
        [FromBody] CreatePaymentRequest request,
        [FromHeader(Name = "Idempotency-Key")] string? idempotencyKey,
        CancellationToken ct)
    {
        var payment = await payments.TakePaymentAsync(studentId, request, idempotencyKey, ct);
        return Created($"/payments/{payment.Id}", payment);
    }
}
