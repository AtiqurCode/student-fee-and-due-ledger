using Microsoft.AspNetCore.Mvc;
using StudentFeeDueLedger.Contracts;
using StudentFeeDueLedger.Services;

namespace StudentFeeDueLedger.Controllers;

[ApiController]
[Route("branches")]
public class BranchesController(BranchService branches, CollectionService collections) : ControllerBase
{
    [HttpPost]
    public async Task<ActionResult<BranchDto>> Create([FromBody] CreateBranchRequest request, CancellationToken ct)
    {
        var created = await branches.CreateAsync(request, ct);
        return Created($"/branches/{created.Id}", created);
    }

    [HttpGet]
    public Task<List<BranchDto>> List(CancellationToken ct) => branches.ListAsync(ct);

    [HttpGet("{branchId:guid}/collections")]
    public async Task<ActionResult<CollectionReportDto>> Collections(
        Guid branchId,
        [FromQuery] string? date,
        [FromQuery] string? from,
        [FromQuery] string? to,
        [FromQuery] string? month,
        [FromQuery] int? year,
        CancellationToken ct)
    {
        // Precedence: range (from+to) → month → year → single date
        if (!string.IsNullOrWhiteSpace(from) || !string.IsNullOrWhiteSpace(to))
        {
            if (!DateOnly.TryParse(from, out var fromDay) || !DateOnly.TryParse(to, out var toDay))
            {
                throw AppException.BadRequest("from and to must be YYYY-MM-DD.");
            }

            return await collections.GetRangeAsync(branchId, fromDay, toDay, ct);
        }

        if (!string.IsNullOrWhiteSpace(month))
        {
            if (!DateOnly.TryParse(month.Length == 7 ? $"{month}-01" : month, out var monthDay))
            {
                throw AppException.BadRequest("month must be YYYY-MM.");
            }

            return await collections.GetMonthAsync(branchId, monthDay.Year, monthDay.Month, ct);
        }

        if (year is not null)
        {
            if (year is < 2000 or > 2100)
            {
                throw AppException.BadRequest("year must be between 2000 and 2100.");
            }

            return await collections.GetYearAsync(branchId, year.Value, ct);
        }

        if (!string.IsNullOrWhiteSpace(date))
        {
            if (!DateOnly.TryParse(date, out var day))
            {
                throw AppException.BadRequest("date must be YYYY-MM-DD.");
            }

            return await collections.GetDailyAsync(branchId, day, ct);
        }

        throw AppException.BadRequest("Provide date, month, year, or from+to.");
    }

    [HttpGet("{branchId:guid}/dues")]
    public Task<BranchDuesReportDto> Dues(Guid branchId, CancellationToken ct) =>
        collections.GetDuesAsync(branchId, ct);
}
