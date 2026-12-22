using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace CentralBusinessManagement.Models;

[Table("business_units", Schema = "public")]
public class BusinessUnit
{
    [Column("is_active")] public bool IsActive { get; set; } = true;
    [Key]
    [Column("business_unitID")]
    public long BusinessUnitId { get; set; }

    [Column("companyID")]
    public long CompanyId { get; set; }

    [Column("name")]
    public string Name { get; set; } = string.Empty;

    [Column("sector")]
    public string? Sector { get; set; }

    [Column("description")]
    public string? Description { get; set; }

    [Column("created_at")]
    public DateTime CreatedAt { get; set; }

    [Column("updated_at")]
    public DateTime UpdatedAt { get; set; }
}
