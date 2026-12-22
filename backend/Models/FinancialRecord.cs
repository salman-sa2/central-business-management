using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace CentralBusinessManagement.Models;

[Table("financial_records", Schema = "public")]
public class FinancialRecord
{
    [Column("currency")] public string Currency { get; set; } = "TRY";
    [Column("created_at"), DatabaseGenerated(DatabaseGeneratedOption.Identity)] public DateTime CreatedAt { get; set; }
    [Column("updated_at"), DatabaseGenerated(DatabaseGeneratedOption.Identity)] public DateTime UpdatedAt { get; set; }
    [Key]
    [Column("financial_recordID")]
    public long FinancialRecordId { get; set; }

    [Column("branchID")]
    public long BranchId { get; set; }

    [Column("record_date", TypeName = "date")]
    public DateOnly RecordDate { get; set; }

    [Column("record_type")]
    public string RecordType { get; set; } = string.Empty;

    [Column("amount", TypeName = "numeric(14,2)")]
    public decimal Amount { get; set; }

    [Column("notes")]
    public string? Notes { get; set; }

    [Column("data_sourceID")]
    public long DataSourceId { get; set; }

    [Column("created_by")]
    public long CreatedBy { get; set; }

    [Column("import_logID")] public long? LogId { get; set; }
    [Column("external_id")] public string? ExternalId { get; set; }

    [ConcurrencyCheck, Column("void_at")] public DateTime? VoidAt { get; set; }
    [Column("void_by")] public long? VoidBy { get; set; }
    [Column("void_reason")] public string? VoidReason { get; set; }
}
