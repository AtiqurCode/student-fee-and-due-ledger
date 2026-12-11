using Microsoft.AspNetCore.Mvc;
using StudentFeeDueLedger.Contracts;
using StudentFeeDueLedger.Services;

namespace StudentFeeDueLedger.Controllers;

[ApiController]
[Route("programs")]
public class ProgramsController(ProgramService programs) : ControllerBase
{
    [HttpPost]
    public async Task<ActionResult<ProgramDto>> Create([FromBody] CreateProgramRequest request, CancellationToken ct)
    {
        var created = await programs.CreateAsync(request, ct);
        return Created($"/programs/{created.Id}", created);
    }

    [HttpGet]
    public Task<List<ProgramDto>> List(CancellationToken ct) => programs.ListAsync(ct);

    [HttpPost("{programId:guid}/courses")]
    public async Task<ActionResult<CourseDto>> AddCourse(
        Guid programId,
        [FromBody] AddCourseRequest request,
        CancellationToken ct)
    {
        var created = await programs.AddCourseAsync(programId, request, ct);
        return Created($"/courses/{created.Id}", created);
    }
}
