using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace CentralBusinessManagement.Models;

[Table("financial_records", Schema = "public")]
public class FinancialRecord
{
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
}