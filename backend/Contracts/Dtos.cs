namespace StudentFeeDueLedger.Contracts;

public record CreateBranchRequest(string Name, string? Code = null);
public record BranchDto(Guid Id, string Code, string Name, int ReceiptPrefix);

public record CourseInput(string Name, int Fee);
public record CreateProgramRequest(Guid BranchId, string Name, List<CourseInput> Courses);
public record AddCourseRequest(string Name, int Fee);
public record CourseDto(Guid Id, Guid ProgramId, string Name, int CurrentFee);
public record ProgramDto(Guid Id, Guid BranchId, string Name, List<CourseDto> Courses);

public record UpdateCourseFeeRequest(int Fee);

public record CreateStudentRequest(
    Guid BranchId,
    Guid ProgramId,
    string Name,
    string Mobile,
    decimal DiscountPercent,
    List<Guid> CourseIds);

public record AddStudentCoursesRequest(List<Guid> CourseIds, decimal? DiscountPercent = null);

public record StudentCourseDto(
    Guid CourseId,
    string CourseName,
    string ProgramName,
    int FeeSnapshot,
    decimal DiscountPercent,
    int DiscountAmount,
    int PayableSnapshot,
    DateTimeOffset EnrolledAt);
public record StudentListItemDto(
    Guid Id,
    string Name,
    string Mobile,
    Guid BranchId,
    string BranchName,
    Guid ProgramId,
    string ProgramName,
    int TotalPayable,
    int TotalPaid,
    int Due);

public record PagedResultDto<T>(IReadOnlyList<T> Items, int TotalCount, int Page, int PageSize);

public record PaymentDto(
    Guid Id,
    Guid BranchId,
    string BranchName,
    int Amount,
    string ReceiptNumber,
    DateTimeOffset ReceivedAt,
    bool IsReversed,
    string? ReversalReason,
    DateTimeOffset? ReversedAt);

public record StudentDetailDto(
    Guid Id,
    string Name,
    string Mobile,
    Guid BranchId,
    string BranchName,
    Guid ProgramId,
    string ProgramName,
    decimal DiscountPercent,
    int TotalFee,
    int TotalDiscount,
    int TotalPayable,
    int TotalPaid,
    int Due,
    List<StudentCourseDto> Courses,
    List<PaymentDto> Payments);

public record CreatePaymentRequest(Guid BranchId, int Amount, DateTimeOffset? ReceivedAt);
public record CreateReversalRequest(string Reason);

public record CollectionPaymentLineDto(
    Guid PaymentId,
    string ReceiptNumber,
    Guid StudentId,
    string StudentName,
    Guid BranchId,
    string BranchName,
    int Amount,
    DateTimeOffset ReceivedAt);

public record CollectionReversalLineDto(
    Guid PaymentId,
    string ReceiptNumber,
    Guid StudentId,
    string StudentName,
    Guid BranchId,
    string BranchName,
    int Amount,
    DateTimeOffset ReversedAt,
    string Reason);

public record CollectionReportDto(
    Guid BranchId,
    string BranchName,
    string Date,
    string Mode,
    string From,
    string To,
    int PaymentsTotal,
    int ReversalsTotal,
    int NetCollection,
    List<CollectionPaymentLineDto> Payments,
    List<CollectionReversalLineDto> Reversals);

public record ProgramDueDto(Guid ProgramId, string ProgramName, int StudentCount, int TotalDue);
public record BranchDuesReportDto(Guid BranchId, string BranchName, int TotalDue, List<ProgramDueDto> ByProgram);

public record ApiError(string Message, Dictionary<string, string[]>? Errors = null);
