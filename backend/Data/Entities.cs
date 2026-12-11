namespace StudentFeeDueLedger.Data;

public class Branch
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public int ReceiptPrefix { get; set; }
    public DateTimeOffset CreatedAt { get; set; }

    public ICollection<TrainingProgram> Programs { get; set; } = new List<TrainingProgram>();
    public ICollection<Student> Students { get; set; } = new List<Student>();
    public ReceiptSequence? ReceiptSequence { get; set; }
}

public class TrainingProgram
{
    public Guid Id { get; set; }
    public Guid BranchId { get; set; }
    public string Name { get; set; } = string.Empty;
    public DateTimeOffset CreatedAt { get; set; }

    public Branch Branch { get; set; } = null!;
    public ICollection<Course> Courses { get; set; } = new List<Course>();
    public ICollection<Student> Students { get; set; } = new List<Student>();
}

public class Course
{
    public Guid Id { get; set; }
    public Guid ProgramId { get; set; }
    public string Name { get; set; } = string.Empty;
    public int CurrentFee { get; set; }

    public TrainingProgram Program { get; set; } = null!;
}

public class Student
{
    public Guid Id { get; set; }
    public Guid BranchId { get; set; }
    public Guid ProgramId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Mobile { get; set; } = string.Empty;
    public decimal DiscountPercent { get; set; }
    public int TotalFee { get; set; }
    public int TotalDiscount { get; set; }
    public int TotalPayable { get; set; }
    public DateTimeOffset EnrolledAt { get; set; }

    public Branch Branch { get; set; } = null!;
    public TrainingProgram Program { get; set; } = null!;
    public ICollection<StudentCourse> Courses { get; set; } = new List<StudentCourse>();
    public ICollection<Payment> Payments { get; set; } = new List<Payment>();
}

public class StudentCourse
{
    public Guid Id { get; set; }
    public Guid StudentId { get; set; }
    public Guid CourseId { get; set; }
    public string CourseName { get; set; } = string.Empty;
    public string ProgramName { get; set; } = string.Empty;
    public int FeeSnapshot { get; set; }
    public decimal DiscountPercent { get; set; }
    public int DiscountAmount { get; set; }
    public DateTimeOffset EnrolledAt { get; set; }

    public int PayableSnapshot => FeeSnapshot - DiscountAmount;

    public Student Student { get; set; } = null!;
    public Course Course { get; set; } = null!;
}

public class Payment
{
    public Guid Id { get; set; }
    public Guid StudentId { get; set; }
    public Guid BranchId { get; set; }
    public int Amount { get; set; }
    public string ReceiptNumber { get; set; } = string.Empty;
    public DateTimeOffset ReceivedAt { get; set; }
    public bool IsReversed { get; set; }
    public DateTimeOffset CreatedAt { get; set; }

    public Student Student { get; set; } = null!;
    public Branch Branch { get; set; } = null!;
    public PaymentReversal? Reversal { get; set; }
}

public class PaymentReversal
{
    public Guid Id { get; set; }
    public Guid PaymentId { get; set; }
    public string Reason { get; set; } = string.Empty;
    public DateTimeOffset ReversedAt { get; set; }

    public Payment Payment { get; set; } = null!;
}

public class ReceiptSequence
{
    public Guid BranchId { get; set; }
    public long NextValue { get; set; }

    public Branch Branch { get; set; } = null!;
}
