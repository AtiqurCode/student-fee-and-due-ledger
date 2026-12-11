using Microsoft.AspNetCore.Mvc;
using StudentFeeDueLedger.Contracts;
using StudentFeeDueLedger.Services;

namespace StudentFeeDueLedger.Controllers;

[ApiController]
[Route("courses")]
public class CoursesController(ProgramService programs) : ControllerBase
{
    [HttpPatch("{courseId:guid}")]
    public Task<CourseDto> UpdateFee(Guid courseId, [FromBody] UpdateCourseFeeRequest request, CancellationToken ct) =>
        programs.UpdateFeeAsync(courseId, request, ct);
}
