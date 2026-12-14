using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace CentralBusinessManagement.Models;

[Table("branches", Schema = "public")]
public class Branch
{
    [Key]
    [Column("branchID")]
    public long BranchId { get; set; }

    [Column("business_unitID")]
    public long BusinessUnitId { get; set; }

    [Column("name")]
    public string Name { get; set; } = string.Empty;

    [Column("city")]
    public string? City { get; set; }

    [Column("address")]
    public string? Address { get; set; }

    [Column("is_active")]
    public bool IsActive { get; set; }

    [Column("created_at")]
    public DateTime? CreatedAt { get; set; }

    [Column("updated_at")]
    public DateTime? UpdatedAt { get; set; }
}