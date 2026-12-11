using Microsoft.EntityFrameworkCore;

namespace StudentFeeDueLedger.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<Branch> Branches => Set<Branch>();
    public DbSet<TrainingProgram> Programs => Set<TrainingProgram>();
    public DbSet<Course> Courses => Set<Course>();
    public DbSet<Student> Students => Set<Student>();
    public DbSet<StudentCourse> StudentCourses => Set<StudentCourse>();
    public DbSet<Payment> Payments => Set<Payment>();
    public DbSet<PaymentReversal> PaymentReversals => Set<PaymentReversal>();
    public DbSet<ReceiptSequence> ReceiptSequences => Set<ReceiptSequence>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Branch>(e =>
        {
            e.HasKey(x => x.Id);
            e.Property(x => x.Code).HasMaxLength(10).IsRequired();
            e.Property(x => x.Name).HasMaxLength(200).IsRequired();
            e.HasIndex(x => x.Code).IsUnique();
            e.HasIndex(x => x.ReceiptPrefix).IsUnique();
            e.HasOne(x => x.ReceiptSequence)
                .WithOne(x => x.Branch)
                .HasForeignKey<ReceiptSequence>(x => x.BranchId);
        });

        modelBuilder.Entity<TrainingProgram>(e =>
        {
            e.ToTable("Programs");
            e.HasKey(x => x.Id);
            e.Property(x => x.Name).HasMaxLength(200).IsRequired();
            e.HasOne(x => x.Branch).WithMany(x => x.Programs).HasForeignKey(x => x.BranchId);
        });

        modelBuilder.Entity<Course>(e =>
        {
            e.HasKey(x => x.Id);
            e.Property(x => x.Name).HasMaxLength(200).IsRequired();
            e.HasOne(x => x.Program).WithMany(x => x.Courses).HasForeignKey(x => x.ProgramId);
        });

        modelBuilder.Entity<Student>(e =>
        {
            e.HasKey(x => x.Id);
            e.Property(x => x.Name).HasMaxLength(200).IsRequired();
            e.Property(x => x.Mobile).HasMaxLength(30).IsRequired();
            e.Property(x => x.DiscountPercent).HasPrecision(5, 2);
            e.HasOne(x => x.Branch).WithMany(x => x.Students).HasForeignKey(x => x.BranchId);
            e.HasOne(x => x.Program).WithMany(x => x.Students).HasForeignKey(x => x.ProgramId)
                .OnDelete(DeleteBehavior.Restrict);
            e.HasIndex(x => x.Mobile).IsUnique();
            e.HasIndex(x => x.Name);
        });

        modelBuilder.Entity<StudentCourse>(e =>
        {
            e.HasKey(x => x.Id);
            e.Property(x => x.CourseName).HasMaxLength(200).IsRequired();
            e.Property(x => x.ProgramName).HasMaxLength(200).IsRequired();
            e.Property(x => x.DiscountPercent).HasPrecision(5, 2);
            e.Ignore(x => x.PayableSnapshot);
            e.HasOne(x => x.Student).WithMany(x => x.Courses).HasForeignKey(x => x.StudentId);
            e.HasOne(x => x.Course).WithMany().HasForeignKey(x => x.CourseId)
                .OnDelete(DeleteBehavior.Restrict);
            e.HasIndex(x => new { x.StudentId, x.CourseId }).IsUnique();
        });

        modelBuilder.Entity<Payment>(e =>
        {
            e.HasKey(x => x.Id);
            e.Property(x => x.ReceiptNumber).HasMaxLength(10).IsRequired();
            e.HasIndex(x => x.ReceiptNumber).IsUnique();
            e.HasOne(x => x.Student).WithMany(x => x.Payments).HasForeignKey(x => x.StudentId);
            e.HasOne(x => x.Branch).WithMany().HasForeignKey(x => x.BranchId)
                .OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.Reversal).WithOne(x => x.Payment)
                .HasForeignKey<PaymentReversal>(x => x.PaymentId);
        });

        modelBuilder.Entity<PaymentReversal>(e =>
        {
            e.HasKey(x => x.Id);
            e.Property(x => x.Reason).HasMaxLength(500).IsRequired();
            e.HasIndex(x => x.PaymentId).IsUnique();
        });

        modelBuilder.Entity<ReceiptSequence>(e =>
        {
            e.HasKey(x => x.BranchId);
        });
    }
}
